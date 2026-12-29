import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { attempt, option, quizSession } from "@/db/schema";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import {
  isExactAnswerMatch,
  recordQuestionStat,
} from "@/lib/spaced-repetition";
import { loadQuestionsByIds, type GradedQuestionDTO } from "@/lib/quiz-service";

const EXAM_LATENCY_TOLERANCE_SEC = 60;

const AttemptSchema = z.object({
  questionId: z.string().uuid(),
  selectedOptionIds: z.array(z.string().uuid()),
  timeSpentSec: z.number().int().min(0).default(0),
  flagged: z.boolean().optional(),
  flagOnly: z.boolean().optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: sessionId } = await context.params;
    const body = await request.json();
    const parsed = AttemptSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Payload attempt tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const [session] = await db
      .select()
      .from(quizSession)
      .where(and(eq(quizSession.id, sessionId), eq(quizSession.userId, user.id)))
      .limit(1);

    if (!session) {
      return NextResponse.json(
        { error: "Sesi tidak ditemukan." },
        { status: 404 }
      );
    }

    if (session.finishedAt) {
      return NextResponse.json(
        { error: "Sesi sudah selesai dan terkunci." },
        { status: 409 }
      );
    }

    const { questionId, selectedOptionIds, timeSpentSec, flagged, flagOnly } =
      parsed.data;

    if (!session.questionOrder.includes(questionId)) {
      return NextResponse.json(
        { error: "Soal bukan bagian dari sesi ini." },
        { status: 400 }
      );
    }

    // Validasi timer anti-curang untuk mode exam (90 menit + toleransi 60 detik)
    if (session.mode === "exam" && session.durationLimitSec) {
      const elapsedSec = Math.floor(
        (Date.now() - session.startedAt.getTime()) / 1000
      );
      if (elapsedSec > session.durationLimitSec + EXAM_LATENCY_TOLERANCE_SEC) {
        return NextResponse.json(
          { error: "Waktu ujian telah habis.", code: "EXAM_TIME_EXPIRED" },
          { status: 403 }
        );
      }
    }

    const [existingAttempt] = await db
      .select()
      .from(attempt)
      .where(
        and(eq(attempt.sessionId, session.id), eq(attempt.questionId, questionId))
      )
      .limit(1);

    // Mode EXAM atau flagOnly: hanya simpan state tanpa mengirim kunci jawaban!
    if (session.mode === "exam" || flagOnly) {
      const nextSelected = flagOnly
        ? existingAttempt?.selectedOptionIds ?? selectedOptionIds
        : selectedOptionIds;
      const nextFlagged = flagged ?? existingAttempt?.flagged ?? false;

      await db
        .insert(attempt)
        .values({
          sessionId: session.id,
          userId: user.id,
          questionId,
          selectedOptionIds: nextSelected,
          isCorrect: existingAttempt?.isCorrect ?? null,
          timeSpentSec: timeSpentSec || existingAttempt?.timeSpentSec || 0,
          flagged: nextFlagged,
          answeredAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [attempt.sessionId, attempt.questionId],
          set: {
            selectedOptionIds: nextSelected,
            timeSpentSec: timeSpentSec || existingAttempt?.timeSpentSec || 0,
            flagged: nextFlagged,
            answeredAt: new Date(),
          },
        });

      return NextResponse.json({ saved: true });
    }

    // Mode PRACTICE atau REVIEW-WRONG: evaluasi langsung & kembalikan pembahasan 2 level
    if (selectedOptionIds.length === 0) {
      return NextResponse.json(
        { error: "Pilih minimal satu jawaban sebelum memeriksa." },
        { status: 400 }
      );
    }

    const correctOptRows = await db
      .select({ id: option.id })
      .from(option)
      .where(and(eq(option.questionId, questionId), eq(option.isCorrect, true)));

    const correctOptionIds = correctOptRows.map((o) => o.id);
    const isCorrect = isExactAnswerMatch(selectedOptionIds, correctOptionIds);

    await db
      .insert(attempt)
      .values({
        sessionId: session.id,
        userId: user.id,
        questionId,
        selectedOptionIds,
        isCorrect,
        timeSpentSec,
        flagged: flagged ?? existingAttempt?.flagged ?? false,
        answeredAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [attempt.sessionId, attempt.questionId],
        set: {
          selectedOptionIds,
          isCorrect,
          timeSpentSec,
          flagged: flagged ?? existingAttempt?.flagged ?? false,
          answeredAt: new Date(),
        },
      });

    // Update statistik & spaced repetition hanya saat pertama kali menjawab soal ini di sesi ini
    if (!existingAttempt || existingAttempt.isCorrect === null) {
      await recordQuestionStat(user.id, questionId, isCorrect);
    }

    const [gradedQuestion] = (await loadQuestionsByIds(
      [questionId],
      session.optionOrders ?? {},
      true
    )) as GradedQuestionDTO[];

    return NextResponse.json({
      saved: true,
      isCorrect,
      correctOptionIds,
      question: gradedQuestion,
    });
  } catch (error) {
    console.error("POST /api/sessions/[id]/attempt error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan jawaban." },
      { status: 500 }
    );
  }
}

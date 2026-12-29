import { NextResponse, connection } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { attempt, quizSession } from "@/db/schema";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import {
  loadQuestionsByIds,
  type GradedQuestionDTO,
  type PublicQuestionDTO,
} from "@/lib/quiz-service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  await connection();
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const [session] = await db
      .select()
      .from(quizSession)
      .where(and(eq(quizSession.id, id), eq(quizSession.userId, user.id)))
      .limit(1);

    if (!session) {
      return NextResponse.json(
        { error: "Sesi tidak ditemukan." },
        { status: 404 }
      );
    }

    const attempts = await db
      .select()
      .from(attempt)
      .where(
        and(eq(attempt.sessionId, session.id), eq(attempt.userId, user.id))
      );

    const isFinished = Boolean(session.finishedAt);

    // Keamanan: di mode `exam` yang belum selesai, kunci jawaban & pembahasan TIDAK pernah dikirim!
    if (session.mode === "exam" && !isFinished) {
      const publicQuestions = await loadQuestionsByIds(
        session.questionOrder,
        session.optionOrders ?? {},
        false
      );

      return NextResponse.json({
        session: {
          id: session.id,
          mode: session.mode,
          totalQuestions: session.totalQuestions,
          durationLimitSec: session.durationLimitSec,
          startedAt: session.startedAt.toISOString(),
          finishedAt: null,
          serverNow: new Date().toISOString(),
        },
        questions: publicQuestions,
        attempts: attempts.map((a) => ({
          questionId: a.questionId,
          selectedOptionIds: a.selectedOptionIds,
          timeSpentSec: a.timeSpentSec,
          flagged: a.flagged,
          answeredAt: a.answeredAt.toISOString(),
        })),
      });
    }

    // Jika sesi sudah selesai: kembalikan semua soal beserta kunci & pembahasan
    if (isFinished) {
      const gradedQuestions = (await loadQuestionsByIds(
        session.questionOrder,
        session.optionOrders ?? {},
        true
      )) as GradedQuestionDTO[];

      return NextResponse.json({
        session: {
          id: session.id,
          mode: session.mode,
          totalQuestions: session.totalQuestions,
          correctCount: session.correctCount,
          scorePct: session.scorePct ? Number(session.scorePct) : 0,
          durationLimitSec: session.durationLimitSec,
          startedAt: session.startedAt.toISOString(),
          finishedAt: session.finishedAt?.toISOString() ?? null,
          serverNow: new Date().toISOString(),
        },
        questions: gradedQuestions,
        attempts: attempts.map((a) => ({
          questionId: a.questionId,
          selectedOptionIds: a.selectedOptionIds,
          isCorrect: a.isCorrect,
          timeSpentSec: a.timeSpentSec,
          flagged: a.flagged,
          answeredAt: a.answeredAt.toISOString(),
        })),
      });
    }

    // Mode practice / review-wrong yang masih aktif:
    // Hanya soal yang sudah disubmit jawabannya (selectedOptionIds.length > 0 && isCorrect !== null)
    // yang dikirim dengan pembahasan; soal yang belum dijawab tetap dibuang kunci jawabannya.
    const answeredIds = new Set(
      attempts
        .filter((a) => a.selectedOptionIds.length > 0 && a.isCorrect !== null)
        .map((a) => a.questionId)
    );

    const [publicList, gradedList] = await Promise.all([
      loadQuestionsByIds(session.questionOrder, session.optionOrders ?? {}, false),
      answeredIds.size > 0
        ? loadQuestionsByIds(
            Array.from(answeredIds),
            session.optionOrders ?? {},
            true
          )
        : Promise.resolve([]),
    ]);

    const gradedMap = new Map(
      (gradedList as GradedQuestionDTO[]).map((q) => [q.id, q])
    );

    const mixedQuestions: (PublicQuestionDTO | GradedQuestionDTO)[] = (
      publicList as PublicQuestionDTO[]
    ).map((q) => (answeredIds.has(q.id) ? gradedMap.get(q.id) ?? q : q));

    return NextResponse.json({
      session: {
        id: session.id,
        mode: session.mode,
        totalQuestions: session.totalQuestions,
        durationLimitSec: session.durationLimitSec,
        startedAt: session.startedAt.toISOString(),
        finishedAt: null,
        serverNow: new Date().toISOString(),
      },
      questions: mixedQuestions,
      attempts: attempts.map((a) => ({
        questionId: a.questionId,
        selectedOptionIds: a.selectedOptionIds,
        isCorrect: a.isCorrect,
        timeSpentSec: a.timeSpentSec,
        flagged: a.flagged,
        answeredAt: a.answeredAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("GET /api/sessions/[id] error:", error);
    return NextResponse.json(
      { error: "Gagal mengambil data sesi." },
      { status: 500 }
    );
  }
}

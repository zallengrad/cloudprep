import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { attempt, domain, option, quizSession } from "@/db/schema";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import {
  isExactAnswerMatch,
  recordQuestionStat,
} from "@/lib/spaced-repetition";
import { loadQuestionsByIds, type GradedQuestionDTO } from "@/lib/quiz-service";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: sessionId } = await context.params;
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

    const [attempts, correctOptions, allDomains] = await Promise.all([
      db
        .select()
        .from(attempt)
        .where(
          and(eq(attempt.sessionId, session.id), eq(attempt.userId, user.id))
        ),
      db
        .select({ id: option.id, questionId: option.questionId })
        .from(option)
        .where(
          and(
            inArray(option.questionId, session.questionOrder),
            eq(option.isCorrect, true)
          )
        ),
      db.select().from(domain),
    ]);

    const correctByQuestion = new Map<string, string[]>();
    for (const row of correctOptions) {
      const arr = correctByQuestion.get(row.questionId) ?? [];
      arr.push(row.id);
      correctByQuestion.set(row.questionId, arr);
    }

    const attemptByQuestion = new Map(attempts.map((a) => [a.questionId, a]));

    let totalCorrect = 0;
    const alreadyFinished = Boolean(session.finishedAt);

    const tasks: (() => Promise<void>)[] = [];

    for (const qId of session.questionOrder) {
      const userAttempt = attemptByQuestion.get(qId);
      const correctIds = correctByQuestion.get(qId) ?? [];
      const selectedIds = userAttempt?.selectedOptionIds ?? [];
      const isCorrect =
        selectedIds.length > 0 && isExactAnswerMatch(selectedIds, correctIds);

      if (isCorrect) totalCorrect++;

      if (!alreadyFinished) {
        if (userAttempt) {
          tasks.push(async () => {
            if (userAttempt.isCorrect !== isCorrect) {
              await db
                .update(attempt)
                .set({ isCorrect })
                .where(eq(attempt.id, userAttempt.id));
            }
            if (userAttempt.isCorrect === null) {
              await recordQuestionStat(user.id, qId, isCorrect);
            }
          });
        } else if (session.mode === "exam") {
          tasks.push(async () => {
            await db.insert(attempt).values({
              sessionId: session.id,
              userId: user.id,
              questionId: qId,
              selectedOptionIds: [],
              isCorrect: false,
              timeSpentSec: 0,
              flagged: false,
              answeredAt: new Date(),
            });
            await recordQuestionStat(user.id, qId, false);
          });
        }
      }
    }

    // Eksekusi pembaruan skor & spaced repetition secara paralel per batch agar jauh lebih cepat
    const BATCH_SIZE = 10;
    for (let i = 0; i < tasks.length; i += BATCH_SIZE) {
      await Promise.all(tasks.slice(i, i + BATCH_SIZE).map((fn) => fn()));
    }

    const totalQuestions = session.questionOrder.length;
    const scorePct =
      totalQuestions > 0
        ? Math.round((totalCorrect / totalQuestions) * 10000) / 100
        : 0;

    const finishedAt = session.finishedAt ?? new Date();

    if (!alreadyFinished) {
      await db
        .update(quizSession)
        .set({
          finishedAt,
          correctCount: totalCorrect,
          scorePct: scorePct.toFixed(2),
        })
        .where(eq(quizSession.id, session.id));
    }

    const [gradedQuestions, finalAttempts] = await Promise.all([
      loadQuestionsByIds(
        session.questionOrder,
        session.optionOrders ?? {},
        true
      ) as Promise<GradedQuestionDTO[]>,
      db
        .select()
        .from(attempt)
        .where(
          and(eq(attempt.sessionId, session.id), eq(attempt.userId, user.id))
        ),
    ]);

    const finalAttemptMap = new Map(
      finalAttempts.map((a) => [a.questionId, a])
    );

    // Hitung breakdown skor per 4 Domain CLF-C02
    const domainBreakdown = allDomains
      .sort((a, b) => a.id - b.id)
      .map((d) => {
        const domainQs = gradedQuestions.filter((q) => q.domainId === d.id);
        const correct = domainQs.filter(
          (q) => finalAttemptMap.get(q.id)?.isCorrect === true
        ).length;
        const total = domainQs.length;
        return {
          domainId: d.id,
          code: d.code,
          name: d.name,
          weightPct: d.weightPct,
          correct,
          total,
          accuracyPct: total > 0 ? Math.round((correct / total) * 100) : 0,
        };
      });

    return NextResponse.json({
      session: {
        id: session.id,
        mode: session.mode,
        totalQuestions,
        correctCount: totalCorrect,
        scorePct,
        passed: scorePct >= 70,
        startedAt: session.startedAt.toISOString(),
        finishedAt: finishedAt.toISOString(),
      },
      domainBreakdown,
      questions: gradedQuestions,
      attempts: finalAttempts.map((a) => ({
        questionId: a.questionId,
        selectedOptionIds: a.selectedOptionIds,
        isCorrect: a.isCorrect,
        timeSpentSec: a.timeSpentSec,
        flagged: a.flagged,
        answeredAt: a.answeredAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error("POST /api/sessions/[id]/finish error:", error);
    return NextResponse.json(
      { error: "Gagal menyelesaikan sesi." },
      { status: 500 }
    );
  }
}

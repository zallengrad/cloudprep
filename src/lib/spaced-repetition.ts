import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { userQuestionStat } from "@/db/schema";

const CORRECT_INTERVAL_DAYS = [3, 7, 14, 30] as const;

export function isExactAnswerMatch(
  selectedIds: string[],
  correctIds: string[]
): boolean {
  const selectedSet = new Set(selectedIds);
  const correctSet = new Set(correctIds);
  if (selectedSet.size !== correctSet.size) return false;
  for (const id of correctSet) {
    if (!selectedSet.has(id)) return false;
  }
  return true;
}

export function computeNextReviewDate(
  isCorrect: boolean,
  currentStreak: number,
  now: Date = new Date()
): { nextStreak: number; nextReviewAt: Date } {
  const msPerDay = 24 * 60 * 60 * 1000;
  if (!isCorrect) {
    return {
      nextStreak: 0,
      nextReviewAt: new Date(now.getTime() + 1 * msPerDay),
    };
  }
  const nextStreak = currentStreak + 1;
  const idx = Math.min(nextStreak - 1, CORRECT_INTERVAL_DAYS.length - 1);
  const days = CORRECT_INTERVAL_DAYS[idx];
  return {
    nextStreak,
    nextReviewAt: new Date(now.getTime() + days * msPerDay),
  };
}

export async function recordQuestionStat(
  userId: string,
  questionId: string,
  isCorrect: boolean,
  now: Date = new Date()
) {
  const [existing] = await db
    .select()
    .from(userQuestionStat)
    .where(
      and(
        eq(userQuestionStat.userId, userId),
        eq(userQuestionStat.questionId, questionId)
      )
    )
    .limit(1);

  const currentStreak = existing?.streak ?? 0;
  const { nextStreak, nextReviewAt } = computeNextReviewDate(
    isCorrect,
    currentStreak,
    now
  );

  if (!existing) {
    await db.insert(userQuestionStat).values({
      userId,
      questionId,
      timesSeen: 1,
      timesCorrect: isCorrect ? 1 : 0,
      timesWrong: isCorrect ? 0 : 1,
      streak: nextStreak,
      lastAttemptAt: now,
      nextReviewAt,
    });
    return;
  }

  await db
    .update(userQuestionStat)
    .set({
      timesSeen: existing.timesSeen + 1,
      timesCorrect: existing.timesCorrect + (isCorrect ? 1 : 0),
      timesWrong: existing.timesWrong + (isCorrect ? 0 : 1),
      streak: nextStreak,
      lastAttemptAt: now,
      nextReviewAt,
    })
    .where(
      and(
        eq(userQuestionStat.userId, userId),
        eq(userQuestionStat.questionId, questionId)
      )
    );
}

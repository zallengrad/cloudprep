import { NextResponse, connection } from "next/server";
import { and, asc, desc, eq, gt, isNotNull, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  domain,
  question,
  questionTag,
  quizSession,
  tag,
  userQuestionStat,
} from "@/db/schema";
import { getAuthenticatedUser } from "@/lib/supabase/server";

export async function GET() {
  await connection();
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const now = new Date();

    const [
      allDomains,
      examSessions,
      recentSessions,
      statSummary,
      domainStats,
      dueReviewRow,
      tagStats,
    ] = await Promise.all([
      db.select().from(domain).orderBy(asc(domain.id)),
      db
        .select({
          scorePct: quizSession.scorePct,
          finishedAt: quizSession.finishedAt,
        })
        .from(quizSession)
        .where(
          and(
            eq(quizSession.userId, user.id),
            eq(quizSession.mode, "exam"),
            isNotNull(quizSession.finishedAt)
          )
        )
        .orderBy(desc(quizSession.finishedAt))
        .limit(5),
      db
        .select({
          id: quizSession.id,
          mode: quizSession.mode,
          totalQuestions: quizSession.totalQuestions,
          correctCount: quizSession.correctCount,
          scorePct: quizSession.scorePct,
          startedAt: quizSession.startedAt,
          finishedAt: quizSession.finishedAt,
        })
        .from(quizSession)
        .where(eq(quizSession.userId, user.id))
        .orderBy(desc(quizSession.startedAt))
        .limit(6),
      db
        .select({
          totalAnswered: sql<number>`coalesce(sum(${userQuestionStat.timesSeen}), 0)::int`,
          totalCorrect: sql<number>`coalesce(sum(${userQuestionStat.timesCorrect}), 0)::int`,
          uniqueQuestions: sql<number>`count(*)::int`,
        })
        .from(userQuestionStat)
        .where(eq(userQuestionStat.userId, user.id)),
      db
        .select({
          domainId: question.domainId,
          timesSeen: sql<number>`coalesce(sum(${userQuestionStat.timesSeen}), 0)::int`,
          timesCorrect: sql<number>`coalesce(sum(${userQuestionStat.timesCorrect}), 0)::int`,
        })
        .from(userQuestionStat)
        .innerJoin(question, eq(question.id, userQuestionStat.questionId))
        .where(eq(userQuestionStat.userId, user.id))
        .groupBy(question.domainId),
      db
        .select({
          dueCount: sql<number>`count(*)::int`,
        })
        .from(userQuestionStat)
        .where(
          and(
            eq(userQuestionStat.userId, user.id),
            gt(userQuestionStat.timesWrong, 0),
            lte(userQuestionStat.nextReviewAt, now)
          )
        ),
      db
        .select({
          slug: tag.slug,
          name: tag.name,
          timesSeen: sql<number>`coalesce(sum(${userQuestionStat.timesSeen}), 0)::int`,
          timesWrong: sql<number>`coalesce(sum(${userQuestionStat.timesWrong}), 0)::int`,
        })
        .from(userQuestionStat)
        .innerJoin(
          questionTag,
          eq(questionTag.questionId, userQuestionStat.questionId)
        )
        .innerJoin(tag, eq(tag.id, questionTag.tagId))
        .where(eq(userQuestionStat.userId, user.id))
        .groupBy(tag.id, tag.slug, tag.name),
    ]);

    const examScores = examSessions
      .map((s) => (s.scorePct ? Number(s.scorePct) : null))
      .filter((v): v is number => v !== null);

    const avgExamScore =
      examScores.length > 0
        ? Math.round(
            (examScores.reduce((a, b) => a + b, 0) / examScores.length) * 10
          ) / 10
        : null;

    const totalAnswered = statSummary[0]?.totalAnswered ?? 0;
    const totalCorrect = statSummary[0]?.totalCorrect ?? 0;
    const overallAccuracy =
      totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;

    const domainStatMap = new Map(domainStats.map((d) => [d.domainId, d]));
    const domainPerformance = allDomains.map((d) => {
      const stat = domainStatMap.get(d.id);
      const seen = stat?.timesSeen ?? 0;
      const correct = stat?.timesCorrect ?? 0;
      return {
        domainId: d.id,
        code: d.code,
        name: d.name,
        weightPct: d.weightPct,
        timesSeen: seen,
        timesCorrect: correct,
        accuracyPct: seen > 0 ? Math.round((correct / seen) * 100) : 0,
      };
    });

    const weakestTags = tagStats
      .filter((t) => t.timesSeen > 0 && t.timesWrong > 0)
      .map((t) => ({
        slug: t.slug,
        name: t.name,
        timesSeen: t.timesSeen,
        timesWrong: t.timesWrong,
        wrongRatePct: Math.round((t.timesWrong / t.timesSeen) * 100),
      }))
      .sort((a, b) => b.wrongRatePct - a.wrongRatePct || b.timesWrong - a.timesWrong)
      .slice(0, 5);

    const readinessScore = avgExamScore ?? overallAccuracy;

    return NextResponse.json({
      user,
      summary: {
        avgExamScore,
        examCount: examScores.length,
        totalAnswered,
        uniqueQuestions: statSummary[0]?.uniqueQuestions ?? 0,
        overallAccuracy,
        passedReadiness: readinessScore >= 70 && totalAnswered > 0,
        dueReviewCount: dueReviewRow[0]?.dueCount ?? 0,
      },
      domainPerformance,
      weakestTags,
      recentSessions: recentSessions.map((s) => ({
        id: s.id,
        mode: s.mode,
        totalQuestions: s.totalQuestions,
        correctCount: s.correctCount,
        scorePct: s.scorePct ? Number(s.scorePct) : null,
        startedAt: s.startedAt.toISOString(),
        finishedAt: s.finishedAt?.toISOString() ?? null,
      })),
    });
  } catch (error) {
    console.error("GET /api/dashboard error:", error);
    return NextResponse.json(
      { error: "Gagal memuat data dashboard." },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import { and, eq, gt, inArray, lte, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  option,
  question,
  questionTag,
  quizSession,
  tag,
  userQuestionStat,
} from "@/db/schema";
import { getAuthenticatedUser } from "@/lib/supabase/server";
import { loadQuestionsByIds } from "@/lib/quiz-service";
import { shuffleArray } from "@/lib/utils";

const EXAM_DOMAIN_WEIGHTS: { domainId: number; count: number }[] = [
  { domainId: 1, count: 16 }, // Cloud Concepts (24%)
  { domainId: 2, count: 19 }, // Security and Compliance (30%)
  { domainId: 3, count: 22 }, // Cloud Technology and Services (34%)
  { domainId: 4, count: 8 }, // Billing, Pricing, and Support (12%)
];

const EXAM_DURATION_SEC = 90 * 60; // 90 menit

const CreateSessionSchema = z.object({
  mode: z.enum(["practice", "exam", "review-wrong"]),
  source: z.string().min(1).optional(),
  domainId: z.number().int().min(1).max(4).optional(),
  tagSlug: z.string().min(1).optional(),
  difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  count: z.number().int().min(1).max(65).optional(),
  questionIds: z.array(z.string().uuid()).max(30).optional(),
});

export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = CreateSessionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Payload tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { mode, source, domainId, tagSlug, difficulty, count, questionIds } =
      parsed.data;

    let selectedQuestionIds: string[] = [];

    if (mode === "exam") {
      if (source) {
        // Jika pengguna memilih paket tertentu (misal Paket A / Paket B),
        // ambil hingga 65 soal acak dari paket tersebut.
        const rows = await db
          .select({ id: question.id })
          .from(question)
          .where(
            and(
              eq(question.status, "published"),
              eq(question.source, source.toLowerCase().trim())
            )
          )
          .orderBy(sql`random()`)
          .limit(65);
        selectedQuestionIds = rows.map((r) => r.id);
      } else {
        // Pilih 65 soal acak lintas semua paket sesuai bobot resmi domain: 16 / 19 / 22 / 8
        const pickedPerDomain = await Promise.all(
          EXAM_DOMAIN_WEIGHTS.map(async ({ domainId: dId, count: limit }) => {
            const rows = await db
              .select({ id: question.id })
              .from(question)
              .where(
                and(
                  eq(question.status, "published"),
                  eq(question.domainId, dId)
                )
              )
              .orderBy(sql`random()`)
              .limit(limit);
            return rows.map((r) => r.id);
          })
        );

        selectedQuestionIds = shuffleArray(pickedPerDomain.flat());
      }

      if (selectedQuestionIds.length === 0) {
        return NextResponse.json(
          {
            error:
              "Bank soal untuk paket ini masih kosong. Jalankan `npm run seed` terlebih dahulu.",
          },
          { status: 400 }
        );
      }
    } else if (mode === "review-wrong") {
      const now = new Date();
      const dueRows = await db
        .select({ questionId: userQuestionStat.questionId })
        .from(userQuestionStat)
        .innerJoin(question, eq(question.id, userQuestionStat.questionId))
        .where(
          and(
            eq(userQuestionStat.userId, user.id),
            gt(userQuestionStat.timesWrong, 0),
            lte(userQuestionStat.nextReviewAt, now),
            eq(question.status, "published")
          )
        )
        .orderBy(userQuestionStat.nextReviewAt)
        .limit(count ?? 20);

      selectedQuestionIds = dueRows.map((r) => r.questionId);
      if (selectedQuestionIds.length === 0) {
        return NextResponse.json(
          {
            error:
              "Tidak ada soal lemah yang jatuh tempo untuk direview saat ini.",
          },
          { status: 404 }
        );
      }
    } else {
      // mode === "practice"
      if (questionIds && questionIds.length > 0) {
        const rows = await db
          .select({ id: question.id })
          .from(question)
          .where(
            and(
              inArray(question.id, questionIds),
              eq(question.status, "published")
            )
          );
        selectedQuestionIds = rows.map((r) => r.id);
      } else {
        const conditions = [eq(question.status, "published")];
        if (source) {
          conditions.push(eq(question.source, source.toLowerCase().trim()));
        }
        if (domainId) conditions.push(eq(question.domainId, domainId));
        if (difficulty) conditions.push(eq(question.difficulty, difficulty));

        if (tagSlug) {
          const [foundTag] = await db
            .select({ id: tag.id })
            .from(tag)
            .where(eq(tag.slug, tagSlug.toLowerCase()))
            .limit(1);

          if (!foundTag) {
            return NextResponse.json(
              { error: `Tag '${tagSlug}' tidak ditemukan.` },
              { status: 404 }
            );
          }

          const rows = await db
            .select({ id: question.id })
            .from(question)
            .innerJoin(questionTag, eq(question.id, questionTag.questionId))
            .where(and(...conditions, eq(questionTag.tagId, foundTag.id)))
            .orderBy(sql`random()`)
            .limit(count ?? 10);
          selectedQuestionIds = rows.map((r) => r.id);
        } else {
          const rows = await db
            .select({ id: question.id })
            .from(question)
            .where(and(...conditions))
            .orderBy(sql`random()`)
            .limit(count ?? 10);
          selectedQuestionIds = rows.map((r) => r.id);
        }
      }

      if (selectedQuestionIds.length === 0) {
        return NextResponse.json(
          {
            error:
              "Tidak ditemukan soal yang cocok dengan kombinasi filter tersebut.",
          },
          { status: 404 }
        );
      }
    }

    // Acak urutan opsi untuk setiap soal dan simpan di session agar konsisten saat refresh
    const optRows = await db
      .select({ id: option.id, questionId: option.questionId })
      .from(option)
      .where(inArray(option.questionId, selectedQuestionIds));

    const optsByQ = new Map<string, string[]>();
    for (const row of optRows) {
      const arr = optsByQ.get(row.questionId) ?? [];
      arr.push(row.id);
      optsByQ.set(row.questionId, arr);
    }

    const optionOrders: Record<string, string[]> = {};
    for (const qId of selectedQuestionIds) {
      optionOrders[qId] = shuffleArray(optsByQ.get(qId) ?? []);
    }

    const durationLimitSec = mode === "exam" ? EXAM_DURATION_SEC : null;

    const [created] = await db
      .insert(quizSession)
      .values({
        userId: user.id,
        mode,
        questionOrder: selectedQuestionIds,
        optionOrders,
        totalQuestions: selectedQuestionIds.length,
        durationLimitSec,
        filters: { source, domainId, tagSlug, difficulty, count },
      })
      .returning();

    // Wajib includeAnswers = false agar is_correct & why tidak pernah bocor
    const publicQuestions = await loadQuestionsByIds(
      selectedQuestionIds,
      optionOrders,
      false
    );

    return NextResponse.json(
      {
        session: {
          id: created.id,
          mode: created.mode,
          totalQuestions: created.totalQuestions,
          durationLimitSec: created.durationLimitSec,
          startedAt: created.startedAt.toISOString(),
          finishedAt: null,
          serverNow: new Date().toISOString(),
        },
        questions: publicQuestions,
        attempts: [],
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/sessions error:", error);
    return NextResponse.json(
      { error: "Gagal membuat sesi baru." },
      { status: 500 }
    );
  }
}

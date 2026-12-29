import { NextResponse, connection } from "next/server";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  domain,
  question,
  questionTag,
  questionText,
  tag,
} from "@/db/schema";
import { getAuthenticatedUser } from "@/lib/supabase/server";

export async function GET(request: Request) {
  await connection();
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") ?? "").trim();
    const domainIdParam = searchParams.get("domainId");
    const tagSlug = (searchParams.get("tag") ?? "").trim().toLowerCase();

    const domainId = domainIdParam ? Number(domainIdParam) : undefined;

    if (!q && !domainId && !tagSlug) {
      return NextResponse.json({ results: [] });
    }

    const conditions = [eq(question.status, "published")];
    if (domainId && !Number.isNaN(domainId)) {
      conditions.push(eq(question.domainId, domainId));
    }

    let tagFilterIds: string[] | null = null;
    if (tagSlug) {
      const tagged = await db
        .select({ questionId: questionTag.questionId })
        .from(questionTag)
        .innerJoin(tag, eq(tag.id, questionTag.tagId))
        .where(eq(tag.slug, tagSlug));
      tagFilterIds = tagged.map((t) => t.questionId);
      if (tagFilterIds.length === 0) {
        return NextResponse.json({ results: [] });
      }
      conditions.push(inArray(question.id, tagFilterIds));
    }

    let matchedQuestionIds: string[] = [];

    if (q) {
      // Full-Text Search menggunakan tsvector + websearch_to_tsquery (GIN index)
      const tsQuery = sql`websearch_to_tsquery('simple', ${q})`;
      const rankExpr = sql<number>`max(ts_rank(${questionText.searchVector}, ${tsQuery}))`;

      const rows = await db
        .select({
          questionId: question.id,
          rank: rankExpr,
        })
        .from(questionText)
        .innerJoin(question, eq(question.id, questionText.questionId))
        .where(
          and(
            ...conditions,
            sql`${questionText.searchVector} @@ ${tsQuery}`
          )
        )
        .groupBy(question.id)
        .orderBy(desc(rankExpr))
        .limit(20);

      matchedQuestionIds = rows.map((r) => r.questionId);
    } else {
      const rows = await db
        .select({ questionId: question.id })
        .from(question)
        .where(and(...conditions))
        .limit(20);
      matchedQuestionIds = rows.map((r) => r.questionId);
    }

    if (matchedQuestionIds.length === 0) {
      return NextResponse.json({ results: [] });
    }

    const [qRows, qtRows, dRows, tRows] = await Promise.all([
      db.select().from(question).where(inArray(question.id, matchedQuestionIds)),
      db
        .select()
        .from(questionText)
        .where(inArray(questionText.questionId, matchedQuestionIds)),
      db.select().from(domain),
      db
        .select({
          questionId: questionTag.questionId,
          slug: tag.slug,
          name: tag.name,
        })
        .from(questionTag)
        .innerJoin(tag, eq(tag.id, questionTag.tagId))
        .where(inArray(questionTag.questionId, matchedQuestionIds)),
    ]);

    const qMap = new Map(qRows.map((r) => [r.id, r]));
    const dMap = new Map(dRows.map((d) => [d.id, d]));

    const textMap = new Map<
      string,
      { stemEn: string; explanationId: string | null; examTipId: string | null }
    >();
    for (const qt of qtRows) {
      const cur = textMap.get(qt.questionId) ?? {
        stemEn: "",
        explanationId: null,
        examTipId: null,
      };
      if (qt.lang === "en") cur.stemEn = qt.stem;
      if (qt.lang === "id") {
        cur.explanationId = qt.explanation;
        cur.examTipId = qt.examTip;
        if (!cur.stemEn) cur.stemEn = qt.stem;
      }
      textMap.set(qt.questionId, cur);
    }

    const tagsByQ = new Map<string, { slug: string; name: string }[]>();
    for (const t of tRows) {
      const arr = tagsByQ.get(t.questionId) ?? [];
      arr.push({ slug: t.slug, name: t.name });
      tagsByQ.set(t.questionId, arr);
    }

    const results = matchedQuestionIds
      .map((id) => {
        const qRow = qMap.get(id);
        if (!qRow) return null;
        const dom = dMap.get(qRow.domainId);
        const txt = textMap.get(id);
        return {
          id: qRow.id,
          code: qRow.code,
          domainId: qRow.domainId,
          domainCode: dom?.code ?? `D${qRow.domainId}`,
          domainName: dom?.name ?? `Domain ${qRow.domainId}`,
          type: qRow.type,
          difficulty: qRow.difficulty,
          stemEn: txt?.stemEn ?? "",
          explanationId: txt?.explanationId ?? null,
          examTipId: txt?.examTipId ?? null,
          tags: tagsByQ.get(id) ?? [],
        };
      })
      .filter(Boolean);

    return NextResponse.json({ results });
  } catch (error) {
    console.error("GET /api/questions/search error:", error);
    return NextResponse.json(
      { error: "Gagal melakukan pencarian soal." },
      { status: 500 }
    );
  }
}

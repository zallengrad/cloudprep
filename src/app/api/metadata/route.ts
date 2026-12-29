import { NextResponse, connection } from "next/server";
import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { domain, question, questionTag, tag } from "@/db/schema";

export async function GET() {
  await connection();
  try {
    const [domains, tags, domainCounts, packageRows] = await Promise.all([
      db.select().from(domain).orderBy(asc(domain.id)),
      db
        .select({
          id: tag.id,
          slug: tag.slug,
          name: tag.name,
          count: sql<number>`count(distinct ${questionTag.questionId})::int`,
        })
        .from(tag)
        .leftJoin(questionTag, eq(tag.id, questionTag.tagId))
        .leftJoin(
          question,
          sql`${question.id} = ${questionTag.questionId} AND ${question.status} = 'published'`
        )
        .groupBy(tag.id, tag.slug, tag.name)
        .orderBy(asc(tag.name)),
      db
        .select({
          domainId: question.domainId,
          count: sql<number>`count(*)::int`,
        })
        .from(question)
        .where(eq(question.status, "published"))
        .groupBy(question.domainId),
      db
        .select({
          source: question.source,
          packageName: sql<string>`max(${question.packageName})`,
          count: sql<number>`count(*)::int`,
        })
        .from(question)
        .where(eq(question.status, "published"))
        .groupBy(question.source)
        .orderBy(asc(sql`max(${question.packageName})`)),
    ]);

    const countByDomain = new Map(
      domainCounts.map((d) => [d.domainId, d.count])
    );

    return NextResponse.json({
      domains: domains.map((d) => ({
        ...d,
        availableQuestions: countByDomain.get(d.id) ?? 0,
      })),
      tags: tags.filter((t) => t.count > 0),
      packages: packageRows.map((p) => ({
        source: p.source,
        name: p.packageName,
        count: p.count,
      })),
    });
  } catch (error) {
    console.error("GET /api/metadata error:", error);
    return NextResponse.json(
      { error: "Gagal memuat metadata domain dan tag." },
      { status: 500 }
    );
  }
}

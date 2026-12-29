import { inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  domain,
  option,
  optionText,
  question,
  questionTag,
  questionText,
  reference,
  tag,
} from "@/db/schema";

export interface PublicOptionDTO {
  id: string;
  label: string;
}

export interface GradedOptionDTO extends PublicOptionDTO {
  isCorrect: boolean;
  whyId: string | null;
  whyEn: string | null;
}

export interface ReferenceDTO {
  id: string;
  title: string;
  url: string;
}

export interface PublicQuestionDTO {
  id: string;
  code: string;
  domainId: number;
  domainCode: string;
  domainName: string;
  type: "single" | "multiple";
  correctCount: number;
  difficulty: number;
  stemEn: string;
  tags: { slug: string; name: string }[];
  options: PublicOptionDTO[];
}

export interface GradedQuestionDTO extends Omit<PublicQuestionDTO, "options"> {
  explanationId: string | null;
  explanationEn: string | null;
  examTipId: string | null;
  examTipEn: string | null;
  options: GradedOptionDTO[];
  references: ReferenceDTO[];
}

export async function loadQuestionsByIds(
  questionIds: string[],
  optionOrders: Record<string, string[]>,
  includeAnswers: boolean
): Promise<(PublicQuestionDTO | GradedQuestionDTO)[]> {
  if (questionIds.length === 0) return [];

  const [qRows, dRows, qtRows, qTagRows, optRows, refRows] = await Promise.all([
    db.select().from(question).where(inArray(question.id, questionIds)),
    db.select().from(domain),
    db
      .select()
      .from(questionText)
      .where(inArray(questionText.questionId, questionIds)),
    db
      .select({
        questionId: questionTag.questionId,
        slug: tag.slug,
        name: tag.name,
      })
      .from(questionTag)
      .innerJoin(tag, eqJoin(questionTag.tagId, tag.id))
      .where(inArray(questionTag.questionId, questionIds)),
    db.select().from(option).where(inArray(option.questionId, questionIds)),
    includeAnswers
      ? db
          .select()
          .from(reference)
          .where(inArray(reference.questionId, questionIds))
      : Promise.resolve([]),
  ]);

  const optionIds = optRows.map((o) => o.id);
  const optTextRows =
    optionIds.length > 0
      ? await db
          .select()
          .from(optionText)
          .where(inArray(optionText.optionId, optionIds))
      : [];

  const domainMap = new Map(dRows.map((d) => [d.id, d]));
  const questionMap = new Map(qRows.map((q) => [q.id, q]));

  const qtMap = new Map<
    string,
    { en?: (typeof qtRows)[number]; id?: (typeof qtRows)[number] }
  >();
  for (const row of qtRows) {
    const entry = qtMap.get(row.questionId) ?? {};
    if (row.lang === "en") entry.en = row;
    if (row.lang === "id") entry.id = row;
    qtMap.set(row.questionId, entry);
  }

  const tagsMap = new Map<string, { slug: string; name: string }[]>();
  for (const t of qTagRows) {
    const arr = tagsMap.get(t.questionId) ?? [];
    arr.push({ slug: t.slug, name: t.name });
    tagsMap.set(t.questionId, arr);
  }

  const optTextMap = new Map<
    string,
    { en?: (typeof optTextRows)[number]; id?: (typeof optTextRows)[number] }
  >();
  for (const ot of optTextRows) {
    const entry = optTextMap.get(ot.optionId) ?? {};
    if (ot.lang === "en") entry.en = ot;
    if (ot.lang === "id") entry.id = ot;
    optTextMap.set(ot.optionId, entry);
  }

  const optsByQuestion = new Map<string, (typeof optRows)[number][]>();
  for (const o of optRows) {
    const arr = optsByQuestion.get(o.questionId) ?? [];
    arr.push(o);
    optsByQuestion.set(o.questionId, arr);
  }

  const refsByQuestion = new Map<string, ReferenceDTO[]>();
  for (const r of refRows) {
    const arr = refsByQuestion.get(r.questionId) ?? [];
    arr.push({ id: r.id, title: r.title, url: r.url });
    refsByQuestion.set(r.questionId, arr);
  }

  const result: (PublicQuestionDTO | GradedQuestionDTO)[] = [];

  for (const qId of questionIds) {
    const q = questionMap.get(qId);
    if (!q) continue;
    const dom = domainMap.get(q.domainId);
    const texts = qtMap.get(qId);
    const rawOptions = optsByQuestion.get(qId) ?? [];

    const orderIds = optionOrders[qId];
    const orderedOptions = orderIds
      ? orderIds
          .map((oid) => rawOptions.find((o) => o.id === oid))
          .filter((o): o is (typeof rawOptions)[number] => Boolean(o))
      : [...rawOptions].sort((a, b) => a.position - b.position);

    const base: PublicQuestionDTO = {
      id: q.id,
      code: q.code,
      domainId: q.domainId,
      domainCode: dom?.code ?? `D${q.domainId}`,
      domainName: dom?.name ?? `Domain ${q.domainId}`,
      type: q.type as "single" | "multiple",
      correctCount: q.correctCount,
      difficulty: q.difficulty,
      stemEn: texts?.en?.stem ?? texts?.id?.stem ?? "",
      tags: tagsMap.get(qId) ?? [],
      options: orderedOptions.map((o) => ({
        id: o.id,
        label: optTextMap.get(o.id)?.en?.label ?? "",
      })),
    };

    if (!includeAnswers) {
      result.push(base);
    } else {
      const graded: GradedQuestionDTO = {
        ...base,
        explanationId: texts?.id?.explanation ?? null,
        explanationEn: texts?.en?.explanation ?? null,
        examTipId: texts?.id?.examTip ?? null,
        examTipEn: texts?.en?.examTip ?? null,
        options: orderedOptions.map((o) => ({
          id: o.id,
          label: optTextMap.get(o.id)?.en?.label ?? "",
          isCorrect: o.isCorrect,
          whyId: optTextMap.get(o.id)?.id?.why ?? null,
          whyEn: optTextMap.get(o.id)?.en?.why ?? null,
        })),
        references: refsByQuestion.get(qId) ?? [],
      };
      result.push(graded);
    }
  }

  return result;
}

import { eq as eqJoin } from "drizzle-orm";

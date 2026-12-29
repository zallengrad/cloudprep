import { config } from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { eq } from "drizzle-orm";
import { z } from "zod";
import * as schema from "./schema";

config({ path: ".env.local" });
config({ path: ".env" });

const DOMAINS = [
  {
    id: 1,
    code: "D1",
    name: "Cloud Concepts",
    weightPct: 24,
    examQuestionCount: 16,
  },
  {
    id: 2,
    code: "D2",
    name: "Security and Compliance",
    weightPct: 30,
    examQuestionCount: 19,
  },
  {
    id: 3,
    code: "D3",
    name: "Cloud Technology and Services",
    weightPct: 34,
    examQuestionCount: 22,
  },
  {
    id: 4,
    code: "D4",
    name: "Billing, Pricing, and Support",
    weightPct: 12,
    examQuestionCount: 8,
  },
] as const;

// Explicit mapping agar urutan paket tetap konsisten walau nama file beragam
const KNOWN_FILE_PACKAGES: Record<
  string,
  { source: string; packageName: string }
> = {
  "domain-1-cloud-concepts.json": { source: "paket-a", packageName: "Paket A" },
  "domain-2-security-compliance.json": {
    source: "paket-a",
    packageName: "Paket A",
  },
  "domain-3-cloud-technology.json": {
    source: "paket-a",
    packageName: "Paket A",
  },
  "domain-4-billing-pricing.json": {
    source: "paket-a",
    packageName: "Paket A",
  },
  "aws_ccp_questions_seed_4.json": {
    source: "practice-test-4",
    packageName: "Paket B",
  },
  "aws_ccp_pt3_seed.json": {
    source: "practice-test-3",
    packageName: "Paket C",
  },
};

// Format A (domain-*.json): options[].text.{en,id}
const OptionFormatASchema = z.object({
  position: z.number().int().min(1).max(6).optional(),
  correct: z.boolean(),
  text: z.object({
    en: z.object({
      label: z.string().min(1, "English option label is required"),
      why: z.string().optional(),
    }),
    id: z
      .object({
        label: z.string().optional(),
        why: z.string().min(1, "Indonesian 'why' explanation is required"),
      })
      .optional(),
  }),
});

// Format B (aws_ccp_questions_seed_*.json): options[].body.en + options[].why.id
const OptionFormatBSchema = z.object({
  id: z.string().optional(),
  position: z.number().int().min(1).max(6).optional(),
  correct: z.boolean(),
  body: z.object({
    en: z.string().min(1, "English option body is required"),
    id: z.string().optional(),
  }),
  why: z
    .object({
      en: z.string().optional(),
      id: z.string().min(1, "Indonesian 'why' explanation is required"),
    })
    .optional(),
});

// Format C (aws_ccp_pt3_seed.json): options[].en + options[].why_id
const OptionFormatCSchema = z.object({
  position: z.number().int().min(1).max(6).optional(),
  correct: z.boolean(),
  en: z.string().min(1, "English option text is required"),
  id: z.string().optional(),
  why_id: z.string().optional(),
  why_en: z.string().optional(),
});

const ReferenceItemSchema = z.union([
  z.object({
    title: z.string().min(1),
    url: z.string().url(),
  }),
  z.string().url(),
]);

const RawQuestionSchema = z.object({
  id: z.string().optional(),
  code: z.string().min(3),
  domainId: z.number().int().min(1).max(4).optional(),
  domain: z.number().int().min(1).max(4).optional(),
  type: z.enum(["single", "multiple"]),
  correctCount: z.number().int().min(1).max(4).optional(),
  correct_count: z.number().int().min(1).max(4).optional(),
  difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]).default(2),
  status: z.enum(["draft", "published", "outdated"]).default("published"),
  source: z.string().min(1).optional(),
  version: z.number().int().min(1).default(1),
  tags: z.array(z.string().min(1)).min(1),
  text: z.object({
    en: z.object({
      stem: z.string().min(10, "English question stem is required"),
      explanation: z.string().optional(),
      examTip: z.string().optional(),
      exam_tip: z.string().optional(),
    }),
    id: z.object({
      stem: z.string().optional(),
      explanation: z.string().min(10, "Indonesian explanation is required"),
      examTip: z.string().min(3).optional(),
      exam_tip: z.string().min(3).optional(),
    }),
  }),
  options: z
    .array(
      z.union([OptionFormatASchema, OptionFormatBSchema, OptionFormatCSchema])
    )
    .min(4)
    .max(6),
  references: z.array(ReferenceItemSchema).default([]),
});

interface NormalizedQuestion {
  code: string;
  domainId: number;
  type: "single" | "multiple";
  correctCount: number;
  difficulty: 1 | 2 | 3;
  status: "draft" | "published" | "outdated";
  source: string;
  packageName: string;
  version: number;
  tags: string[];
  text: {
    en: { stem: string; explanation: string | null; examTip: string | null };
    id: { stem: string; explanation: string; examTip: string | null };
  };
  options: {
    position: number;
    correct: boolean;
    en: { label: string; why: string | null };
    id: { label: string; why: string | null };
  }[];
  references: { title: string; url: string }[];
}

function buildReferenceTitle(urlStr: string): string {
  try {
    const parsed = new URL(urlStr);
    const segments = parsed.pathname
      .split("/")
      .filter(Boolean)
      .map((s) => s.replace(/\.html?$/i, ""));
    const last = segments[segments.length - 1] ?? parsed.hostname;
    const readable = last
      .replace(/[-_]+/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
    return `AWS Docs: ${readable}`;
  } catch {
    return "AWS Documentation";
  }
}

function normalizeQuestion(
  raw: z.infer<typeof RawQuestionSchema>,
  publishDrafts: boolean,
  defaultSource: string,
  defaultPackageName: string
): NormalizedQuestion {
  const domainId = raw.domainId ?? raw.domain;
  if (!domainId) {
    throw new Error(`Question ${raw.code} is missing domain / domainId.`);
  }

  const actualCorrect = raw.options.filter((o) => o.correct).length;
  const expectedCorrect =
    raw.correctCount ??
    raw.correct_count ??
    (raw.type === "multiple" ? actualCorrect : 1);

  if (raw.type === "single" && actualCorrect !== 1) {
    throw new Error(
      `Question ${raw.code} is 'single' but has ${actualCorrect} correct options (expected 1).`
    );
  }
  if (raw.type === "multiple" && actualCorrect !== expectedCorrect) {
    throw new Error(
      `Question ${raw.code} is 'multiple' with expected ${expectedCorrect} correct options, found ${actualCorrect}.`
    );
  }
  if (raw.type === "multiple" && actualCorrect < 2) {
    throw new Error(
      `Question ${raw.code} is 'multiple' and must have at least 2 correct options.`
    );
  }

  const normalizedOptions = raw.options.map((opt, idx) => {
    const position = opt.position ?? idx + 1;
    if ("text" in opt) {
      return {
        position,
        correct: opt.correct,
        en: { label: opt.text.en.label, why: opt.text.en.why ?? null },
        id: {
          label: opt.text.id?.label ?? opt.text.en.label,
          why: opt.text.id?.why ?? null,
        },
      };
    }
    if ("body" in opt) {
      return {
        position,
        correct: opt.correct,
        en: { label: opt.body.en, why: opt.why?.en ?? null },
        id: { label: opt.body.id ?? opt.body.en, why: opt.why?.id ?? null },
      };
    }
    return {
      position,
      correct: opt.correct,
      en: { label: opt.en, why: opt.why_en ?? null },
      id: { label: opt.id ?? opt.en, why: opt.why_id ?? null },
    };
  });

  const positions = new Set(normalizedOptions.map((o) => o.position));
  if (positions.size !== normalizedOptions.length) {
    throw new Error(`Question ${raw.code} has duplicate option positions.`);
  }

  const normalizedRefs = raw.references.map((r) =>
    typeof r === "string" ? { title: buildReferenceTitle(r), url: r } : r
  );

  const finalStatus =
    publishDrafts && raw.status === "draft" ? "published" : raw.status;

  return {
    code: raw.code,
    domainId,
    type: raw.type,
    correctCount: expectedCorrect,
    difficulty: raw.difficulty,
    status: finalStatus,
    source: (raw.source ?? defaultSource).toLowerCase().trim(),
    packageName: defaultPackageName,
    version: raw.version,
    tags: raw.tags,
    text: {
      en: {
        stem: raw.text.en.stem,
        explanation: raw.text.en.explanation ?? null,
        examTip: raw.text.en.examTip ?? raw.text.en.exam_tip ?? null,
      },
      id: {
        stem: raw.text.id.stem ?? raw.text.en.stem,
        explanation: raw.text.id.explanation,
        examTip: raw.text.id.examTip ?? raw.text.id.exam_tip ?? null,
      },
    },
    options: normalizedOptions,
    references: normalizedRefs,
  };
}

const SeedBundleSchema = z.object({
  meta: z.record(z.string(), z.unknown()).optional(),
  tags: z
    .array(z.object({ slug: z.string().min(1), name: z.string().min(1) }))
    .optional(),
  questions: z.array(RawQuestionSchema),
});

const SeedFileSchema = z.union([
  z.array(RawQuestionSchema),
  SeedBundleSchema,
]);

function formatTagName(
  slug: string,
  customTagNames: Map<string, string>
): string {
  const fromBundle = customTagNames.get(slug);
  if (fromBundle) return fromBundle;

  const map: Record<string, string> = {
    s3: "Amazon S3",
    ec2: "Amazon EC2",
    iam: "AWS IAM",
    vpc: "Amazon VPC",
    rds: "Amazon RDS",
    dynamodb: "Amazon DynamoDB",
    lambda: "AWS Lambda",
    cloudfront: "Amazon CloudFront",
    route53: "Amazon Route 53",
    cloudwatch: "Amazon CloudWatch",
    cloudtrail: "AWS CloudTrail",
    kms: "AWS KMS",
    waf: "AWS WAF",
    shield: "AWS Shield",
    guardduty: "Amazon GuardDuty",
    inspector: "Amazon Inspector",
    macie: "Amazon Macie",
    artifact: "AWS Artifact",
    organizations: "AWS Organizations",
    "trusted-advisor": "AWS Trusted Advisor",
    "cost-explorer": "AWS Cost Explorer",
    budgets: "AWS Budgets",
    "pricing-calculator": "AWS Pricing Calculator",
    "support-plans": "AWS Support Plans",
    "shared-responsibility": "Shared Responsibility Model",
    "well-architected": "Well-Architected Framework",
    caf: "AWS Cloud Adoption Framework",
    "global-infrastructure": "Global Infrastructure",
    "cloud-economics": "Cloud Economics",
    migration: "Cloud Migration",
    ebs: "Amazon EBS",
    efs: "Amazon EFS",
    sqs: "Amazon SQS",
    sns: "Amazon SNS",
    ecs: "Amazon ECS",
    eks: "Amazon EKS",
    fargate: "AWS Fargate",
    "elastic-beanstalk": "AWS Elastic Beanstalk",
    cloudformation: "AWS CloudFormation",
    "auto-scaling": "Auto Scaling",
    elb: "Elastic Load Balancing",
    "api-gateway": "Amazon API Gateway",
    redshift: "Amazon Redshift",
    aurora: "Amazon Aurora",
    "ai-ml": "AI & Machine Learning",
    "secrets-manager": "AWS Secrets Manager",
    cognito: "Amazon Cognito",
    "security-hub": "AWS Security Hub",
    config: "AWS Config",
    "systems-manager": "AWS Systems Manager",
    "savings-plans": "Savings Plans & RI",
    "consolidated-billing": "Consolidated Billing",
    "free-tier": "AWS Free Tier",
    "transit-gateway": "AWS Transit Gateway",
    "security-group": "Security Groups",
    "network-acl": "Network ACL",
  };

  if (map[slug]) return map[slug];
  return slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function getCliArg(prefix: string): string | undefined {
  const found = process.argv.find((a) => a.startsWith(prefix));
  return found ? found.slice(prefix.length) : undefined;
}

async function seed() {
  const publishDrafts =
    process.argv.includes("--publish-drafts") ||
    process.env.PUBLISH_DRAFTS === "true";
  const onlyFile = getCliArg("--file=");
  const overridePackage = getCliArg("--package=");
  const overrideSource = getCliArg("--source=");

  const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DIRECT_URL or DATABASE_URL must be set in .env.local to run seeding."
    );
  }

  const dataDir = path.resolve(process.cwd(), "data", "questions");
  if (!fs.existsSync(dataDir)) {
    throw new Error(`Question data directory not found: ${dataDir}`);
  }

  let files = fs
    .readdirSync(dataDir)
    .filter((f) => f.endsWith(".json"))
    .sort();

  if (onlyFile) {
    files = files.filter((f) => f === onlyFile);
    if (files.length === 0) {
      throw new Error(`File '${onlyFile}' not found in data/questions/`);
    }
  }

  if (files.length === 0) {
    throw new Error("No JSON files found in data/questions/");
  }

  console.log(
    `Found ${files.length} question bank file(s). Validating with Zod...${
      publishDrafts ? " (mode: --publish-drafts ON)" : ""
    }`
  );

  const allQuestions: NormalizedQuestion[] = [];
  const customTagNames = new Map<string, string>();
  const seenCodes = new Set<string>();

  const nextLetters = "DEFGHIJKLMNOPQRSTUVWXYZ";
  let extraIndex = 0;

  for (const file of files) {
    const filePath = path.join(dataDir, file);
    const rawJson = JSON.parse(fs.readFileSync(filePath, "utf-8"));
    const parsed = SeedFileSchema.parse(rawJson);

    const rawQuestions = Array.isArray(parsed) ? parsed : parsed.questions;
    const known = KNOWN_FILE_PACKAGES[file];

    let defaultSource =
      overrideSource ??
      known?.source ??
      rawQuestions[0]?.source ??
      file.replace(/\.json$/i, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");

    let defaultPackageName =
      overridePackage ??
      known?.packageName ??
      (!Array.isArray(parsed) && typeof parsed.meta?.package_name === "string"
        ? parsed.meta.package_name.trim()
        : `Paket ${nextLetters[extraIndex++] ?? String(extraIndex + 3)}`);

    if (!Array.isArray(parsed) && parsed.tags) {
      for (const t of parsed.tags) {
        customTagNames.set(t.slug.toLowerCase().trim(), t.name);
      }
    }

    for (const rq of rawQuestions) {
      const q = normalizeQuestion(
        rq,
        publishDrafts,
        defaultSource,
        defaultPackageName
      );
      if (seenCodes.has(q.code)) {
        throw new Error(
          `Duplicate question code detected across files: ${q.code}`
        );
      }
      seenCodes.add(q.code);
      allQuestions.push(q);
    }
    console.log(
      `  ✓ ${file}: ${rawQuestions.length} questions validated (${defaultPackageName} / ${defaultSource})`
    );
  }

  const publishedCount = allQuestions.filter(
    (q) => q.status === "published"
  ).length;
  const draftCount = allQuestions.filter((q) => q.status === "draft").length;
  console.log(
    `Total validated questions: ${allQuestions.length} (published: ${publishedCount}, draft: ${draftCount})`
  );

  const client = postgres(connectionString, { max: 4 });
  const db = drizzle(client, { schema });

  try {
    // 1. Upsert Domains
    await Promise.all(
      DOMAINS.map((d) =>
        db
          .insert(schema.domain)
          .values(d)
          .onConflictDoUpdate({
            target: schema.domain.id,
            set: {
              code: d.code,
              name: d.name,
              weightPct: d.weightPct,
              examQuestionCount: d.examQuestionCount,
            },
          })
      )
    );

    // 2. Upsert Tags
    const uniqueSlugs = Array.from(
      new Set(allQuestions.flatMap((q) => q.tags.map((t) => t.toLowerCase().trim())))
    );

    const tagIdBySlug = new Map<string, string>();
    await Promise.all(
      uniqueSlugs.map(async (slug) => {
        const name = formatTagName(slug, customTagNames);
        const [upsertedTag] = await db
          .insert(schema.tag)
          .values({ slug, name })
          .onConflictDoUpdate({
            target: schema.tag.slug,
            set: { name },
          })
          .returning({ id: schema.tag.id });
        tagIdBySlug.set(slug, upsertedTag.id);
      })
    );

    // 3. Upsert Questions in small parallel batches (4 at a time)
    const BATCH_SIZE = 4;
    for (let i = 0; i < allQuestions.length; i += BATCH_SIZE) {
      const batch = allQuestions.slice(i, i + BATCH_SIZE);
      await Promise.all(
        batch.map(async (q) => {
          const [upsertedQ] = await db
            .insert(schema.question)
            .values({
              code: q.code,
              domainId: q.domainId,
              type: q.type,
              correctCount: q.correctCount,
              difficulty: q.difficulty,
              status: q.status,
              source: q.source,
              packageName: q.packageName,
              version: q.version,
              updatedAt: new Date(),
            })
            .onConflictDoUpdate({
              target: schema.question.code,
              set: {
                domainId: q.domainId,
                type: q.type,
                correctCount: q.correctCount,
                difficulty: q.difficulty,
                status: q.status,
                source: q.source,
                packageName: q.packageName,
                version: q.version,
                updatedAt: new Date(),
              },
            })
            .returning({ id: schema.question.id });

          const questionId = upsertedQ.id;

          // Replace tags, upsert texts, replace references in parallel
          const uniqueQTags = Array.from(
            new Set(q.tags.map((t) => t.toLowerCase().trim()))
          );

          await Promise.all([
            (async () => {
              await db
                .delete(schema.questionTag)
                .where(eq(schema.questionTag.questionId, questionId));
              if (uniqueQTags.length > 0) {
                await db.insert(schema.questionTag).values(
                  uniqueQTags.map((slug) => ({
                    questionId,
                    tagId: tagIdBySlug.get(slug)!,
                  }))
                );
              }
            })(),
            db
              .insert(schema.questionText)
              .values({
                questionId,
                lang: "en",
                stem: q.text.en.stem,
                explanation: q.text.en.explanation,
                examTip: q.text.en.examTip,
              })
              .onConflictDoUpdate({
                target: [schema.questionText.questionId, schema.questionText.lang],
                set: {
                  stem: q.text.en.stem,
                  explanation: q.text.en.explanation,
                  examTip: q.text.en.examTip,
                },
              }),
            db
              .insert(schema.questionText)
              .values({
                questionId,
                lang: "id",
                stem: q.text.id.stem,
                explanation: q.text.id.explanation,
                examTip: q.text.id.examTip,
              })
              .onConflictDoUpdate({
                target: [schema.questionText.questionId, schema.questionText.lang],
                set: {
                  stem: q.text.id.stem,
                  explanation: q.text.id.explanation,
                  examTip: q.text.id.examTip,
                },
              }),
            (async () => {
              await db
                .delete(schema.reference)
                .where(eq(schema.reference.questionId, questionId));
              if (q.references.length > 0) {
                await db.insert(schema.reference).values(
                  q.references.map((r) => ({
                    questionId,
                    title: r.title,
                    url: r.url,
                  }))
                );
              }
            })(),
            Promise.all(
              q.options.map(async (opt) => {
                const [upsertedOpt] = await db
                  .insert(schema.option)
                  .values({
                    questionId,
                    position: opt.position,
                    isCorrect: opt.correct,
                  })
                  .onConflictDoUpdate({
                    target: [schema.option.questionId, schema.option.position],
                    set: { isCorrect: opt.correct },
                  })
                  .returning({ id: schema.option.id });

                const optionId = upsertedOpt.id;
                await Promise.all([
                  db
                    .insert(schema.optionText)
                    .values({
                      optionId,
                      lang: "en",
                      label: opt.en.label,
                      why: opt.en.why,
                    })
                    .onConflictDoUpdate({
                      target: [schema.optionText.optionId, schema.optionText.lang],
                      set: { label: opt.en.label, why: opt.en.why },
                    }),
                  db
                    .insert(schema.optionText)
                    .values({
                      optionId,
                      lang: "id",
                      label: opt.id.label,
                      why: opt.id.why,
                    })
                    .onConflictDoUpdate({
                      target: [schema.optionText.optionId, schema.optionText.lang],
                      set: { label: opt.id.label, why: opt.id.why },
                    }),
                ]);
              })
            ),
          ]);
        })
      );
    }

    console.log(
      `✓ Seeding completed successfully! Upserted ${allQuestions.length} questions.`
    );
  } finally {
    await client.end();
  }
}

seed().catch((err) => {
  console.error("✗ Seeding failed:", err);
  process.exit(1);
});

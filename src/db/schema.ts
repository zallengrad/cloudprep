import { sql, type SQL } from "drizzle-orm";
import {
  boolean,
  check,
  customType,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

const tsvector = customType<{ data: string }>({
  dataType() {
    return "tsvector";
  },
});

export const domain = pgTable("domain", {
  id: integer("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  weightPct: integer("weight_pct").notNull(),
  examQuestionCount: integer("exam_question_count").notNull(),
});

export const tag = pgTable("tag", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
});

export const question = pgTable(
  "question",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: text("code").notNull().unique(),
    domainId: integer("domain_id")
      .notNull()
      .references(() => domain.id, { onDelete: "restrict" }),
    type: text("type").notNull(),
    correctCount: integer("correct_count").notNull().default(1),
    difficulty: integer("difficulty").notNull().default(2),
    status: text("status").notNull().default("published"),
    source: text("source").notNull().default("paket-a"),
    packageName: text("package_name").notNull().default("Paket A"),
    version: integer("version").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check("question_type_check", sql`${table.type} IN ('single', 'multiple')`),
    check("question_correct_count_check", sql`${table.correctCount} >= 1`),
    check("question_difficulty_check", sql`${table.difficulty} IN (1, 2, 3)`),
    check(
      "question_status_check",
      sql`${table.status} IN ('draft', 'published', 'outdated')`
    ),
    index("question_domain_status_idx").on(table.domainId, table.status),
    index("question_source_status_idx").on(table.source, table.status),
  ]
);

export const questionTag = pgTable(
  "question_tag",
  {
    questionId: uuid("question_id")
      .notNull()
      .references(() => question.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tag.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.questionId, table.tagId] })]
);

export const questionText = pgTable(
  "question_text",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    questionId: uuid("question_id")
      .notNull()
      .references(() => question.id, { onDelete: "cascade" }),
    lang: text("lang").notNull(),
    stem: text("stem").notNull(),
    explanation: text("explanation"),
    examTip: text("exam_tip"),
    searchVector: tsvector("search_vector").generatedAlwaysAs(
      (): SQL =>
        sql`setweight(to_tsvector('simple', coalesce(${questionText.stem}, '')), 'A') || setweight(to_tsvector('simple', coalesce(${questionText.explanation}, '')), 'B')`
    ),
  },
  (table) => [
    check("question_text_lang_check", sql`${table.lang} IN ('en', 'id')`),
    unique("question_text_question_lang_unique").on(
      table.questionId,
      table.lang
    ),
    index("question_text_search_vector_gin_idx").using(
      "gin",
      table.searchVector
    ),
  ]
);

export const option = pgTable(
  "option",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    questionId: uuid("question_id")
      .notNull()
      .references(() => question.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    isCorrect: boolean("is_correct").notNull().default(false),
  },
  (table) => [
    unique("option_question_position_unique").on(
      table.questionId,
      table.position
    ),
    index("option_question_idx").on(table.questionId),
  ]
);

export const optionText = pgTable(
  "option_text",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    optionId: uuid("option_id")
      .notNull()
      .references(() => option.id, { onDelete: "cascade" }),
    lang: text("lang").notNull(),
    label: text("label").notNull(),
    why: text("why"),
  },
  (table) => [
    check("option_text_lang_check", sql`${table.lang} IN ('en', 'id')`),
    unique("option_text_option_lang_unique").on(table.optionId, table.lang),
  ]
);

export const reference = pgTable(
  "reference",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    questionId: uuid("question_id")
      .notNull()
      .references(() => question.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    url: text("url").notNull(),
  },
  (table) => [index("reference_question_idx").on(table.questionId)]
);

export const appUser = pgTable("app_user", {
  id: uuid("id").primaryKey(),
  email: text("email").notNull().unique(),
  fullName: text("full_name"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const quizSession = pgTable(
  "quiz_session",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    mode: text("mode").notNull(),
    questionOrder: uuid("question_order").array().notNull(),
    optionOrders: jsonb("option_orders")
      .$type<Record<string, string[]>>()
      .notNull()
      .default({}),
    totalQuestions: integer("total_questions").notNull(),
    correctCount: integer("correct_count"),
    scorePct: numeric("score_pct", { precision: 5, scale: 2 }),
    durationLimitSec: integer("duration_limit_sec"),
    startedAt: timestamp("started_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    filters: jsonb("filters").$type<Record<string, unknown>>(),
  },
  (table) => [
    check(
      "quiz_session_mode_check",
      sql`${table.mode} IN ('practice', 'exam', 'review-wrong')`
    ),
    index("quiz_session_user_started_idx").on(table.userId, table.startedAt),
  ]
);

export const attempt = pgTable(
  "attempt",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => quizSession.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    questionId: uuid("question_id")
      .notNull()
      .references(() => question.id, { onDelete: "cascade" }),
    selectedOptionIds: uuid("selected_option_ids")
      .array()
      .notNull()
      .default(sql`'{}'::uuid[]`),
    isCorrect: boolean("is_correct"),
    timeSpentSec: integer("time_spent_sec").notNull().default(0),
    flagged: boolean("flagged").notNull().default(false),
    answeredAt: timestamp("answered_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    unique("attempt_session_question_unique").on(
      table.sessionId,
      table.questionId
    ),
    index("attempt_user_question_idx").on(table.userId, table.questionId),
  ]
);

export const userQuestionStat = pgTable(
  "user_question_stat",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    questionId: uuid("question_id")
      .notNull()
      .references(() => question.id, { onDelete: "cascade" }),
    timesSeen: integer("times_seen").notNull().default(0),
    timesCorrect: integer("times_correct").notNull().default(0),
    timesWrong: integer("times_wrong").notNull().default(0),
    streak: integer("streak").notNull().default(0),
    lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }),
    nextReviewAt: timestamp("next_review_at", { withTimezone: true }),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.questionId] }),
    index("user_question_stat_review_idx").on(
      table.userId,
      table.nextReviewAt
    ),
  ]
);

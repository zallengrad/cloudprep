"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Flag,
  Lightbulb,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { Navbar } from "@/components/navbar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import type {
  DomainBreakdownItem,
  QuizAttempt,
  QuizQuestion,
  SessionInfo,
} from "./types";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

export function SessionReview({
  session,
  questions,
  attempts,
  domainBreakdown,
}: {
  session: SessionInfo;
  questions: QuizQuestion[];
  attempts: QuizAttempt[];
  domainBreakdown?: DomainBreakdownItem[];
}) {
  const [filter, setFilter] = React.useState<"all" | "wrong" | "flagged">(
    "all"
  );

  const attemptMap = React.useMemo(
    () => new Map(attempts.map((a) => [a.questionId, a])),
    [attempts]
  );

  const computedBreakdown = React.useMemo<DomainBreakdownItem[]>(() => {
    if (domainBreakdown && domainBreakdown.length > 0) return domainBreakdown;
    const byDomain = new Map<
      number,
      { code: string; name: string; correct: number; total: number }
    >();
    for (const q of questions) {
      const cur = byDomain.get(q.domainId) ?? {
        code: q.domainCode,
        name: q.domainName,
        correct: 0,
        total: 0,
      };
      cur.total += 1;
      if (attemptMap.get(q.id)?.isCorrect) cur.correct += 1;
      byDomain.set(q.domainId, cur);
    }
    return Array.from(byDomain.entries())
      .sort(([a], [b]) => a - b)
      .map(([domainId, v]) => ({
        domainId,
        code: v.code,
        name: v.name,
        weightPct: 0,
        correct: v.correct,
        total: v.total,
        accuracyPct: v.total > 0 ? Math.round((v.correct / v.total) * 100) : 0,
      }));
  }, [domainBreakdown, questions, attemptMap]);

  const scorePct = session.scorePct ?? 0;
  const passed = scorePct >= 70;
  const wrongCount = questions.filter(
    (q) => !attemptMap.get(q.id)?.isCorrect
  ).length;
  const flaggedCount = questions.filter(
    (q) => attemptMap.get(q.id)?.flagged
  ).length;

  const filteredQuestions = questions.filter((q) => {
    const att = attemptMap.get(q.id);
    if (filter === "wrong") return !att?.isCorrect;
    if (filter === "flagged") return Boolean(att?.flagged);
    return true;
  });

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-slate-50 dark:bg-slate-950">
      <Navbar />

      <main className="mx-auto w-full max-w-4xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="ghost" size="sm" asChild>
            <Link href="/dashboard">
              <ArrowLeft className="h-4 w-4" />
              Kembali ke Dashboard
            </Link>
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/practice">
                <RotateCcw className="h-4 w-4" />
                Latihan Lagi
              </Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/exam">Simulasi Baru</Link>
            </Button>
          </div>
        </div>

        {/* Score Summary Card */}
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <Badge variant="amber" className="mb-2">
                  {session.mode === "exam"
                    ? "Hasil Simulasi Ujian CLF-C02"
                    : session.mode === "review-wrong"
                      ? "Hasil Review Soal Lemah"
                      : "Hasil Sesi Latihan"}
                </Badge>
                <CardTitle className="text-2xl">
                  Skor Akhir:{" "}
                  <span className="font-mono tabular-nums">{scorePct}%</span>
                </CardTitle>
                <CardDescription className="mt-1">
                  Benar {session.correctCount ?? 0} dari{" "}
                  {session.totalQuestions} soal • Passing score referensi: 70%
                </CardDescription>
              </div>

              <Badge
                variant={passed ? "success" : "destructive"}
                className="px-4 py-1.5 text-sm font-semibold"
              >
                {passed ? "LULUS (PASS)" : "BELUM LULUS (FAIL)"}
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <Progress
              value={scorePct}
              indicatorClassName={
                passed
                  ? "bg-emerald-600 dark:bg-emerald-500"
                  : "bg-rose-600 dark:bg-rose-500"
              }
            />

            <div className="grid gap-3 pt-2 sm:grid-cols-2">
              {computedBreakdown.map((d) => (
                <div
                  key={d.domainId}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      <span className="mr-1.5 font-mono text-amber-600 dark:text-amber-400">
                        {d.code}
                      </span>
                      {d.name}
                    </span>
                    <span className="font-mono font-semibold">
                      {d.correct}/{d.total} ({d.accuracyPct}%)
                    </span>
                  </div>
                  <Progress
                    value={d.accuracyPct}
                    className="mt-2 h-1.5"
                    indicatorClassName={
                      d.accuracyPct >= 70
                        ? "bg-emerald-600 dark:bg-emerald-500"
                        : "bg-rose-600 dark:bg-rose-500"
                    }
                  />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
            Pembahasan Lengkap
          </h2>

          <Tabs
            value={filter}
            onValueChange={(v) =>
              setFilter(v as "all" | "wrong" | "flagged")
            }
            className="w-full sm:w-auto"
          >
            <TabsList className="grid w-full grid-cols-3 sm:inline-flex sm:w-auto">
              <TabsTrigger value="all" className="px-2 text-xs sm:px-3 sm:text-sm">
                Semua ({questions.length})
              </TabsTrigger>
              <TabsTrigger value="wrong" className="px-2 text-xs sm:px-3 sm:text-sm">
                Salah ({wrongCount})
              </TabsTrigger>
              <TabsTrigger value="flagged" className="px-2 text-xs sm:px-3 sm:text-sm">
                Ditandai ({flaggedCount})
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* Question Breakdown List */}
        {filteredQuestions.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-slate-500">
              Tidak ada soal pada filter ini.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {filteredQuestions.map((q) => {
              const originalNumber =
                questions.findIndex((item) => item.id === q.id) + 1;
              const att = attemptMap.get(q.id);
              const selectedSet = new Set(att?.selectedOptionIds ?? []);
              const isCorrect = Boolean(att?.isCorrect);

              return (
                <Card key={q.id}>
                  <CardHeader className="pb-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-500">
                          #{originalNumber}
                        </span>
                        <Badge variant="secondary">{q.domainName}</Badge>
                        <span className="font-mono text-xs text-slate-500">
                          {q.code}
                        </span>
                        {q.type === "multiple" && (
                          <Badge variant="amber">
                            Select {q.correctCount === 2 ? "TWO" : q.correctCount}
                          </Badge>
                        )}
                        {att?.flagged && (
                          <Badge variant="amber" className="gap-1">
                            <Flag className="h-3 w-3" />
                            Ditandai
                          </Badge>
                        )}
                      </div>

                      <Badge variant={isCorrect ? "success" : "destructive"}>
                        {isCorrect ? (
                          <span className="flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Benar
                          </span>
                        ) : (
                          <span className="flex items-center gap-1">
                            <XCircle className="h-3.5 w-3.5" />
                            {selectedSet.size === 0 ? "Tidak Dijawab" : "Salah"}
                          </span>
                        )}
                      </Badge>
                    </div>

                    <p className="break-words pt-3 text-base font-medium leading-relaxed text-slate-900 dark:text-slate-50">
                      {q.stemEn}
                    </p>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    <div className="space-y-2.5">
                      {q.options.map((opt, idx) => {
                        const chosen = selectedSet.has(opt.id);
                        const correctOpt = Boolean(opt.isCorrect);

                        return (
                          <div
                            key={opt.id}
                            className={cn(
                              "rounded-lg border p-3.5 text-sm",
                              correctOpt
                                ? "border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30"
                                : chosen
                                  ? "border-rose-300 bg-rose-50/70 dark:border-rose-800 dark:bg-rose-950/30"
                                  : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
                            )}
                          >
                            <div className="flex items-start gap-3">
                              <span
                                className={cn(
                                  "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-xs font-semibold",
                                  correctOpt
                                    ? "bg-emerald-600 text-white"
                                    : chosen
                                      ? "bg-rose-600 text-white"
                                      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                                )}
                              >
                                {LETTERS[idx] ?? idx + 1}
                              </span>
                              <div className="min-w-0 flex-1 space-y-1.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="break-words font-medium text-slate-900 dark:text-slate-100">
                                    {opt.label}
                                  </span>
                                  {chosen && (
                                    <Badge
                                      variant={
                                        correctOpt ? "success" : "destructive"
                                      }
                                    >
                                      Pilihan Anda
                                    </Badge>
                                  )}
                                  {correctOpt && !chosen && (
                                    <Badge variant="success">
                                      Jawaban Benar
                                    </Badge>
                                  )}
                                </div>
                                {opt.whyId && (
                                  <p
                                    className={cn(
                                      "text-xs leading-relaxed",
                                      correctOpt
                                        ? "text-emerald-800 dark:text-emerald-300"
                                        : "text-rose-700 dark:text-rose-300"
                                    )}
                                  >
                                    {opt.whyId}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {q.explanationId && (
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                        <div className="mb-1.5 flex items-center gap-2">
                          <Badge variant="secondary">Pembahasan Umum • ID</Badge>
                        </div>
                        <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                          {q.explanationId}
                        </p>
                      </div>
                    )}

                    {q.examTipId && (
                      <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/60 dark:bg-amber-950/30">
                        <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                        <div className="text-sm leading-relaxed text-amber-950 dark:text-amber-200">
                          <span className="font-semibold">Exam Alert: </span>
                          {q.examTipId}
                        </div>
                      </div>
                    )}

                    {q.references && q.references.length > 0 && (
                      <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                        <span className="font-medium text-slate-500">
                          Referensi AWS:
                        </span>
                        {q.references.map((ref) => (
                          <a
                            key={ref.id}
                            href={ref.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex max-w-full items-center gap-1 break-all text-amber-600 hover:underline dark:text-amber-400"
                          >
                            <span className="truncate">{ref.title}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  GraduationCap,
  Loader2,
  RefreshCw,
  Target,
  TrendingUp,
} from "lucide-react";
import { Navbar } from "@/components/navbar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface DashboardData {
  user: { id: string; email: string; fullName: string };
  summary: {
    avgExamScore: number | null;
    examCount: number;
    totalAnswered: number;
    uniqueQuestions: number;
    overallAccuracy: number;
    passedReadiness: boolean;
    dueReviewCount: number;
  };
  domainPerformance: {
    domainId: number;
    code: string;
    name: string;
    weightPct: number;
    timesSeen: number;
    timesCorrect: number;
    accuracyPct: number;
  }[];
  weakestTags: {
    slug: string;
    name: string;
    timesSeen: number;
    timesWrong: number;
    wrongRatePct: number;
  }[];
  recentSessions: {
    id: string;
    mode: "practice" | "exam" | "review-wrong";
    totalQuestions: number;
    correctCount: number | null;
    scorePct: number | null;
    startedAt: string;
    finishedAt: string | null;
  }[];
}

export default function DashboardPage() {
  const router = useRouter();
  const [launchingMode, setLaunchingMode] = React.useState<string | null>(null);
  const [launchError, setLaunchError] = React.useState<string | null>(null);

  const { data, isLoading, error } = useQuery<DashboardData>({
    queryKey: ["dashboard"],
    queryFn: async () => {
      const res = await fetch("/api/dashboard");
      if (!res.ok) throw new Error("Gagal memuat dashboard.");
      return res.json();
    },
  });

  async function startQuickSession(payload: Record<string, unknown>, key: string) {
    setLaunchingMode(key);
    setLaunchError(null);
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setLaunchError(json.error ?? "Gagal memulai sesi.");
        return;
      }
      router.push(`/sessions/${json.session.id}`);
    } catch {
      setLaunchError("Terjadi kesalahan jaringan.");
    } finally {
      setLaunchingMode(null);
    }
  }

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-slate-50 dark:bg-slate-950">
      <Navbar userEmail={data?.user.email} />

      <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Halo, {data?.user.fullName ?? "Calon AWS Practitioner"}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Pantau kesiapan 4 domain CLF-C02, ulangi soal lemah, dan uji
              kemampuan lewat simulasi 65 soal.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" asChild>
              <Link href="/practice">
                <BookOpen className="h-4 w-4" />
                Mode Latihan
              </Link>
            </Button>
            <Button asChild>
              <Link href="/exam">
                <GraduationCap className="h-4 w-4" />
                Simulasi 65 Soal
              </Link>
            </Button>
          </div>
        </div>

        {launchError && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300">
            {launchError}
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center py-20 text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-amber-600" />
            Memuat analitik belajar...
          </div>
        ) : error || !data ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-rose-600">
              Gagal memuat data dashboard. Pastikan database sudah terhubung dan
              ter-migrasi.
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Top Summary Cards */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription className="flex items-center justify-between">
                    <span>Skor Simulasi Terakhir</span>
                    <Target className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  </CardDescription>
                  <CardTitle className="font-mono text-3xl tabular-nums">
                    {data.summary.avgExamScore !== null
                      ? `${data.summary.avgExamScore}%`
                      : "—"}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {data.summary.examCount > 0
                      ? `Rata-rata dari ${data.summary.examCount} simulasi terakhir`
                      : "Belum ada simulasi selesai"}
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription className="flex items-center justify-between">
                    <span>Total Soal Dikerjakan</span>
                    <TrendingUp className="h-4 w-4 text-slate-500" />
                  </CardDescription>
                  <CardTitle className="font-mono text-3xl tabular-nums">
                    {data.summary.totalAnswered}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {data.summary.uniqueQuestions} soal unik • Akurasi{" "}
                    <span className="font-mono font-medium">
                      {data.summary.overallAccuracy}%
                    </span>
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription className="flex items-center justify-between">
                    <span>Status Kesiapan</span>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  </CardDescription>
                  <div className="pt-1">
                    {data.summary.totalAnswered === 0 ? (
                      <Badge variant="secondary">Belum Ada Data</Badge>
                    ) : data.summary.passedReadiness ? (
                      <Badge variant="success">Siap Ujian (≥ 70%)</Badge>
                    ) : (
                      <Badge variant="amber">Perlu Latihan (&lt; 70%)</Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Passing score referensi AWS CLF-C02: 70% (700/1000)
                  </p>
                </CardContent>
              </Card>

              {/* Antrean Spaced Repetition */}
              <Card className="border-amber-200 bg-amber-50/40 dark:border-amber-900/60 dark:bg-amber-950/20">
                <CardHeader className="pb-2">
                  <CardDescription className="flex items-center justify-between text-amber-800 dark:text-amber-300">
                    <span>Antrean Review Hari Ini</span>
                    <RefreshCw className="h-4 w-4" />
                  </CardDescription>
                  <CardTitle className="font-mono text-3xl tabular-nums text-amber-700 dark:text-amber-400">
                    {data.summary.dueReviewCount}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <Button
                    size="sm"
                    className="w-full"
                    disabled={
                      data.summary.dueReviewCount === 0 ||
                      launchingMode === "review-wrong"
                    }
                    onClick={() =>
                      startQuickSession(
                        { mode: "review-wrong", count: 20 },
                        "review-wrong"
                      )
                    }
                  >
                    {launchingMode === "review-wrong" && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    {data.summary.dueReviewCount > 0
                      ? "Ulangi Soal Lemah"
                      : "Semua Review Tuntas"}
                  </Button>
                </CardContent>
              </Card>
            </div>

            {/* Charts & Weakest Tags */}
            <div className="grid gap-6 lg:grid-cols-3">
              <Card className="min-w-0 lg:col-span-2">
                <CardHeader>
                  <CardTitle>Akurasi per 4 Domain CLF-C02</CardTitle>
                  <CardDescription>
                    Garis putus-putus menandakan target passing score 70%.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={data.domainPerformance}
                        margin={{ top: 10, right: 16, left: -12, bottom: 8 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="currentColor"
                          className="text-slate-200 dark:text-slate-800"
                        />
                        <XAxis
                          dataKey="code"
                          tick={{ fontSize: 12 }}
                          className="text-slate-600 dark:text-slate-400"
                        />
                        <YAxis
                          domain={[0, 100]}
                          tickFormatter={(v) => `${v}%`}
                          tick={{ fontSize: 12 }}
                        />
                        <Tooltip
                          formatter={(value) => [`${value}%`, "Akurasi"]}
                          labelFormatter={(label) => {
                            const found = data.domainPerformance.find(
                              (d) => d.code === label
                            );
                            return found
                              ? `${found.code}: ${found.name} (${found.weightPct}%)`
                              : String(label);
                          }}
                        />
                        <ReferenceLine
                          y={70}
                          stroke="#D97706"
                          strokeDasharray="4 4"
                        />
                        <Bar dataKey="accuracyPct" radius={[6, 6, 0, 0]}>
                          {data.domainPerformance.map((entry) => (
                            <Cell
                              key={entry.code}
                              fill={
                                entry.timesSeen === 0
                                  ? "#94A3B8"
                                  : entry.accuracyPct >= 70
                                    ? "#059669"
                                    : "#E11D48"
                              }
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {data.domainPerformance.map((d) => (
                      <div
                        key={d.code}
                        className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/60"
                      >
                        <span className="truncate font-medium text-slate-700 dark:text-slate-300">
                          <span className="mr-1.5 font-mono text-amber-600 dark:text-amber-400">
                            {d.code}
                          </span>
                          {d.name} ({d.weightPct}%)
                        </span>
                        <span className="ml-2 shrink-0 font-mono font-semibold">
                          {d.timesSeen > 0 ? `${d.accuracyPct}%` : "—"}
                        </span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card className="min-w-0">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                    5 Topik Terlemah
                  </CardTitle>
                  <CardDescription>
                    Layanan AWS dengan rasio kesalahan tertinggi.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {data.weakestTags.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500 dark:border-slate-800">
                      Belum ada topik lemah tercatat. Mulai kerjakan latihan
                      untuk melihat analisis per layanan AWS.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {data.weakestTags.map((t) => (
                        <div
                          key={t.slug}
                          className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 dark:border-slate-800"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                              {t.name}
                            </p>
                            <p className="text-xs text-rose-600 dark:text-rose-400">
                              Salah {t.timesWrong}/{t.timesSeen} ({t.wrongRatePct}%)
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={launchingMode === `tag-${t.slug}`}
                            onClick={() =>
                              startQuickSession(
                                {
                                  mode: "practice",
                                  tagSlug: t.slug,
                                  count: 10,
                                },
                                `tag-${t.slug}`
                              )
                            }
                          >
                            {launchingMode === `tag-${t.slug}` ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              "Latih"
                            )}
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Recent Sessions */}
            <Card>
              <CardHeader>
                <CardTitle>Riwayat Sesi Terakhir</CardTitle>
                <CardDescription>
                  Klik sesi untuk melanjutkan pengerjaan atau meninjau
                  pembahasan.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {data.recentSessions.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-500">
                    Belum ada sesi latihan atau simulasi.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {data.recentSessions.map((s) => (
                      <div
                        key={s.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3"
                      >
                        <div className="flex items-center gap-3">
                          <Badge
                            variant={
                              s.mode === "exam"
                                ? "amber"
                                : s.mode === "review-wrong"
                                  ? "destructive"
                                  : "secondary"
                            }
                          >
                            {s.mode === "exam"
                              ? "Simulasi Ujian"
                              : s.mode === "review-wrong"
                                ? "Review Lemah"
                                : "Latihan"}
                          </Badge>
                          <div>
                            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                              {s.totalQuestions} Soal
                              {s.scorePct !== null && (
                                <span className="ml-2 font-mono text-xs">
                                  • Skor {s.scorePct}%
                                </span>
                              )}
                            </p>
                            <p className="flex items-center gap-1 text-xs text-slate-500">
                              <Clock className="h-3 w-3" />
                              {new Date(s.startedAt).toLocaleString("id-ID")}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {s.finishedAt ? (
                            <Badge
                              variant={
                                (s.scorePct ?? 0) >= 70
                                  ? "success"
                                  : "destructive"
                              }
                            >
                              {(s.scorePct ?? 0) >= 70
                                ? "Lulus"
                                : "Belum Lulus"}
                            </Badge>
                          ) : (
                            <Badge variant="outline">Sedang Berlangsung</Badge>
                          )}

                          <Button variant="ghost" size="sm" asChild>
                            <Link href={`/sessions/${s.id}`}>
                              {s.finishedAt ? "Review" : "Lanjutkan"}
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </main>
    </div>
  );
}

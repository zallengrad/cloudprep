"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Loader2, Play, SlidersHorizontal } from "lucide-react";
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
import { cn } from "@/lib/utils";

interface MetadataResponse {
  domains: {
    id: number;
    code: string;
    name: string;
    weightPct: number;
    availableQuestions: number;
  }[];
  tags: { id: string; slug: string; name: string; count: number }[];
  packages: { source: string; name: string; count: number }[];
}

const COUNTS = [10, 20, 30] as const;
const DIFFICULTIES = [
  { value: undefined, label: "Semua Tingkat" },
  { value: 1 as const, label: "1 — Mudah" },
  { value: 2 as const, label: "2 — Sedang" },
  { value: 3 as const, label: "3 — Sulit" },
];

export default function PracticeSetupPage() {
  const router = useRouter();
  const [source, setSource] = React.useState<string | undefined>(undefined);
  const [domainId, setDomainId] = React.useState<number | undefined>(undefined);
  const [tagSlug, setTagSlug] = React.useState<string>("");
  const [difficulty, setDifficulty] = React.useState<1 | 2 | 3 | undefined>(
    undefined
  );
  const [count, setCount] = React.useState<number>(10);
  const [starting, setStarting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const { data: meta, isLoading } = useQuery<MetadataResponse>({
    queryKey: ["metadata"],
    queryFn: async () => {
      const res = await fetch("/api/metadata");
      if (!res.ok) throw new Error("Gagal memuat metadata.");
      return res.json();
    },
  });

  async function handleStartPractice() {
    setStarting(true);
    setError(null);
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "practice",
          source,
          domainId,
          tagSlug: tagSlug || undefined,
          difficulty,
          count,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Gagal memulai sesi latihan.");
        return;
      }
      router.push(`/sessions/${json.session.id}`);
    } catch {
      setError("Terjadi kesalahan jaringan.");
    } finally {
      setStarting(false);
    }
  }

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-slate-50 dark:bg-slate-950">
      <Navbar />

      <main className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <div>
          <Badge variant="amber" className="mb-2 gap-1">
            <BookOpen className="h-3 w-3" />
            Mode Latihan Interaktif
          </Badge>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Atur Sesi Latihan CLF-C02
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Setiap soal langsung menampilkan pembahasan bahasa Indonesia, alasan
            per opsi (why), Exam Alert, dan tautan dokumentasi resmi AWS.
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <SlidersHorizontal className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              Filter Sesi Latihan
            </CardTitle>
            <CardDescription>
              Pilih fokus domain, layanan AWS, tingkat kesulitan, dan jumlah
              soal.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6">
            {/* Paket Soal Filter */}
            <div className="space-y-2.5">
              <label className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Paket Soal
              </label>
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setSource(undefined)}
                  className={cn(
                    "block w-full rounded-xl border p-3.5 text-left text-sm transition-all cursor-pointer",
                    source === undefined
                      ? "border-amber-500 bg-amber-50/70 ring-2 ring-amber-500/30 font-medium text-slate-900 dark:bg-amber-950/30 dark:text-slate-50"
                      : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/50"
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">Semua Paket</span>
                    <Badge variant="amber" className="font-mono">
                      {(meta?.packages ?? []).reduce((a, b) => a + b.count, 0)}{" "}
                      soal
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Acak dari seluruh paket soal yang tersedia
                  </p>
                </button>

                {(meta?.packages ?? []).length > 0 && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {(meta?.packages ?? []).map((pkg) => (
                      <button
                        key={pkg.source}
                        type="button"
                        onClick={() => setSource(pkg.source)}
                        className={cn(
                          "flex w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-3 text-left text-sm transition-all cursor-pointer",
                          source === pkg.source
                            ? "border-amber-500 bg-amber-50/70 ring-2 ring-amber-500/30 font-medium text-slate-900 dark:bg-amber-950/30 dark:text-slate-50"
                            : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/50"
                        )}
                      >
                        <span className="truncate font-semibold">{pkg.name}</span>
                        <Badge
                          variant="secondary"
                          className="shrink-0 font-mono"
                        >
                          {pkg.count} soal
                        </Badge>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Domain Filter */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Domain CLF-C02
              </label>
              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setDomainId(undefined)}
                  className={cn(
                    "rounded-lg border p-3 text-left text-sm transition-colors cursor-pointer",
                    domainId === undefined
                      ? "border-amber-500 bg-amber-50/60 font-medium text-slate-900 dark:bg-amber-950/30 dark:text-slate-50"
                      : "border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
                  )}
                >
                  Semua Domain (1–4)
                </button>
                {(meta?.domains ?? []).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDomainId(d.id)}
                    className={cn(
                      "rounded-lg border p-3 text-left text-sm transition-colors cursor-pointer",
                      domainId === d.id
                        ? "border-amber-500 bg-amber-50/60 font-medium text-slate-900 dark:bg-amber-950/30 dark:text-slate-50"
                        : "border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs text-amber-600 dark:text-amber-400">
                        {d.code} ({d.weightPct}%)
                      </span>
                      <span className="text-xs text-slate-500">
                        {d.availableQuestions} soal
                      </span>
                    </div>
                    <p className="mt-0.5 truncate">{d.name}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Service Tag Filter */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Layanan / Topik AWS (Opsional)
              </label>
              <select
                value={tagSlug}
                onChange={(e) => setTagSlug(e.target.value)}
                disabled={isLoading}
                className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-50"
              >
                <option value="">Semua Layanan / Topik</option>
                {(meta?.tags ?? []).map((t) => (
                  <option key={t.slug} value={t.slug}>
                    {t.name} ({t.count} soal)
                  </option>
                ))}
              </select>
            </div>

            {/* Difficulty Filter */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Tingkat Kesulitan
              </label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {DIFFICULTIES.map((d) => (
                  <button
                    key={d.label}
                    type="button"
                    onClick={() => setDifficulty(d.value)}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer",
                      difficulty === d.value
                        ? "border-amber-500 bg-amber-50/70 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                        : "border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800/50"
                    )}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Question Count */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Jumlah Soal
              </label>
              <div className="flex gap-2">
                {COUNTS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCount(c)}
                    className={cn(
                      "flex-1 rounded-lg border py-2.5 font-mono text-sm font-semibold transition-colors cursor-pointer",
                      count === c
                        ? "border-amber-500 bg-amber-50/70 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                        : "border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800/50"
                    )}
                  >
                    {c} Soal
                  </button>
                ))}
              </div>
            </div>

            <Button
              size="lg"
              className="w-full"
              disabled={starting}
              onClick={handleStartPractice}
            >
              {starting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              Mulai Sesi Latihan
            </Button>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

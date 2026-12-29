"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  Clock,
  Flag,
  GraduationCap,
  Layers,
  Loader2,
  Play,
  ShieldCheck,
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
import { cn } from "@/lib/utils";

interface MetadataResponse {
  packages: { source: string; name: string; count: number }[];
}

const EXAM_WEIGHTS = [
  { code: "D1", name: "Cloud Concepts", weight: "24%", count: 16 },
  { code: "D2", name: "Security and Compliance", weight: "30%", count: 19 },
  {
    code: "D3",
    name: "Cloud Technology and Services",
    weight: "34%",
    count: 22,
  },
  { code: "D4", name: "Billing, Pricing, and Support", weight: "12%", count: 8 },
];

export default function ExamBriefingPage() {
  const router = useRouter();
  const [source, setSource] = React.useState<string | undefined>(undefined);
  const [starting, setStarting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const { data: meta } = useQuery<MetadataResponse>({
    queryKey: ["metadata"],
    queryFn: async () => {
      const res = await fetch("/api/metadata");
      if (!res.ok) throw new Error("Gagal memuat daftar paket soal.");
      return res.json();
    },
  });

  async function handleStartExam() {
    setStarting(true);
    setError(null);
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "exam",
          source,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Gagal membuat simulasi ujian.");
        return;
      }
      router.push(`/sessions/${json.session.id}`);
    } catch {
      setError("Terjadi kesalahan jaringan.");
    } finally {
      setStarting(false);
    }
  }

  const packages = meta?.packages ?? [];
  const totalAll = packages.reduce((sum, p) => sum + p.count, 0);

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-slate-50 dark:bg-slate-950">
      <Navbar />

      <main className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <div>
          <Badge variant="amber" className="mb-2 gap-1">
            <GraduationCap className="h-3 w-3" />
            Simulasi Ujian Resmi
          </Badge>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Simulasi AWS Certified Cloud Practitioner (CLF-C02)
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Pilih paket soal simulasi tertentu (Paket A, Paket B, dst.) atau
            acak dari seluruh bank soal sesuai bobot resmi.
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
              <Layers className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              Pilih Paket Soal Simulasi
            </CardTitle>
            <CardDescription>
              Setiap paket soal yang di-upload ke bank soal otomatis muncul di
              sini.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => setSource(undefined)}
                className={cn(
                  "block w-full rounded-xl border p-4 text-left transition-all cursor-pointer",
                  source === undefined
                    ? "border-amber-500 bg-amber-50/70 ring-2 ring-amber-500/30 dark:bg-amber-950/30"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/50"
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                    Acak Semua Paket (Bobot Resmi 16 / 19 / 22 / 8)
                  </span>
                  <Badge variant="amber" className="shrink-0">
                    65 dari {totalAll || "—"} soal
                  </Badge>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Mengambil 65 soal acak lintas semua paket mengikuti bobot
                  domain resmi CLF-C02.
                </p>
              </button>

              {packages.length > 0 && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {packages.map((pkg) => (
                    <button
                      key={pkg.source}
                      type="button"
                      onClick={() => setSource(pkg.source)}
                      className={cn(
                        "flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left transition-all cursor-pointer",
                        source === pkg.source
                          ? "border-amber-500 bg-amber-50/70 ring-2 ring-amber-500/30 dark:bg-amber-950/30"
                          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/50"
                      )}
                    >
                      <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-50">
                        {pkg.name}
                      </span>
                      <Badge variant="secondary" className="shrink-0 font-mono">
                        {pkg.count} soal
                      </Badge>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  Durasi Timer
                </div>
                <p className="mt-1 font-mono text-xl font-bold">90 Menit</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  Target Lulus
                </div>
                <p className="mt-1 font-mono text-xl font-bold">≥ 70%</p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Flag className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  Navigasi
                </div>
                <p className="mt-1 font-mono text-xl font-bold">Grid 1–65</p>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Acuan Bobot Domain Resmi CLF-C02
              </h3>
              <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {EXAM_WEIGHTS.map((d) => (
                  <div
                    key={d.code}
                    className="flex items-center justify-between px-4 py-2.5 text-sm"
                  >
                    <span>
                      <span className="mr-2 font-mono font-semibold text-amber-600 dark:text-amber-400">
                        {d.code}
                      </span>
                      {d.name}
                    </span>
                    <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
                      {d.count} soal ({d.weight})
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50/70 p-4 text-xs leading-relaxed text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <ul className="list-disc space-y-1 pl-4">
                <li>
                  Timer berjalan di server sejak tombol mulai ditekan. Jika
                  browser di-refresh, jawaban dan sisa waktu tetap aman.
                </li>
                <li>
                  Soal <strong>Select TWO</strong> tidak memiliki nilai parsial
                  — kedua pilihan harus tepat.
                </li>
                <li>
                  Pembahasan lengkap dan skor per domain baru ditampilkan
                  setelah Anda mengklik <strong>Selesaikan Ujian</strong> atau
                  waktu habis.
                </li>
              </ul>
            </div>

            <Button
              size="lg"
              className="w-full"
              disabled={starting}
              onClick={handleStartExam}
            >
              {starting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              Mulai Simulasi Ujian (90 Menit)
            </Button>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

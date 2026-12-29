import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  Cloud,
  Languages,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ThemeToggle } from "@/components/theme-toggle";

const FEATURES = [
  {
    icon: Languages,
    title: "Soal Inggris, Pembahasan Indonesia",
    description:
      "Latih ketajaman membaca soal berbahasa Inggris standar ujian resmi, lalu pahami konsep mendalam, alasan setiap opsi benar/salah (why), dan Exam Alert dalam bahasa Indonesia.",
  },
  {
    icon: Clock,
    title: "Simulasi 65 Soal Berbobot Resmi",
    description:
      "Distribusi ketat sesuai blueprint CLF-C02 (24% / 30% / 34% / 12%), timer 90 menit tervalidasi server, Navigator 1–65, Flag, dan skoring tanpa nilai parsial untuk soal Select TWO.",
  },
  {
    icon: RefreshCw,
    title: "Ulangi Soal Lemah (Spaced Repetition)",
    description:
      "Soal yang pernah salah otomatis masuk antrean pengulangan terjadwal (+1 hari, lalu +3 → +7 → +14 → +30 hari) agar konsep menempel hingga hari ujian.",
  },
  {
    icon: ShieldCheck,
    title: "Keamanan Kunci Jawaban Server-Side",
    description:
      "Selama simulasi berlangsung, kunci jawaban dan pembahasan tidak pernah dikirim ke browser hingga Anda menekan Selesaikan Ujian.",
  },
];

const DOMAINS = [
  { code: "D1", name: "Cloud Concepts", weight: "24%", count: "16 soal" },
  {
    code: "D2",
    name: "Security and Compliance",
    weight: "30%",
    count: "19 soal",
  },
  {
    code: "D3",
    name: "Cloud Technology and Services",
    weight: "34%",
    count: "22 soal",
  },
  {
    code: "D4",
    name: "Billing, Pricing, and Support",
    weight: "12%",
    count: "8 soal",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen w-full overflow-x-clip bg-slate-50 dark:bg-slate-950">
      <header className="sticky top-0 z-30 h-16 w-full border-b border-slate-200 bg-white/85 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/85">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 font-semibold tracking-tight text-slate-900 dark:text-slate-50"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-600 text-white dark:bg-amber-500 dark:text-slate-950">
              <Cloud className="h-4 w-4" />
            </span>
            <span className="text-sm sm:text-base">
              CloudPrep{" "}
              <span className="font-mono text-xs text-amber-600 dark:text-amber-400">
                CLF-C02
              </span>
            </span>
          </Link>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <ThemeToggle />
            <Button variant="ghost" size="sm" asChild className="px-2.5 sm:px-3">
              <Link href="/login">Masuk</Link>
            </Button>
            <Button size="sm" asChild className="px-3 sm:px-4">
              <Link href="/register">Mulai</Link>
            </Button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-16 sm:px-6 md:pt-24">
          <div className="mx-auto max-w-3xl text-center">
            <Badge variant="amber" className="mb-4 gap-1.5 px-3 py-1">
              <Sparkles className="h-3.5 w-3.5" />
              Target Ujian: AWS Certified Cloud Practitioner (CLF-C02)
            </Badge>

            <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl dark:text-slate-50">
              Lulus AWS CLF-C02 Lebih Cepat dengan{" "}
              <span className="text-amber-600 dark:text-amber-400">
                Latihan & Pembahasan Dua Level
              </span>
            </h1>

            <p className="mt-6 text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-400">
              Hadapi soal berbahasa Inggris persis seperti ujian asli, lalu
              kuasai alasannya dengan pembahasan umum, penjelasan per opsi, dan{" "}
              <span className="font-medium text-slate-900 dark:text-slate-200">
                Exam Alert
              </span>{" "}
              berbahasa Indonesia.
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button size="lg" asChild className="w-full sm:w-auto">
                <Link href="/register">
                  Mulai Latihan Sekarang
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button
                size="lg"
                variant="outline"
                asChild
                className="w-full sm:w-auto"
              >
                <Link href="/login">Sudah Punya Akun? Masuk</Link>
              </Button>
            </div>
          </div>

          {/* Blueprint Preview */}
          <div className="mx-auto mt-14 max-w-4xl">
            <Card>
              <CardHeader className="pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <BookOpenCheck className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                    Komposisi Resmi Simulasi 65 Soal (90 Menit)
                  </CardTitle>
                  <Badge variant="success">Passing Score: 70%</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {DOMAINS.map((d) => (
                    <div
                      key={d.code}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-semibold text-amber-600 dark:text-amber-400">
                          {d.code}
                        </span>
                        <span className="font-mono text-sm font-bold text-slate-900 dark:text-slate-50">
                          {d.weight}
                        </span>
                      </div>
                      <p className="mt-2 text-sm font-medium text-slate-800 dark:text-slate-200">
                        {d.name}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {d.count} per simulasi
                      </p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Features */}
        <section className="border-t border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-slate-900/40">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50">
                Dirancang untuk Belajar Fokus Tanpa Distraksi
              </h2>
              <p className="mt-3 text-sm text-slate-600 sm:text-base dark:text-slate-400">
                Clean Study Workspace yang nyaman dibaca hingga 65 soal beruntun
                di desktop maupun ponsel.
              </p>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-2">
              {FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <Card key={feat.title}>
                    <CardHeader>
                      <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400">
                        <Icon className="h-5 w-5" />
                      </div>
                      <CardTitle className="text-base">{feat.title}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                        {feat.description}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            <div className="mt-12 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm text-slate-600 dark:text-slate-400">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Filter per Layanan AWS (S3, IAM, EC2, VPC)
              </span>
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Pencarian Cepat Full-Text (⌘K)
              </span>
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Tahan Refresh Browser
              </span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

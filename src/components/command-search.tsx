"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { BookOpen, Loader2, Play, Search, Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";

interface SearchResult {
  id: string;
  code: string;
  domainId: number;
  domainCode: string;
  domainName: string;
  type: string;
  difficulty: number;
  stemEn: string;
  explanationId: string | null;
  examTipId: string | null;
  tags: { slug: string; name: string }[];
}

export function CommandSearch({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<SearchResult[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [launchingId, setLaunchingId] = React.useState<string | null>(null);

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [open, onOpenChange]);

  React.useEffect(() => {
    const trimmed = query.trim();
    if (!open || trimmed.length < 2) {
      setResults([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/questions/search?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = await res.json();
          setResults(data.results ?? []);
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          console.error(err);
        }
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, open]);

  async function startSinglePractice(questionId: string) {
    setLaunchingId(questionId);
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "practice",
          questionIds: [questionId],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        onOpenChange(false);
        router.push(`/sessions/${data.session.id}`);
      }
    } finally {
      setLaunchingId(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl overflow-hidden p-0">
        <DialogTitle className="sr-only">Pencarian Bank Soal</DialogTitle>
        <Command shouldFilter={false} className="w-full">
          <div className="flex items-center border-b border-slate-200 px-4 dark:border-slate-800">
            <Search className="mr-2 h-4 w-4 shrink-0 text-slate-400" />
            <Command.Input
              value={query}
              onValueChange={setQuery}
              placeholder='Cari soal atau konsep AWS (misal: "root user MFA", "S3 Glacier", "Shared Responsibility")...'
              className="flex h-12 w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-50"
            />
            {loading && (
              <Loader2 className="h-4 w-4 animate-spin text-amber-500" />
            )}
          </div>

          <Command.List className="max-h-[420px] overflow-y-auto p-2">
            {query.trim().length < 2 ? (
              <div className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                <BookOpen className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                <p className="font-medium text-slate-700 dark:text-slate-300">
                  Pencarian Full-Text Bank Soal CLF-C02
                </p>
                <p className="mt-1 text-xs">
                  Ketik minimal 2 karakter untuk mencari di teks soal (EN) dan
                  pembahasan (ID).
                </p>
              </div>
            ) : results.length === 0 && !loading ? (
              <div className="px-4 py-10 text-center text-sm text-slate-500">
                Tidak ada soal yang cocok dengan &ldquo;{query}&rdquo;.
              </div>
            ) : (
              <div className="space-y-1.5">
                {results.map((item) => (
                  <Command.Item
                    key={item.id}
                    value={item.id}
                    onSelect={() => startSinglePractice(item.id)}
                    className="group flex cursor-pointer flex-col gap-2 rounded-lg border border-transparent p-3 transition-colors hover:border-slate-200 hover:bg-slate-50 aria-selected:bg-slate-50 dark:hover:border-slate-800 dark:hover:bg-slate-800/60 dark:aria-selected:bg-slate-800/60"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-semibold text-amber-600 dark:text-amber-400">
                          {item.code}
                        </span>
                        <Badge variant="secondary">{item.domainName}</Badge>
                        {item.tags.slice(0, 2).map((t) => (
                          <Badge key={t.slug} variant="outline">
                            {t.name}
                          </Badge>
                        ))}
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 opacity-80 group-hover:opacity-100 dark:text-amber-400">
                        {launchingId === item.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Play className="h-3.5 w-3.5" />
                        )}
                        Latih Soal
                      </span>
                    </div>
                    <p className="line-clamp-2 text-sm text-slate-800 dark:text-slate-200">
                      {item.stemEn}
                    </p>
                    {item.examTipId && (
                      <p className="line-clamp-1 flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-300">
                        <Sparkles className="h-3 w-3 shrink-0" />
                        {item.examTipId}
                      </p>
                    )}
                  </Command.Item>
                ))}
              </div>
            )}
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

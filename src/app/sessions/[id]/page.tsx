"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QuizWorkspace } from "@/components/quiz/quiz-workspace";
import type { SessionPayload } from "@/components/quiz/types";

function SessionContent() {
  const params = useParams<{ id: string }>();
  const sessionId = params.id;

  const { data, isLoading, error } = useQuery<SessionPayload>({
    queryKey: ["session", sessionId],
    queryFn: async () => {
      const res = await fetch(`/api/sessions/${sessionId}`);
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error ?? "Gagal memuat sesi.");
      }
      return res.json();
    },
    staleTime: 0,
    refetchOnMount: "always",
  });

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-600 dark:bg-slate-950 dark:text-slate-400">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-amber-600" />
        Memuat sesi soal...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 p-6 text-center dark:bg-slate-950">
        <p className="text-sm text-rose-600 dark:text-rose-400">
          {(error as Error)?.message ?? "Sesi tidak ditemukan."}
        </p>
        <Button asChild variant="outline">
          <Link href="/dashboard">Kembali ke Dashboard</Link>
        </Button>
      </div>
    );
  }

  return <QuizWorkspace initialData={data} />;
}

export default function SessionPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-600 dark:bg-slate-950 dark:text-slate-400">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-amber-600" />
          Memuat sesi soal...
        </div>
      }
    >
      <SessionContent />
    </React.Suspense>
  );
}

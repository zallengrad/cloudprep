"use client";

import * as React from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Flag,
  Grid,
  Lightbulb,
  Loader2,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useQuizStore } from "@/stores/quiz-store";
import { cn, formatSecondsHMS } from "@/lib/utils";
import { SessionReview } from "./session-review";
import type {
  DomainBreakdownItem,
  QuizAttempt,
  QuizQuestion,
  SessionPayload,
} from "./types";

const LETTERS = ["A", "B", "C", "D", "E", "F"];

export function QuizWorkspace({
  initialData,
}: {
  initialData: SessionPayload;
}) {
  const [session, setSession] = React.useState(initialData.session);
  const [questions, setQuestions] = React.useState<QuizQuestion[]>(
    initialData.questions
  );
  const [attemptsMap, setAttemptsMap] = React.useState<
    Record<string, QuizAttempt>
  >(() => {
    const map: Record<string, QuizAttempt> = {};
    for (const a of initialData.attempts) {
      map[a.questionId] = a;
    }
    return map;
  });
  const [domainBreakdown, setDomainBreakdown] = React.useState<
    DomainBreakdownItem[] | undefined
  >(initialData.domainBreakdown);

  const sessionId = session.id;
  const isExam = session.mode === "exam";
  const isFinished = Boolean(session.finishedAt);

  // Zustand persist store agar tahan refresh browser
  const localProgress = useQuizStore((s) => s.sessions[sessionId]);
  const setStoredIndex = useQuizStore((s) => s.setCurrentIndex);
  const setStoredDraft = useQuizStore((s) => s.setDraftSelection);
  const setStoredFlag = useQuizStore((s) => s.setFlagged);
  const clearStoredSession = useQuizStore((s) => s.clearSession);

  const [currentIndex, setCurrentIndex] = React.useState(() => {
    const idx = localProgress?.currentIndex ?? 0;
    return Math.min(Math.max(idx, 0), Math.max(questions.length - 1, 0));
  });

  const [submitting, setSubmitting] = React.useState(false);
  const [finishing, setFinishing] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const questionStartTimeRef = React.useRef<number>(Date.now());

  // Server-synced countdown timer untuk mode exam
  const [remainingSec, setRemainingSec] = React.useState<number | null>(() => {
    if (!isExam || !session.durationLimitSec || isFinished) return null;
    const serverNowMs = session.serverNow
      ? new Date(session.serverNow).getTime()
      : Date.now();
    const startedMs = new Date(session.startedAt).getTime();
    const elapsed = Math.floor((serverNowMs - startedMs) / 1000);
    return Math.max(0, session.durationLimitSec - elapsed);
  });

  const handleFinishSession = React.useCallback(async () => {
    if (finishing || isFinished) return;
    setFinishing(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/sessions/${sessionId}/finish`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Gagal menyelesaikan sesi.");
        return;
      }
      setSession(json.session);
      setQuestions(json.questions);
      setDomainBreakdown(json.domainBreakdown);
      const nextMap: Record<string, QuizAttempt> = {};
      for (const a of json.attempts as QuizAttempt[]) {
        nextMap[a.questionId] = a;
      }
      setAttemptsMap(nextMap);
      clearStoredSession(sessionId);
    } catch {
      setErrorMsg("Terjadi kesalahan jaringan saat mengakhiri sesi.");
    } finally {
      setFinishing(false);
    }
  }, [finishing, isFinished, sessionId, clearStoredSession]);

  React.useEffect(() => {
    if (!isExam || remainingSec === null || isFinished) return;
    if (remainingSec <= 0) {
      handleFinishSession();
      return;
    }
    const id = setInterval(() => {
      setRemainingSec((prev) => {
        if (prev === null) return null;
        return Math.max(0, prev - 1);
      });
    }, 1000);
    return () => clearInterval(id);
  }, [isExam, remainingSec, isFinished, handleFinishSession]);

  React.useEffect(() => {
    questionStartTimeRef.current = Date.now();
    setStoredIndex(sessionId, currentIndex);
  }, [currentIndex, sessionId, setStoredIndex]);

  if (isFinished) {
    return (
      <SessionReview
        session={session}
        questions={questions}
        attempts={Object.values(attemptsMap)}
        domainBreakdown={domainBreakdown}
      />
    );
  }

  if (finishing) {
    return (
      <div
        role="alertdialog"
        aria-modal="true"
        aria-busy="true"
        aria-label="Menyelesaikan sesi"
        className="fixed inset-0 z-[9999] flex min-h-screen items-center justify-center bg-slate-50 px-4 select-none dark:bg-slate-950"
      >
        <div className="flex w-full max-w-sm flex-col items-center gap-4 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-lg dark:border-slate-800 dark:bg-slate-900">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
          <div className="space-y-1.5">
            <p className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Menyelesaikan Sesi...
            </p>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Sedang mengunci jawaban, menghitung skor per domain, dan
              menyiapkan pembahasan lengkap. Mohon tunggu sebentar.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const currentQuestion = questions[currentIndex];
  if (!currentQuestion) {
    return (
      <div className="p-8 text-center text-sm text-slate-500">
        Soal tidak ditemukan pada sesi ini.
      </div>
    );
  }

  const currentAttempt = attemptsMap[currentQuestion.id];
  const isGradedInPractice =
    !isExam &&
    currentAttempt !== undefined &&
    currentAttempt.isCorrect !== null &&
    currentAttempt.isCorrect !== undefined;

  const selectedIds: string[] =
    localProgress?.draftSelections[currentQuestion.id] ??
    currentAttempt?.selectedOptionIds ??
    [];

  const isFlagged =
    localProgress?.flaggedMap[currentQuestion.id] ??
    currentAttempt?.flagged ??
    false;

  const answeredCount = questions.filter((q) => {
    const sel =
      localProgress?.draftSelections[q.id] ??
      attemptsMap[q.id]?.selectedOptionIds ??
      [];
    return sel.length > 0;
  }).length;

  const flaggedCount = questions.filter(
    (q) =>
      localProgress?.flaggedMap[q.id] ?? attemptsMap[q.id]?.flagged ?? false
  ).length;

  const unansweredCount = questions.length - answeredCount;
  const progressPct =
    questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;

  async function saveAttemptToServer(
    qId: string,
    optionIds: string[],
    flaggedVal?: boolean,
    flagOnly?: boolean
  ) {
    const spent = Math.max(
      1,
      Math.floor((Date.now() - questionStartTimeRef.current) / 1000)
    );
    const res = await fetch(`/api/sessions/${sessionId}/attempt`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        questionId: qId,
        selectedOptionIds: optionIds,
        timeSpentSec: spent,
        flagged: flaggedVal,
        flagOnly,
      }),
    });
    return res;
  }

  async function handleSelectOption(optionId: string) {
    if (isGradedInPractice) return;
    setErrorMsg(null);

    let nextSelected: string[];
    if (currentQuestion.type === "single") {
      nextSelected = [optionId];
    } else {
      if (selectedIds.includes(optionId)) {
        nextSelected = selectedIds.filter((id) => id !== optionId);
      } else {
        if (selectedIds.length >= currentQuestion.correctCount) {
          // Ganti pilihan paling awal jika sudah mencapai batas correctCount
          nextSelected = [...selectedIds.slice(1), optionId];
        } else {
          nextSelected = [...selectedIds, optionId];
        }
      }
    }

    setStoredDraft(sessionId, currentQuestion.id, nextSelected);

    // Pada mode exam, langsung simpan ke server secara silent agar tahan refresh
    if (isExam) {
      setAttemptsMap((prev) => ({
        ...prev,
        [currentQuestion.id]: {
          questionId: currentQuestion.id,
          selectedOptionIds: nextSelected,
          timeSpentSec: prev[currentQuestion.id]?.timeSpentSec ?? 0,
          flagged: isFlagged,
          answeredAt: new Date().toISOString(),
        },
      }));
      try {
        const res = await saveAttemptToServer(
          currentQuestion.id,
          nextSelected,
          isFlagged
        );
        if (!res.ok) {
          const json = await res.json();
          if (json.code === "EXAM_TIME_EXPIRED") {
            handleFinishSession();
          }
        }
      } catch {
        // Tetap tersimpan di Zustand localStorage
      }
    }
  }

  async function handleToggleFlag() {
    const nextFlag = !isFlagged;
    setStoredFlag(sessionId, currentQuestion.id, nextFlag);
    setAttemptsMap((prev) => ({
      ...prev,
      [currentQuestion.id]: {
        questionId: currentQuestion.id,
        selectedOptionIds:
          prev[currentQuestion.id]?.selectedOptionIds ?? selectedIds,
        isCorrect: prev[currentQuestion.id]?.isCorrect ?? null,
        timeSpentSec: prev[currentQuestion.id]?.timeSpentSec ?? 0,
        flagged: nextFlag,
        answeredAt: new Date().toISOString(),
      },
    }));

    try {
      await saveAttemptToServer(
        currentQuestion.id,
        selectedIds,
        nextFlag,
        true
      );
    } catch {
      // Abaikan gangguan sementara
    }
  }

  async function handleCheckPracticeAnswer() {
    if (selectedIds.length === 0) {
      setErrorMsg("Pilih jawaban terlebih dahulu.");
      return;
    }
    if (
      currentQuestion.type === "multiple" &&
      selectedIds.length !== currentQuestion.correctCount
    ) {
      setErrorMsg(
        `Soal ini meminta tepat ${currentQuestion.correctCount} pilihan jawaban.`
      );
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await saveAttemptToServer(
        currentQuestion.id,
        selectedIds,
        isFlagged
      );
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error ?? "Gagal memeriksa jawaban.");
        return;
      }

      // Perbarui soal dengan pembahasan 2 level dari server
      if (json.question) {
        setQuestions((prev) =>
          prev.map((q) => (q.id === currentQuestion.id ? json.question : q))
        );
      }

      setAttemptsMap((prev) => ({
        ...prev,
        [currentQuestion.id]: {
          questionId: currentQuestion.id,
          selectedOptionIds: selectedIds,
          isCorrect: json.isCorrect,
          timeSpentSec: prev[currentQuestion.id]?.timeSpentSec ?? 0,
          flagged: isFlagged,
          answeredAt: new Date().toISOString(),
        },
      }));
    } catch {
      setErrorMsg("Terjadi kesalahan jaringan saat memeriksa jawaban.");
    } finally {
      setSubmitting(false);
    }
  }

  const modeLabel =
    session.mode === "exam"
      ? "Simulasi Ujian CLF-C02"
      : session.mode === "review-wrong"
        ? "Ulangi Soal Lemah"
        : "Mode Latihan";

  const isTimerCritical =
    remainingSec !== null && remainingSec < 10 * 60;

  const NavigatorGrid = (
    <div className="space-y-4">
      <div className="grid grid-cols-5 gap-2">
        {questions.map((q, idx) => {
          const att = attemptsMap[q.id];
          const sel =
            localProgress?.draftSelections[q.id] ?? att?.selectedOptionIds ?? [];
          const answered = sel.length > 0;
          const flagged =
            localProgress?.flaggedMap[q.id] ?? att?.flagged ?? false;
          const active = idx === currentIndex;
          const gradedCorrect = !isExam && att?.isCorrect === true;
          const gradedWrong = !isExam && att?.isCorrect === false;

          return (
            <button
              key={q.id}
              type="button"
              onClick={() => {
                setCurrentIndex(idx);
                setSheetOpen(false);
              }}
              className={cn(
                "relative flex h-10 items-center justify-center rounded-lg border font-mono text-xs font-semibold transition-all cursor-pointer",
                active
                  ? "border-2 border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                  : gradedCorrect
                    ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                    : gradedWrong
                      ? "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300"
                      : answered
                        ? "border-slate-300 bg-slate-200/80 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
              )}
            >
              {idx + 1}
              {flagged && (
                <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-amber-500" />
              )}
            </button>
          );
        })}
      </div>

      <div className="space-y-1.5 border-t border-slate-200 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900" />
          Belum dijawab ({unansweredCount})
        </div>
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded bg-slate-300 dark:bg-slate-700" />
          Terjawab ({answeredCount})
        </div>
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-amber-500" />
          Ditandai / Flagged ({flaggedCount})
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-slate-50 dark:bg-slate-950">
      {/* Top Sticky Bar */}
      <header className="sticky top-0 z-40 w-full border-b border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center justify-between gap-2 px-3 py-2 sm:flex-nowrap sm:gap-3 sm:px-6">
          <div className="min-w-0 flex-1 sm:flex-initial">
            <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-amber-600 sm:text-xs dark:text-amber-400">
              {modeLabel}
            </p>
            <p className="font-mono text-xs font-semibold text-slate-900 sm:text-sm dark:text-slate-50">
              Soal {currentIndex + 1} / {questions.length}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {remainingSec !== null && (
              <div
                className={cn(
                  "flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-xs font-semibold tabular-nums sm:gap-1.5 sm:px-3 sm:py-1.5 sm:text-sm",
                  isTimerCritical
                    ? "border-rose-300 bg-rose-50 text-rose-600 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-400"
                    : "border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200"
                )}
              >
                <Clock className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                {formatSecondsHMS(remainingSec)}
              </div>
            )}

            <Button
              variant={isFlagged ? "default" : "outline"}
              size="sm"
              onClick={handleToggleFlag}
              className="gap-1.5 px-2 sm:px-3"
              aria-label={isFlagged ? "Hapus tanda soal" : "Tandai soal"}
            >
              <Flag className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {isFlagged ? "Ditandai" : "Tandai"}
              </span>
            </Button>

            {/* Mobile Navigator Sheet */}
            <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="px-2 lg:hidden"
                  aria-label="Buka Navigator Soal"
                >
                  <Grid className="h-4 w-4" />
                </Button>
              </SheetTrigger>
              <SheetContent side="bottom">
                <SheetHeader>
                  <SheetTitle>Navigator Soal (1–{questions.length})</SheetTitle>
                </SheetHeader>
                {NavigatorGrid}
              </SheetContent>
            </Sheet>

            {/* Finish Confirmation Dialog */}
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  size="sm"
                  variant={isExam ? "default" : "secondary"}
                  disabled={finishing}
                  className="px-2.5 sm:px-3"
                >
                  <span className="sm:hidden">Selesai</span>
                  <span className="hidden sm:inline">Selesaikan Sesi</span>
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Selesaikan Sesi Sekarang?</AlertDialogTitle>
                  <AlertDialogDescription>
                    {unansweredCount > 0 ? (
                      <>
                        Masih ada <strong>{unansweredCount} soal</strong> yang
                        belum dijawab
                        {flaggedCount > 0
                          ? ` dan ${flaggedCount} soal yang masih ditandai.`
                          : "."}{" "}
                        Setelah diselesaikan, sesi akan dikunci dan skor akhir
                        dihitung.
                      </>
                    ) : (
                      <>
                        Seluruh {questions.length} soal sudah terjawab
                        {flaggedCount > 0
                          ? ` (${flaggedCount} soal ditandai)`
                          : ""}
                        . Klik konfirmasi untuk melihat skor akhir dan
                        pembahasan lengkap.
                      </>
                    )}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Lanjut Kerjakan</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={handleFinishSession}
                    disabled={finishing}
                  >
                    {finishing && <Loader2 className="h-4 w-4 animate-spin" />}
                    Ya, Selesaikan
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>

        {/* Thin Progress Bar at bottom edge of header */}
        <Progress value={progressPct} className="h-1 rounded-none" />
      </header>

      {/* Main Content + Desktop Sidebar */}
      <div className="mx-auto flex w-full max-w-7xl gap-8 px-4 py-6 sm:px-6 sm:py-8">
        {/* Reading Area (max-w-3xl mx-auto) */}
        <main className="mx-auto w-full min-w-0 max-w-3xl flex-1 space-y-6">
          {/* Metadata Row */}
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">
              {currentQuestion.domainCode}: {currentQuestion.domainName}
            </Badge>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
              {currentQuestion.code}
            </span>
            {currentQuestion.type === "multiple" && (
              <Badge variant="amber" className="font-semibold">
                Select{" "}
                {currentQuestion.correctCount === 2
                  ? "TWO"
                  : currentQuestion.correctCount}
              </Badge>
            )}
            {currentQuestion.tags.slice(0, 3).map((t) => (
              <Badge key={t.slug} variant="outline">
                {t.name}
              </Badge>
            ))}
          </div>

          {/* Question Stem Card */}
          <Card>
            <CardContent className="p-5 sm:p-6 md:p-8">
              <p className="break-words text-base font-medium leading-relaxed text-slate-900 md:text-lg dark:text-slate-50">
                {currentQuestion.stemEn}
              </p>
            </CardContent>
          </Card>

          {errorMsg && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          {/* Option Cards */}
          <div className="space-y-3">
            {currentQuestion.options.map((opt, idx) => {
              const isSelected = selectedIds.includes(opt.id);
              const showGraded = isGradedInPractice;
              const isCorrectOpt = Boolean(opt.isCorrect);

              return (
                <div key={opt.id} className="space-y-1.5">
                  <button
                    type="button"
                    disabled={showGraded}
                    onClick={() => handleSelectOption(opt.id)}
                    className={cn(
                      "flex w-full items-start gap-3.5 rounded-xl border p-4 text-left transition-all cursor-pointer disabled:cursor-default",
                      showGraded
                        ? isCorrectOpt
                          ? "border-emerald-400 bg-emerald-50/70 dark:border-emerald-700 dark:bg-emerald-950/40"
                          : isSelected
                            ? "border-rose-400 bg-rose-50/70 dark:border-rose-700 dark:bg-rose-950/40"
                            : "border-slate-200 bg-white opacity-80 dark:border-slate-800 dark:bg-slate-900"
                        : isSelected
                          ? "border-2 border-amber-500 bg-amber-50/50 dark:bg-amber-950/30"
                          : "border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/60"
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-semibold",
                        showGraded
                          ? isCorrectOpt
                            ? "bg-emerald-600 text-white"
                            : isSelected
                              ? "bg-rose-600 text-white"
                              : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                          : isSelected
                            ? "bg-amber-600 text-white dark:bg-amber-500 dark:text-slate-950"
                            : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      )}
                    >
                      {LETTERS[idx] ?? idx + 1}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm leading-normal text-slate-900 md:text-base dark:text-slate-100">
                        {opt.label}
                      </p>

                      {/* Per-option `why` breakdown directly beneath option */}
                      {showGraded && opt.whyId && (
                        <p
                          className={cn(
                            "mt-2 break-words border-t pt-2 text-xs leading-relaxed",
                            isCorrectOpt
                              ? "border-emerald-200 text-emerald-800 dark:border-emerald-800/70 dark:text-emerald-300"
                              : "border-slate-200 text-rose-700 dark:border-slate-800 dark:text-rose-300"
                          )}
                        >
                          {opt.whyId}
                        </p>
                      )}
                    </div>

                    {showGraded && isCorrectOpt && (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    )}
                    {showGraded && isSelected && !isCorrectOpt && (
                      <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Practice Check Answer CTA */}
          {!isExam && !isGradedInPractice && (
            <div className="flex justify-end">
              <Button
                size="lg"
                onClick={handleCheckPracticeAnswer}
                disabled={submitting || selectedIds.length === 0}
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Periksa Jawaban
              </Button>
            </div>
          )}

          {/* Practice Bilingual Explanation Panel */}
          {isGradedInPractice && (
            <div className="space-y-4">
              <div
                className={cn(
                  "flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold",
                  currentAttempt?.isCorrect
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                    : "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300"
                )}
              >
                {currentAttempt?.isCorrect ? (
                  <>
                    <CheckCircle2 className="h-5 w-5" />
                    Jawaban Tepat! Interval review soal ini otomatis diperpanjang.
                  </>
                ) : (
                  <>
                    <XCircle className="h-5 w-5" />
                    Belum Tepat. Soal ini dijadwalkan ulang ke antrean review besok (+1 hari).
                  </>
                )}
              </div>

              {currentQuestion.explanationId && (
                <Card className="bg-slate-50/70 dark:bg-slate-900/70">
                  <CardContent className="space-y-2 p-5">
                    <Badge variant="secondary">Pembahasan Umum • ID</Badge>
                    <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {currentQuestion.explanationId}
                    </p>
                  </CardContent>
                </Card>
              )}

              {currentQuestion.examTipId && (
                <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/60 dark:bg-amber-950/30">
                  <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
                  <div className="text-sm leading-relaxed text-amber-950 dark:text-amber-200">
                    <p className="font-semibold">Exam Alert</p>
                    <p className="mt-0.5">{currentQuestion.examTipId}</p>
                  </div>
                </div>
              )}

              {currentQuestion.references &&
                currentQuestion.references.length > 0 && (
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="font-medium text-slate-500">
                      Dokumentasi Resmi AWS:
                    </span>
                    {currentQuestion.references.map((ref) => (
                      <a
                        key={ref.id}
                        href={ref.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-amber-600 hover:underline dark:text-amber-400"
                      >
                        {ref.title}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ))}
                  </div>
                )}
            </div>
          )}

          {/* Bottom Prev / Next Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-6 dark:border-slate-800">
            <Button
              variant="outline"
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            >
              <ChevronLeft className="h-4 w-4" />
              Sebelumnya
            </Button>

            {currentIndex < questions.length - 1 ? (
              <Button
                variant={isExam || isGradedInPractice ? "default" : "outline"}
                onClick={() =>
                  setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))
                }
              >
                Selanjutnya
                <ChevronRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button onClick={handleFinishSession} disabled={finishing}>
                {finishing && <Loader2 className="h-4 w-4 animate-spin" />}
                Selesaikan & Lihat Hasil
              </Button>
            )}
          </div>
        </main>

        {/* Desktop Navigator Sidebar (w-72) */}
        <aside className="hidden w-72 shrink-0 lg:block">
          <div className="sticky top-24 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Navigator Soal
              </h2>
              <span className="font-mono text-xs text-slate-500">
                {answeredCount}/{questions.length}
              </span>
            </div>
            {NavigatorGrid}
          </div>
        </aside>
      </div>
    </div>
  );
}

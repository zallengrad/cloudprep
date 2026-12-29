export interface QuizOption {
  id: string;
  label: string;
  isCorrect?: boolean;
  whyId?: string | null;
  whyEn?: string | null;
}

export interface QuizReference {
  id: string;
  title: string;
  url: string;
}

export interface QuizQuestion {
  id: string;
  code: string;
  domainId: number;
  domainCode: string;
  domainName: string;
  type: "single" | "multiple";
  correctCount: number;
  difficulty: number;
  stemEn: string;
  tags: { slug: string; name: string }[];
  options: QuizOption[];
  explanationId?: string | null;
  explanationEn?: string | null;
  examTipId?: string | null;
  examTipEn?: string | null;
  references?: QuizReference[];
}

export interface QuizAttempt {
  questionId: string;
  selectedOptionIds: string[];
  isCorrect?: boolean | null;
  timeSpentSec: number;
  flagged: boolean;
  answeredAt: string;
}

export interface SessionInfo {
  id: string;
  mode: "practice" | "exam" | "review-wrong";
  totalQuestions: number;
  correctCount?: number | null;
  scorePct?: number | null;
  passed?: boolean;
  durationLimitSec: number | null;
  startedAt: string;
  finishedAt: string | null;
  serverNow?: string;
}

export interface DomainBreakdownItem {
  domainId: number;
  code: string;
  name: string;
  weightPct: number;
  correct: number;
  total: number;
  accuracyPct: number;
}

export interface SessionPayload {
  session: SessionInfo;
  questions: QuizQuestion[];
  attempts: QuizAttempt[];
  domainBreakdown?: DomainBreakdownItem[];
}

"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface SessionLocalProgress {
  currentIndex: number;
  draftSelections: Record<string, string[]>;
  flaggedMap: Record<string, boolean>;
}

interface QuizStoreState {
  sessions: Record<string, SessionLocalProgress>;
  setCurrentIndex: (sessionId: string, index: number) => void;
  setDraftSelection: (
    sessionId: string,
    questionId: string,
    optionIds: string[]
  ) => void;
  setFlagged: (
    sessionId: string,
    questionId: string,
    flagged: boolean
  ) => void;
  clearSession: (sessionId: string) => void;
}

const emptySession: SessionLocalProgress = {
  currentIndex: 0,
  draftSelections: {},
  flaggedMap: {},
};

export const useQuizStore = create<QuizStoreState>()(
  persist(
    (set) => ({
      sessions: {},
      setCurrentIndex: (sessionId, index) =>
        set((state) => ({
          sessions: {
            ...state.sessions,
            [sessionId]: {
              ...(state.sessions[sessionId] ?? emptySession),
              currentIndex: index,
            },
          },
        })),
      setDraftSelection: (sessionId, questionId, optionIds) =>
        set((state) => {
          const prev = state.sessions[sessionId] ?? emptySession;
          return {
            sessions: {
              ...state.sessions,
              [sessionId]: {
                ...prev,
                draftSelections: {
                  ...prev.draftSelections,
                  [questionId]: optionIds,
                },
              },
            },
          };
        }),
      setFlagged: (sessionId, questionId, flagged) =>
        set((state) => {
          const prev = state.sessions[sessionId] ?? emptySession;
          return {
            sessions: {
              ...state.sessions,
              [sessionId]: {
                ...prev,
                flaggedMap: {
                  ...prev.flaggedMap,
                  [questionId]: flagged,
                },
              },
            },
          };
        }),
      clearSession: (sessionId) =>
        set((state) => {
          const next = { ...state.sessions };
          delete next[sessionId];
          return { sessions: next };
        }),
    }),
    {
      name: "aws-clf-c02-quiz-progress",
    }
  )
);

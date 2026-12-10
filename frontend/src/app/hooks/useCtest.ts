'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AttemptMode,
  ExamProfile,
  ExamSetSummary,
  ExamStartResponse,
  PracticeFilterSummary,
  PracticeTextCheckResult,
  SubmitAttemptResponse,
  UserCtestOverview,
} from '../types/ctest';

const CTEST_API_BASE = '/api/ctest';

async function safeJson<T>(res: Response): Promise<T> {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('CANNOT_CONNECT_TO_SERVER');
  }
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.message || 'INTERNAL_SERVER_ERROR');
  }
  return data as T;
}

export function useCtestSets(enabled: boolean, profile?: ExamProfile) {
  return useQuery({
    queryKey: ['ctest', 'sets', profile ?? 'all'],
    enabled,
    queryFn: async (): Promise<ExamSetSummary[]> => {
      const qs = profile ? `?profile=${encodeURIComponent(profile)}` : '';
      const res = await fetch(`${CTEST_API_BASE}/sets${qs}`, {
        method: 'GET',
        credentials: 'include',
      });
      return safeJson<ExamSetSummary[]>(res);
    },
    staleTime: 60 * 1000,
    retry: false,
  });
}

export function useCtestHistory(enabled: boolean) {
  return useQuery({
    queryKey: ['ctest', 'history'],
    enabled,
    queryFn: async (): Promise<UserCtestOverview> => {
      const res = await fetch(`${CTEST_API_BASE}/history`, {
        method: 'GET',
        credentials: 'include',
      });
      return safeJson<UserCtestOverview>(res);
    },
    staleTime: 30 * 1000,
    retry: false,
  });
}

export function useStartExamSet(setId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['ctest', 'exam', setId],
    enabled: enabled && Boolean(setId),
    queryFn: async (): Promise<ExamStartResponse> => {
      const res = await fetch(
        `${CTEST_API_BASE}/sets/${encodeURIComponent(setId)}`,
        {
          method: 'GET',
          credentials: 'include',
        },
      );
      return safeJson<ExamStartResponse>(res);
    },
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
  });
}

export function useSubmitExamAttempt(setId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: {
      mode: AttemptMode;
      durationSeconds: number;
      answers: Record<string, Record<string, string>>;
    }): Promise<SubmitAttemptResponse> => {
      const res = await fetch(
        `${CTEST_API_BASE}/sets/${encodeURIComponent(setId)}/submit`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(payload),
        },
      );
      return safeJson<SubmitAttemptResponse>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ctest', 'sets'] });
      queryClient.invalidateQueries({ queryKey: ['ctest', 'history'] });
    },
  });
}

export function useAttemptDetail(attemptId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: ['ctest', 'attempt', attemptId],
    enabled: enabled && Boolean(attemptId),
    queryFn: async (): Promise<SubmitAttemptResponse> => {
      const res = await fetch(
        `${CTEST_API_BASE}/attempts/${encodeURIComponent(attemptId!)}`,
        {
          method: 'GET',
          credentials: 'include',
        },
      );
      return safeJson<SubmitAttemptResponse>(res);
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

export function usePracticeFilters(enabled: boolean) {
  return useQuery({
    queryKey: ['ctest', 'practice', 'filters'],
    enabled,
    queryFn: async (): Promise<PracticeFilterSummary> => {
      const res = await fetch(`${CTEST_API_BASE}/practice/filters`, {
        method: 'GET',
        credentials: 'include',
      });
      return safeJson<PracticeFilterSummary>(res);
    },
    staleTime: 10 * 60 * 1000,
    retry: false,
  });
}

export function useStartRandomPractice() {
  return useMutation({
    mutationFn: async (payload: {
      topicSlug?: string;
      minDifficulty?: number;
      maxDifficulty?: number;
      count?: 1 | 2 | 4;
    }): Promise<ExamStartResponse> => {
      const res = await fetch(`${CTEST_API_BASE}/practice/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      return safeJson<ExamStartResponse>(res);
    },
  });
}

export function useCheckPracticeText() {
  return useMutation({
    mutationFn: async (payload: {
      practiceId: string;
      textIndex: number;
      answers: Record<string, string>;
    }): Promise<PracticeTextCheckResult> => {
      const res = await fetch(
        `${CTEST_API_BASE}/practice/${encodeURIComponent(payload.practiceId)}/check-text`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            textIndex: payload.textIndex,
            answers: payload.answers,
          }),
        },
      );
      return safeJson<PracticeTextCheckResult>(res);
    },
  });
}

export function useSubmitPracticeAttempt() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: {
      practiceId: string;
      durationSeconds: number;
      answers: Record<string, Record<string, string>>;
    }): Promise<SubmitAttemptResponse> => {
      const res = await fetch(
        `${CTEST_API_BASE}/practice/${encodeURIComponent(payload.practiceId)}/submit`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            mode: 'practice',
            durationSeconds: payload.durationSeconds,
            answers: payload.answers,
          }),
        },
      );
      return safeJson<SubmitAttemptResponse>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ctest', 'history'] });
    },
  });
}

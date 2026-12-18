'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ChapterDetailResponse,
  DshOverviewResponse,
  ExerciseSetSummary,
  ItemCheckResult,
  PublicExerciseSetDetail,
  SetCheckResult,
} from '../types/dsh';

const DSH_API_BASE = '/api/dsh';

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

export function useDshOverview() {
  return useQuery({
    queryKey: ['dsh', 'overview'],
    queryFn: async (): Promise<DshOverviewResponse> => {
      const res = await fetch(`${DSH_API_BASE}/overview`, {
        method: 'GET',
        credentials: 'include',
      });
      return safeJson<DshOverviewResponse>(res);
    },
    staleTime: 60 * 1000,
    retry: false,
  });
}

export function useDshChapter(chapterId: string) {
  return useQuery({
    queryKey: ['dsh', 'chapter', chapterId],
    enabled: Boolean(chapterId),
    queryFn: async (): Promise<ChapterDetailResponse> => {
      const res = await fetch(
        `${DSH_API_BASE}/chapters/${encodeURIComponent(chapterId)}`,
        {
          method: 'GET',
          credentials: 'include',
        },
      );
      return safeJson<ChapterDetailResponse>(res);
    },
    staleTime: 60 * 1000,
    retry: false,
  });
}

export function useDshExerciseSets(filters?: {
  chapter?: string;
  level?: string;
  type?: string;
}) {
  const params = new URLSearchParams();
  if (filters?.chapter) params.set('chapter', filters.chapter);
  if (filters?.level) params.set('level', filters.level);
  if (filters?.type) params.set('type', filters.type);
  const qs = params.toString();

  return useQuery({
    queryKey: ['dsh', 'sets', qs],
    queryFn: async (): Promise<ExerciseSetSummary[]> => {
      const res = await fetch(`${DSH_API_BASE}/sets${qs ? `?${qs}` : ''}`, {
        method: 'GET',
        credentials: 'include',
      });
      return safeJson<ExerciseSetSummary[]>(res);
    },
    staleTime: 60 * 1000,
    retry: false,
  });
}

export function useDshExerciseSet(setId: string) {
  return useQuery({
    queryKey: ['dsh', 'set', setId],
    enabled: Boolean(setId),
    queryFn: async (): Promise<PublicExerciseSetDetail> => {
      const res = await fetch(
        `${DSH_API_BASE}/sets/${encodeURIComponent(setId)}`,
        {
          method: 'GET',
          credentials: 'include',
        },
      );
      return safeJson<PublicExerciseSetDetail>(res);
    },
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: false,
  });
}

export function useCheckDshItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: {
      itemId: string;
      response: string;
    }): Promise<ItemCheckResult> => {
      const res = await fetch(`${DSH_API_BASE}/check-item`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      return safeJson<ItemCheckResult>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dsh', 'overview'] });
      queryClient.invalidateQueries({ queryKey: ['dsh', 'chapter'] });
      queryClient.invalidateQueries({ queryKey: ['dsh', 'sets'] });
    },
  });
}

export function useSubmitDshSet(setId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (
      responses: Record<string, string>,
    ): Promise<SetCheckResult> => {
      const res = await fetch(
        `${DSH_API_BASE}/sets/${encodeURIComponent(setId)}/submit`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ responses }),
        },
      );
      return safeJson<SetCheckResult>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dsh', 'overview'] });
      queryClient.invalidateQueries({ queryKey: ['dsh', 'chapter'] });
      queryClient.invalidateQueries({ queryKey: ['dsh', 'sets'] });
    },
  });
}

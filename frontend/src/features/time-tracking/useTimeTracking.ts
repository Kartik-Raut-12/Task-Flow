import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { fetchActiveTimer, startTimer, stopTimer } from '../../lib/api-client';
import type { StartTimerPayload, StopTimerPayload } from '../../types/api';

export const ACTIVE_TIMER_QUERY_KEY = ['time-tracking', 'active'] as const;

export function useActiveTimer() {
  return useQuery({
    queryKey: ACTIVE_TIMER_QUERY_KEY,
    queryFn: fetchActiveTimer,
    refetchOnWindowFocus: true,
  });
}

function computeElapsed(startedAt?: string | null): number {
  if (!startedAt) return 0;
  const parsed = Date.parse(startedAt);
  if (Number.isNaN(parsed)) return 0;
  return Math.max(0, Math.floor((Date.now() - parsed) / 1000));
}

export function useElapsedSeconds(startedAt?: string | null): number {
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(() => computeElapsed(startedAt));

  useEffect(() => {
    setElapsedSeconds(computeElapsed(startedAt));

    if (!startedAt) {
      return;
    }

    const interval = setInterval(() => {
      setElapsedSeconds(computeElapsed(startedAt));
    }, 1000);

    return () => clearInterval(interval);
  }, [startedAt]);

  return elapsedSeconds;
}

export function useTimerMutations() {
  const queryClient = useQueryClient();

  async function invalidateTimerDependents() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ACTIVE_TIMER_QUERY_KEY }),
      queryClient.invalidateQueries({ queryKey: ['tasks'] }),
      queryClient.invalidateQueries({ queryKey: ['time-logs'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      queryClient.invalidateQueries({ queryKey: ['analytics'] }),
    ]);
  }

  const startMutation = useMutation({
    mutationFn: (payload: StartTimerPayload) => startTimer(payload),
    onSuccess: invalidateTimerDependents,
  });

  const stopMutation = useMutation({
    mutationFn: (payload?: StopTimerPayload) => stopTimer(payload),
    onSuccess: invalidateTimerDependents,
  });

  return { startMutation, stopMutation };
}

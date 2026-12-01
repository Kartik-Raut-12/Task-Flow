import { Square, Timer } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui';
import { formatDurationHms } from '../../lib/utils';
import { useActiveTimer, useElapsedSeconds, useTimerMutations } from './useTimeTracking';

export function ActiveTimerBar() {
  const { data: activeTimer, isLoading } = useActiveTimer();
  const elapsedSeconds = useElapsedSeconds(activeTimer?.startedAt);
  const { stopMutation } = useTimerMutations();

  if (isLoading) {
    return (
      <div className="hidden sm:flex items-center gap-2 rounded-xl border border-slate-800/90 bg-slate-900/70 px-3 py-1.5 text-xs text-slate-400">
        <Timer className="h-3.5 w-3.5 text-slate-500" />
        <span>Checking timer...</span>
      </div>
    );
  }

  if (!activeTimer) {
    return (
      <div className="hidden sm:flex items-center gap-2 rounded-xl border border-slate-800/90 bg-slate-900/70 px-3 py-1.5 text-xs text-slate-400">
        <Timer className="h-3.5 w-3.5 text-slate-500" />
        <span>No active timer</span>
      </div>
    );
  }

  return (
    <div
      data-testid="active-timer-bar"
      className="flex items-center gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5"
    >
      <span
        aria-hidden="true"
        className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse shrink-0"
      />
      <Link
        to="/tasks"
        className="max-w-[140px] sm:max-w-[240px] truncate text-xs font-medium text-emerald-100 hover:underline"
      >
        {activeTimer.taskTitle}
      </Link>
      <span
        data-testid="active-timer-elapsed"
        className="font-mono text-xs font-semibold text-emerald-300 tabular-nums"
      >
        {formatDurationHms(elapsedSeconds)}
      </span>
      <Button
        variant="danger"
        size="sm"
        aria-label="Stop active timer"
        isLoading={stopMutation.isPending}
        onClick={() => stopMutation.mutate({})}
        className="px-2.5 py-1 text-xs"
      >
        <Square className="h-3 w-3 fill-current" />
        Stop
      </Button>
    </div>
  );
}

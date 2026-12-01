import { BellPlus, Calendar, Clock, Eye, Pencil, Play, Square, Trash2 } from 'lucide-react';
import { Badge, Button, Card, CardContent } from '../../components/ui';
import { formatDurationHms, formatDurationHuman } from '../../lib/utils';
import type { TaskDto, TaskPriority, TaskStatus } from '../../types/api';
import { useElapsedSeconds } from '../time-tracking/useTimeTracking';

const STATUS_BADGE: Record<TaskStatus, { label: string; variant: 'neutral' | 'indigo' | 'emerald' }> =
  {
    PENDING: { label: 'Pending', variant: 'neutral' },
    IN_PROGRESS: { label: 'In Progress', variant: 'indigo' },
    COMPLETED: { label: 'Completed', variant: 'emerald' },
  };

const PRIORITY_BADGE: Record<TaskPriority, { label: string; variant: 'neutral' | 'amber' | 'rose' }> =
  {
    LOW: { label: 'Low', variant: 'neutral' },
    MEDIUM: { label: 'Medium', variant: 'amber' },
    HIGH: { label: 'High', variant: 'rose' },
  };

export interface TaskCardProps {
  task: TaskDto;
  activeTimerStartedAt?: string | null;
  hasOtherActiveTimer?: boolean;
  isTimerMutating?: boolean;
  isUpdatingStatus: boolean;
  onStartTimer: (taskId: string) => void;
  onStopTimer: () => void;
  onStatusChange: (taskId: string, status: TaskStatus) => void;
  onView: (taskId: string) => void;
  onRemind: (task: TaskDto) => void;
  onEdit: (task: TaskDto) => void;
  onDelete: (task: TaskDto) => void;
}

export function TaskCard({
  task,
  activeTimerStartedAt = null,
  hasOtherActiveTimer = false,
  isTimerMutating = false,
  isUpdatingStatus,
  onStartTimer,
  onStopTimer,
  onStatusChange,
  onView,
  onRemind,
  onEdit,
  onDelete,
}: TaskCardProps) {
  const isTracking = Boolean(activeTimerStartedAt) || task.isTracking;
  const liveElapsed = useElapsedSeconds(isTracking ? activeTimerStartedAt : null);

  const startDisabledReason =
    task.status === 'COMPLETED'
      ? 'Reopen completed task before tracking time'
      : hasOtherActiveTimer
        ? 'Stop the currently running timer first'
        : undefined;

  return (
    <Card
      className={
        isTracking
          ? 'border-emerald-500/40 bg-slate-900/90 transition-colors'
          : 'transition-colors hover:border-slate-700/90'
      }
    >
      <CardContent className="p-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={STATUS_BADGE[task.status].variant}>
              {STATUS_BADGE[task.status].label}
            </Badge>
            <Badge variant={PRIORITY_BADGE[task.priority].variant}>
              {PRIORITY_BADGE[task.priority].label}
            </Badge>
            {isTracking && (
              <Badge variant="emerald">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Tracking {activeTimerStartedAt ? formatDurationHms(liveElapsed) : ''}
              </Badge>
            )}
          </div>

          <button
            type="button"
            onClick={() => onView(task.id)}
            className="block text-left text-base font-semibold text-white hover:text-indigo-300 transition-colors"
          >
            {task.title}
          </button>

          {task.description && (
            <p className="text-sm text-slate-400 line-clamp-2">{task.description}</p>
          )}

          <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-slate-500" />
              {formatDurationHuman(task.totalTrackedSeconds)}
            </span>
            {task.dueDate && (
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-slate-500" />
                Due {new Date(task.dueDate).toLocaleDateString()}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end">
          <div className="flex items-center gap-2">
            {isTracking ? (
              <Button
                variant="danger"
                size="sm"
                aria-label={`Stop timer for ${task.title}`}
                isLoading={isTimerMutating}
                onClick={onStopTimer}
              >
                <Square className="h-3 w-3 fill-current" />
                Stop
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                aria-label={`Start timer for ${task.title}`}
                title={startDisabledReason}
                disabled={Boolean(startDisabledReason) || isTimerMutating}
                onClick={() => onStartTimer(task.id)}
              >
                <Play className="h-3 w-3 fill-current" />
                Start
              </Button>
            )}

            <select
              aria-label={`Change status for ${task.title}`}
              value={task.status}
              disabled={isUpdatingStatus}
              onChange={(e) => onStatusChange(task.id, e.target.value as TaskStatus)}
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-200 focus:border-indigo-500 focus:outline-none disabled:opacity-50"
            >
              <option value="PENDING">Pending</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              aria-label={`View ${task.title}`}
              onClick={() => onView(task.id)}
            >
              <Eye className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              aria-label={`Remind ${task.title}`}
              onClick={() => onRemind(task)}
            >
              <BellPlus className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              aria-label={`Edit ${task.title}`}
              onClick={() => onEdit(task)}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              aria-label={`Delete ${task.title}`}
              onClick={() => onDelete(task)}
              className="text-rose-400 hover:text-rose-300 hover:bg-rose-500/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

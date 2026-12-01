import { useQuery } from '@tanstack/react-query';
import { Calendar, Clock, FileText } from 'lucide-react';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { Badge, Modal, Skeleton } from '../../components/ui';
import { fetchTask } from '../../lib/api-client';
import { formatDurationHms, formatDurationHuman } from '../../lib/utils';
import type { TaskPriority, TaskStatus } from '../../types/api';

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

export interface TaskDetailModalProps {
  taskId: string | null;
  onClose: () => void;
}

export function TaskDetailModal({ taskId, onClose }: TaskDetailModalProps) {
  const { data: task, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['tasks', 'detail', taskId],
    queryFn: () => fetchTask(taskId!),
    enabled: Boolean(taskId),
  });

  return (
    <Modal open={Boolean(taskId)} onClose={onClose} title={task?.title ?? 'Task Details'}>
      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : isError ? (
        <ErrorBanner
          message={error instanceof Error ? error.message : 'Unable to load task details'}
          onRetry={() => void refetch()}
        />
      ) : task ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={STATUS_BADGE[task.status].variant}>
              {STATUS_BADGE[task.status].label}
            </Badge>
            <Badge variant={PRIORITY_BADGE[task.priority].variant}>
              {PRIORITY_BADGE[task.priority].label} Priority
            </Badge>
            <Badge variant="neutral">
              <Clock className="h-3 w-3" />
              {formatDurationHuman(task.totalTrackedSeconds)} tracked
            </Badge>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-400 mb-1.5">
              <FileText className="h-3.5 w-3.5" />
              Description
            </div>
            <p className="text-sm text-slate-200 whitespace-pre-wrap">
              {task.description || 'No description provided.'}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 text-xs text-slate-400">
            <div className="flex items-center gap-2 rounded-xl border border-slate-800/80 bg-slate-950/40 px-3 py-2.5">
              <Calendar className="h-3.5 w-3.5 text-slate-500" />
              <span>
                Due:{' '}
                <strong className="text-slate-200 font-medium">
                  {task.dueDate ? new Date(task.dueDate).toLocaleString() : 'None'}
                </strong>
              </span>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-slate-800/80 bg-slate-950/40 px-3 py-2.5">
              <Clock className="h-3.5 w-3.5 text-slate-500" />
              <span>
                Created:{' '}
                <strong className="text-slate-200 font-medium">
                  {new Date(task.createdAt).toLocaleDateString()}
                </strong>
              </span>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Recent Time Logs
            </h3>
            {task.recentTimeLogs.length === 0 ? (
              <p className="text-xs text-slate-500">No time logs recorded for this task yet.</p>
            ) : (
              <ul className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {task.recentTimeLogs.map((log) => (
                  <li
                    key={log.id}
                    className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-950/50 px-3 py-2 text-xs"
                  >
                    <span className="text-slate-300">
                      {new Date(log.startedAt).toLocaleString()}
                    </span>
                    <span className="font-mono text-slate-200">
                      {log.durationSeconds !== null
                        ? formatDurationHms(log.durationSeconds)
                        : 'Active'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

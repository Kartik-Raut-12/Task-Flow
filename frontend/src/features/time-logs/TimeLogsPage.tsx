import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, History, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { PageHeader } from '../../components/common/PageHeader';
import { Badge, Button, Card, CardContent, Input, Select, Skeleton } from '../../components/ui';
import { deleteTimeLog, fetchTasks, fetchTimeLogs, updateTimeLog } from '../../lib/api-client';
import { formatDurationHms, formatDurationHuman } from '../../lib/utils';
import type { ListTimeLogsParams, TimeLogDto, UpdateTimeLogPayload } from '../../types/api';
import { TimeLogEditModal } from './TimeLogEditModal';

export function TimeLogsPage() {
  const queryClient = useQueryClient();

  const [taskIdFilter, setTaskIdFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const [editingLog, setEditingLog] = useState<TimeLogDto | null>(null);
  const [deletingLog, setDeletingLog] = useState<TimeLogDto | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const queryParams: ListTimeLogsParams = {
    ...(taskIdFilter ? { taskId: taskIdFilter } : {}),
    ...(fromDate ? { from: fromDate } : {}),
    ...(toDate ? { to: toDate } : {}),
    includeActive: false,
    page,
    limit: 15,
  };

  const { data: tasksData } = useQuery({
    queryKey: ['tasks', 'filter-options'],
    queryFn: async () => {
      const first = await fetchTasks({ page: 1, limit: 100 });
      if (first.meta.totalPages <= 1) {
        return first;
      }
      const allItems = [...first.items];
      const maxPages = Math.min(first.meta.totalPages, 10);
      for (let p = 2; p <= maxPages; p += 1) {
        const next = await fetchTasks({ page: p, limit: 100 });
        allItems.push(...next.items);
      }
      return { items: allItems, meta: first.meta };
    },
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['time-logs', queryParams],
    queryFn: () => fetchTimeLogs(queryParams),
  });

  async function invalidateLogDependents() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['time-logs'] }),
      queryClient.invalidateQueries({ queryKey: ['tasks'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      queryClient.invalidateQueries({ queryKey: ['analytics'] }),
    ]);
  }

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateTimeLogPayload }) =>
      updateTimeLog(id, payload),
    onSuccess: async () => {
      await invalidateLogDependents();
      setEditingLog(null);
      setActionError(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteTimeLog(id),
    onSuccess: async () => {
      await invalidateLogDependents();
      setDeletingLog(null);
      setActionError(null);
    },
    onError: (err) => {
      setDeletingLog(null);
      setActionError(err instanceof Error ? err.message : 'Unable to delete time log');
    },
  });

  const logs = data?.items ?? [];
  const meta = data?.meta;
  const hasFilters = Boolean(taskIdFilter || fromDate || toDate);

  function resetFilters() {
    setTaskIdFilter('');
    setFromDate('');
    setToDate('');
    setPage(1);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Time Logs"
        description="Review, filter, edit, and clean up your completed tracking sessions."
      />

      {actionError && <ErrorBanner message={actionError} />}

      <Card>
        <CardContent className="p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 items-end">
          <Select
            label="Task"
            aria-label="Filter by task"
            value={taskIdFilter}
            onChange={(e) => {
              setTaskIdFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All tasks</option>
            {(tasksData?.items ?? []).map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </Select>

          <Input
            label="From date"
            type="date"
            aria-label="From date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
          />

          <Input
            label="To date"
            type="date"
            aria-label="To date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
          />

          <div className="flex justify-end lg:justify-start">
            <Button variant="secondary" onClick={resetFilters} disabled={!hasFilters}>
              Clear Filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : isError ? (
        <ErrorBanner
          message={error instanceof Error ? error.message : 'Failed to load time logs'}
          onRetry={() => void refetch()}
        />
      ) : logs.length === 0 ? (
        <EmptyState
          icon={History}
          title={hasFilters ? 'No matching time logs' : 'No time logs recorded yet'}
          description={
            hasFilters
              ? 'Try clearing or widening your date and task filters.'
              : 'Start and stop a timer on any task to record your first session.'
          }
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={resetFilters}>
                Clear Filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-3">
          {logs.map((log) => (
            <Card key={log.id} className="hover:border-slate-700/90 transition-colors">
              <CardContent className="p-4 sm:p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-white truncate">{log.taskTitle}</span>
                    {log.isTaskDeleted && <Badge variant="neutral">Deleted Task</Badge>}
                  </div>
                  <p className="text-xs text-slate-400">
                    {new Date(log.startedAt).toLocaleString()} —{' '}
                    {log.endedAt ? new Date(log.endedAt).toLocaleString() : 'Running'}
                  </p>
                  {log.notes && <p className="text-xs text-slate-300">{log.notes}</p>}
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4">
                  <div className="text-right">
                    <div className="inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-indigo-300">
                      <Clock className="h-3.5 w-3.5 text-indigo-400" />
                      {log.durationSeconds !== null
                        ? formatDurationHms(log.durationSeconds)
                        : 'Active'}
                    </div>
                    {log.durationSeconds !== null && (
                      <p className="text-[11px] text-slate-500">
                        {formatDurationHuman(log.durationSeconds)}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Edit time log for ${log.taskTitle}`}
                      onClick={() => {
                        updateMutation.reset();
                        setEditingLog(log);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Delete time log for ${log.taskTitle}`}
                      onClick={() => setDeletingLog(log)}
                      className="text-rose-400 hover:text-rose-300 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {meta && meta.totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-slate-800/80 pt-4 text-sm">
          <p className="text-xs text-slate-400">
            Page {meta.page} of {meta.totalPages} ({meta.total} total)
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= meta.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      <TimeLogEditModal
        log={editingLog}
        onClose={() => setEditingLog(null)}
        isSubmitting={updateMutation.isPending}
        errorMessage={
          updateMutation.isError
            ? updateMutation.error instanceof Error
              ? updateMutation.error.message
              : 'Unable to update time log'
            : null
        }
        onSubmit={(id, payload) => updateMutation.mutate({ id, payload })}
      />

      <ConfirmDialog
        open={Boolean(deletingLog)}
        onClose={() => setDeletingLog(null)}
        onConfirm={() => deletingLog && deleteMutation.mutate(deletingLog.id)}
        title="Delete time log?"
        description={`This tracking session for "${deletingLog?.taskTitle ?? ''}" will be permanently removed.`}
        confirmLabel="Delete Time Log"
        isConfirming={deleteMutation.isPending}
      />
    </div>
  );
}

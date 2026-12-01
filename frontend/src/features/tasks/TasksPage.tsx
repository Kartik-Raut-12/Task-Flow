import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckSquare, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { PageHeader } from '../../components/common/PageHeader';
import { Button, Card, CardContent, Select, Skeleton } from '../../components/ui';
import { useDebounce } from '../../hooks/useDebounce';
import { createTask, deleteTask, fetchTasks, updateTask } from '../../lib/api-client';
import type {
  CreateTaskPayload,
  ListTasksParams,
  TaskDto,
  TaskPriority,
  TaskStatus,
  UpdateTaskPayload,
} from '../../types/api';
import { useActiveTimer, useTimerMutations } from '../time-tracking/useTimeTracking';
import { TaskReminderModal } from '../reminders/TaskReminderModal';
import { TaskCard } from './TaskCard';
import { TaskDetailModal } from './TaskDetailModal';
import { TaskFormModal } from './TaskFormModal';

type SortOption = 'createdAt:desc' | 'createdAt:asc' | 'dueDate:asc' | 'priority:desc';

export function TasksPage() {
  const queryClient = useQueryClient();

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [statusFilter, setStatusFilter] = useState<TaskStatus | ''>('');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | ''>('');
  const [sortOption, setSortOption] = useState<SortOption>('createdAt:desc');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskDto | null>(null);
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null);
  const [reminderTask, setReminderTask] = useState<TaskDto | null>(null);
  const [deletingTask, setDeletingTask] = useState<TaskDto | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [sortBy, sortOrder] = sortOption.split(':') as [
    NonNullable<ListTasksParams['sortBy']>,
    NonNullable<ListTasksParams['sortOrder']>,
  ];

  const queryParams: ListTasksParams = {
    ...(statusFilter ? { status: statusFilter } : {}),
    ...(priorityFilter ? { priority: priorityFilter } : {}),
    ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
    sortBy,
    sortOrder,
    page,
    limit: 10,
  };

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['tasks', queryParams],
    queryFn: () => fetchTasks(queryParams),
  });

  const { data: activeTimer } = useActiveTimer();
  const { startMutation, stopMutation } = useTimerMutations();

  const createMutation = useMutation({
    mutationFn: (payload: CreateTaskPayload) => createTask(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['tasks'] });
      setFormOpen(false);
      setEditingTask(null);
      setActionError(null);
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateTaskPayload }) =>
      updateTask(id, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['tasks'] });
      setFormOpen(false);
      setEditingTask(null);
      setActionError(null);
    },
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : 'Unable to update task');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (taskId: string) => deleteTask(taskId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['tasks'] });
      setDeletingTask(null);
      setActionError(null);
    },
    onError: (err) => {
      setDeletingTask(null);
      setActionError(err instanceof Error ? err.message : 'Unable to delete task');
    },
  });

  const hasFilters = Boolean(statusFilter || priorityFilter || debouncedSearch.trim());
  const tasks = data?.items ?? [];
  const meta = data?.meta;

  function openCreateModal() {
    setEditingTask(null);
    createMutation.reset();
    updateMutation.reset();
    setFormOpen(true);
  }

  function openEditModal(task: TaskDto) {
    setEditingTask(task);
    createMutation.reset();
    updateMutation.reset();
    setFormOpen(true);
  }

  function resetFilters() {
    setSearchInput('');
    setStatusFilter('');
    setPriorityFilter('');
    setSortOption('createdAt:desc');
    setPage(1);
  }

  const modalError = createMutation.isError
    ? createMutation.error instanceof Error
      ? createMutation.error.message
      : 'Unable to create task'
    : updateMutation.isError && formOpen
      ? updateMutation.error instanceof Error
        ? updateMutation.error.message
        : 'Unable to update task'
      : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tasks"
        description="Create, organize, and manage your tasks."
        actions={
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            New Task
          </Button>
        }
      />

      {actionError && !formOpen && <ErrorBanner message={actionError} />}

      <Card>
        <CardContent className="p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              aria-label="Search tasks"
              placeholder="Search title or description..."
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          <Select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as TaskStatus | '');
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
          </Select>

          <Select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value as TaskPriority | '');
              setPage(1);
            }}
          >
            <option value="">All priorities</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </Select>

          <Select
            aria-label="Sort tasks"
            value={sortOption}
            onChange={(e) => {
              setSortOption(e.target.value as SortOption);
              setPage(1);
            }}
          >
            <option value="createdAt:desc">Newest first</option>
            <option value="createdAt:asc">Oldest first</option>
            <option value="dueDate:asc">Due date (soonest)</option>
            <option value="priority:desc">Priority (high to low)</option>
          </Select>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : isError ? (
        <ErrorBanner
          message={error instanceof Error ? error.message : 'Failed to load tasks'}
          onRetry={() => void refetch()}
        />
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title={hasFilters ? 'No matching tasks' : 'No tasks yet'}
          description={
            hasFilters
              ? 'Try adjusting your search or filter criteria.'
              : 'Create your first task to start organizing and tracking your work.'
          }
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={resetFilters}>
                Clear Filters
              </Button>
            ) : (
              <Button onClick={openCreateModal}>
                <Plus className="h-4 w-4" />
                Create Task
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-3">
          {tasks.map((task) => {
            const isThisTaskTracking = activeTimer?.taskId === task.id;
            const hasOtherActiveTimer = Boolean(activeTimer && activeTimer.taskId !== task.id);

            return (
              <TaskCard
                key={task.id}
                task={task}
                activeTimerStartedAt={isThisTaskTracking ? activeTimer?.startedAt : null}
                hasOtherActiveTimer={hasOtherActiveTimer}
                isTimerMutating={startMutation.isPending || stopMutation.isPending}
                isUpdatingStatus={
                  updateMutation.isPending && updateMutation.variables?.id === task.id
                }
                onStartTimer={(id) => {
                  setActionError(null);
                  startMutation.mutate(
                    { taskId: id },
                    {
                      onError: (err) =>
                        setActionError(err instanceof Error ? err.message : 'Unable to start timer'),
                    },
                  );
                }}
                onStopTimer={() => {
                  setActionError(null);
                  stopMutation.mutate(
                    {},
                    {
                      onError: (err) =>
                        setActionError(err instanceof Error ? err.message : 'Unable to stop timer'),
                    },
                  );
                }}
                onStatusChange={(id, status) => {
                  setActionError(null);
                  updateMutation.mutate({ id, payload: { status } });
                }}
                onView={(id) => setDetailTaskId(id)}
                onRemind={(t) => setReminderTask(t)}
                onEdit={openEditModal}
                onDelete={(t) => {
                  setActionError(null);
                  setDeletingTask(t);
                }}
              />
            );
          })}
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

      <TaskFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingTask(null);
        }}
        editingTask={editingTask}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
        errorMessage={modalError}
        onSubmitCreate={(payload) => createMutation.mutate(payload)}
        onSubmitEdit={(id, payload) => updateMutation.mutate({ id, payload })}
      />

      <TaskDetailModal taskId={detailTaskId} onClose={() => setDetailTaskId(null)} />

      <TaskReminderModal task={reminderTask} onClose={() => setReminderTask(null)} />

      <ConfirmDialog
        open={Boolean(deletingTask)}
        onClose={() => setDeletingTask(null)}
        onConfirm={() => deletingTask && deleteMutation.mutate(deletingTask.id)}
        title="Delete task?"
        description={`"${deletingTask?.title ?? ''}" will be removed from your active task list while preserving its historical time logs.`}
        confirmLabel="Delete Task"
        isConfirming={deleteMutation.isPending}
      />
    </div>
  );
}

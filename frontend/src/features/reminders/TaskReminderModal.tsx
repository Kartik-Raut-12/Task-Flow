import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BellOff, BellPlus, Trash2 } from 'lucide-react';
import { useContext, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { Badge, Button, Input, Modal, Skeleton } from '../../components/ui';
import {
  createReminder,
  deleteReminder,
  fetchReminders,
  updateReminder,
} from '../../lib/api-client';
import { toDatetimeLocalValue } from '../../lib/utils';
import type { TaskDto } from '../../types/api';
import { AuthContext } from '../auth/auth-context';

const reminderSchema = z.object({
  remindAt: z
    .string()
    .min(1, 'Reminder date and time is required')
    .refine((val) => !Number.isNaN(Date.parse(val)), 'Enter a valid date and time')
    .refine((val) => Date.parse(val) > Date.now(), 'Reminder time must be in the future'),
  message: z.string().trim().max(300, 'Max 300 characters'),
});

type ReminderFormValues = z.infer<typeof reminderSchema>;

export interface TaskReminderModalProps {
  task: TaskDto | null;
  onClose: () => void;
}

function defaultReminderInput(offsetMs = 3600_000): string {
  return toDatetimeLocalValue(new Date(Date.now() + offsetMs).toISOString());
}

function TaskReminderBody({ task }: { task: TaskDto }) {
  const queryClient = useQueryClient();
  const authCtx = useContext(AuthContext);
  const inAppDisabled = authCtx?.profile?.settings.inAppReminders === false;
  const [page, setPage] = useState(1);

  const remindersQuery = useQuery({
    queryKey: ['reminders', task.id, page],
    queryFn: () => fetchReminders({ taskId: task.id, page, limit: 10 }),
    staleTime: 0,
  });

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<ReminderFormValues>({
    resolver: zodResolver(reminderSchema),
    defaultValues: {
      remindAt: defaultReminderInput(),
      message: '',
    },
  });

  async function invalidateAll() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['reminders'] }),
      queryClient.invalidateQueries({ queryKey: ['notifications'] }),
    ]);
  }

  const createMutation = useMutation({
    mutationFn: (values: ReminderFormValues) =>
      createReminder({
        taskId: task.id,
        remindAt: new Date(values.remindAt).toISOString(),
        message: values.message ? values.message : null,
      }),
    onSuccess: async () => {
      await invalidateAll();
      reset({ remindAt: defaultReminderInput(), message: '' });
    },
  });

  const dismissMutation = useMutation({
    mutationFn: (id: string) => updateReminder(id, { status: 'DISMISSED' }),
    onSuccess: invalidateAll,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteReminder(id),
    onSuccess: invalidateAll,
  });

  const activeError =
    (createMutation.isError &&
      (createMutation.error instanceof Error
        ? createMutation.error.message
        : 'Unable to create reminder')) ||
    (dismissMutation.isError &&
      (dismissMutation.error instanceof Error
        ? dismissMutation.error.message
        : 'Unable to dismiss reminder')) ||
    (deleteMutation.isError &&
      (deleteMutation.error instanceof Error
        ? deleteMutation.error.message
        : 'Unable to delete reminder')) ||
    null;

  function applyPreset(offsetMs: number) {
    setValue('remindAt', defaultReminderInput(offsetMs), {
      shouldDirty: true,
      shouldValidate: true,
    });
  }

  return (
    <>
      {inAppDisabled && (
        <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
          In-app reminder notifications are currently disabled in Settings.
        </div>
      )}

      {activeError && (
        <div className="mb-4">
          <ErrorBanner message={activeError} />
        </div>
      )}

      <form
        onSubmit={handleSubmit((values) => createMutation.mutate(values))}
        className="space-y-3 mb-6"
        noValidate
      >
        <Input
          label="Remind at"
          type="datetime-local"
          error={errors.remindAt?.message}
          {...register('remindAt')}
        />

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-slate-400">Quick presets:</span>
          <Button type="button" variant="secondary" size="sm" onClick={() => applyPreset(60_000)}>
            +1 min
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={() => applyPreset(300_000)}>
            +5 min
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={() => applyPreset(3600_000)}>
            +1 hour
          </Button>
        </div>

        <Input
          label="Note (optional)"
          placeholder="e.g., Check wireframe review status"
          error={errors.message?.message}
          {...register('message')}
        />

        <div className="flex justify-end">
          <Button type="submit" size="sm" isLoading={createMutation.isPending}>
            <BellPlus className="h-3.5 w-3.5" />
            Add Reminder
          </Button>
        </div>
      </form>

      <div className="border-t border-slate-800 pt-4 space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Scheduled Reminders
        </h3>
        {remindersQuery.isLoading ? (
          <Skeleton className="h-14 w-full" />
        ) : remindersQuery.isError ? (
          <ErrorBanner
            message={
              remindersQuery.error instanceof Error
                ? remindersQuery.error.message
                : 'Unable to load reminders'
            }
            onRetry={() => void remindersQuery.refetch()}
          />
        ) : (remindersQuery.data?.items ?? []).length === 0 ? (
          <p className="text-xs text-slate-500">No reminders set for this task yet.</p>
        ) : (
          <>
            <ul className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {(remindersQuery.data?.items ?? []).map((rem) => (
                <li
                  key={rem.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-slate-200 font-medium">
                        {new Date(rem.remindAt).toLocaleString()}
                      </span>
                      <Badge
                        variant={
                          rem.status === 'PENDING'
                            ? 'indigo'
                            : rem.status === 'TRIGGERED'
                              ? 'emerald'
                              : 'neutral'
                        }
                      >
                        {rem.status}
                      </Badge>
                    </div>
                    {rem.message && <p className="truncate text-slate-400">{rem.message}</p>}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {rem.status === 'PENDING' && (
                      <button
                        type="button"
                        aria-label="Dismiss reminder"
                        title="Dismiss reminder"
                        disabled={dismissMutation.isPending}
                        onClick={() => dismissMutation.mutate(rem.id)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200 disabled:opacity-50"
                      >
                        <BellOff className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label="Delete reminder"
                      title="Delete reminder"
                      disabled={deleteMutation.isPending}
                      onClick={() => deleteMutation.mutate(rem.id)}
                      className="rounded-lg p-1 text-rose-400 hover:bg-rose-500/10 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            {remindersQuery.data?.meta && remindersQuery.data.meta.totalPages > 1 && (
              <div className="flex items-center justify-between pt-2 text-[11px] text-slate-400">
                <span>
                  Page {remindersQuery.data.meta.page} of {remindersQuery.data.meta.totalPages}
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={page >= remindersQuery.data.meta.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}

export function TaskReminderModal({ task, onClose }: TaskReminderModalProps) {
  return (
    <Modal
      open={Boolean(task)}
      onClose={onClose}
      title="Task Reminders"
      description={task ? `Schedule in-app reminders for "${task.title}"` : undefined}
    >
      {task && <TaskReminderBody key={task.id} task={task} />}
    </Modal>
  );
}

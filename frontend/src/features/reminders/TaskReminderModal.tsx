import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BellPlus, Trash2 } from 'lucide-react';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { Badge, Button, Input, Modal, Skeleton } from '../../components/ui';
import { createReminder, deleteReminder, fetchReminders } from '../../lib/api-client';
import { toDatetimeLocalValue } from '../../lib/utils';
import type { TaskDto } from '../../types/api';

const reminderSchema = z.object({
  remindAt: z.string().min(1, 'Reminder date and time is required'),
  message: z.string().trim().max(300, 'Max 300 characters'),
});

type ReminderFormValues = z.infer<typeof reminderSchema>;

export interface TaskReminderModalProps {
  task: TaskDto | null;
  onClose: () => void;
}

export function TaskReminderModal({ task, onClose }: TaskReminderModalProps) {
  const queryClient = useQueryClient();

  const remindersQuery = useQuery({
    queryKey: ['reminders', task?.id],
    queryFn: () => fetchReminders({ taskId: task!.id }),
    enabled: Boolean(task),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ReminderFormValues>({
    resolver: zodResolver(reminderSchema),
  });

  useEffect(() => {
    if (!task) return;
    const oneHourLater = new Date(Date.now() + 3600_000).toISOString();
    reset({
      remindAt: toDatetimeLocalValue(oneHourLater),
      message: '',
    });
  }, [task, reset]);

  const createMutation = useMutation({
    mutationFn: (values: ReminderFormValues) =>
      createReminder({
        taskId: task!.id,
        remindAt: new Date(values.remindAt).toISOString(),
        message: values.message ? values.message : null,
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['reminders'] }),
        queryClient.invalidateQueries({ queryKey: ['notifications'] }),
      ]);
      const oneHourLater = new Date(Date.now() + 3600_000).toISOString();
      reset({ remindAt: toDatetimeLocalValue(oneHourLater), message: '' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteReminder(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['reminders'] });
    },
  });

  return (
    <Modal
      open={Boolean(task)}
      onClose={onClose}
      title="Task Reminders"
      description={task ? `Schedule in-app reminders for "${task.title}"` : undefined}
    >
      {createMutation.isError && (
        <div className="mb-4">
          <ErrorBanner
            message={
              createMutation.error instanceof Error
                ? createMutation.error.message
                : 'Unable to create reminder'
            }
          />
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
        ) : (remindersQuery.data ?? []).length === 0 ? (
          <p className="text-xs text-slate-500">No reminders set for this task yet.</p>
        ) : (
          <ul className="space-y-2 max-h-44 overflow-y-auto pr-1">
            {(remindersQuery.data ?? []).map((rem) => (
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
                <button
                  type="button"
                  aria-label="Delete reminder"
                  onClick={() => deleteMutation.mutate(rem.id)}
                  className="rounded-lg p-1 text-rose-400 hover:bg-rose-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}

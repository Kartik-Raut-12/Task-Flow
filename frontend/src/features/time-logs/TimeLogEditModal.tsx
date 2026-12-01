import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { Button, Input, Modal, Textarea } from '../../components/ui';
import { toDatetimeLocalValue } from '../../lib/utils';
import type { TimeLogDto, UpdateTimeLogPayload } from '../../types/api';

const editTimeLogSchema = z
  .object({
    startedAt: z.string().min(1, 'Start time is required'),
    endedAt: z.string().min(1, 'End time is required'),
    notes: z.string().trim().max(500, 'Notes must be <= 500 characters'),
  })
  .refine(
    (data) => new Date(data.endedAt).getTime() > new Date(data.startedAt).getTime(),
    {
      message: 'End time must be after start time',
      path: ['endedAt'],
    },
  );

type EditTimeLogValues = z.infer<typeof editTimeLogSchema>;

export interface TimeLogEditModalProps {
  log: TimeLogDto | null;
  onClose: () => void;
  isSubmitting: boolean;
  errorMessage?: string | null;
  onSubmit: (timeLogId: string, payload: UpdateTimeLogPayload) => void;
}

export function TimeLogEditModal({
  log,
  onClose,
  isSubmitting,
  errorMessage,
  onSubmit,
}: TimeLogEditModalProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<EditTimeLogValues>({
    resolver: zodResolver(editTimeLogSchema),
  });

  useEffect(() => {
    if (!log) return;
    reset({
      startedAt: toDatetimeLocalValue(log.startedAt),
      endedAt: toDatetimeLocalValue(log.endedAt),
      notes: log.notes ?? '',
    });
  }, [log, reset]);

  function handleFormSubmit(values: EditTimeLogValues) {
    if (!log) return;
    onSubmit(log.id, {
      startedAt: new Date(values.startedAt).toISOString(),
      endedAt: new Date(values.endedAt).toISOString(),
      notes: values.notes ? values.notes : null,
    });
  }

  return (
    <Modal
      open={Boolean(log)}
      onClose={onClose}
      title="Edit Time Log"
      description={log ? `Task: ${log.taskTitle}` : undefined}
    >
      {errorMessage && (
        <div className="mb-4">
          <ErrorBanner message={errorMessage} />
        </div>
      )}

      <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4" noValidate>
        <Input
          label="Start time"
          type="datetime-local"
          error={errors.startedAt?.message}
          {...register('startedAt')}
        />

        <Input
          label="End time"
          type="datetime-local"
          error={errors.endedAt?.message}
          {...register('endedAt')}
        />

        <Textarea
          label="Session notes (optional)"
          rows={3}
          placeholder="What did you accomplish during this session?"
          error={errors.notes?.message}
          {...register('notes')}
        />

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button variant="ghost" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            Save Time Log
          </Button>
        </div>
      </form>
    </Modal>
  );
}

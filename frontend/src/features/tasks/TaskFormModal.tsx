import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { Button, Input, Modal, Select, Textarea } from '../../components/ui';
import type { CreateTaskPayload, TaskDto, UpdateTaskPayload } from '../../types/api';

const taskFormSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200, 'Max 200 characters'),
  description: z.string().trim().max(5000, 'Max 5000 characters'),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']),
  status: z.enum(['PENDING', 'IN_PROGRESS', 'COMPLETED']),
  dueDate: z.string(),
});

type TaskFormValues = z.infer<typeof taskFormSchema>;

function toDatetimeLocalValue(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export interface TaskFormModalProps {
  open: boolean;
  onClose: () => void;
  editingTask: TaskDto | null;
  isSubmitting: boolean;
  errorMessage?: string | null;
  onSubmitCreate: (payload: CreateTaskPayload) => void;
  onSubmitEdit: (taskId: string, payload: UpdateTaskPayload) => void;
}

export function TaskFormModal({
  open,
  onClose,
  editingTask,
  isSubmitting,
  errorMessage,
  onSubmitCreate,
  onSubmitEdit,
}: TaskFormModalProps) {
  const isEditing = Boolean(editingTask);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TaskFormValues>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: {
      title: '',
      description: '',
      priority: 'MEDIUM',
      status: 'PENDING',
      dueDate: '',
    },
  });

  useEffect(() => {
    if (!open) return;
    if (editingTask) {
      reset({
        title: editingTask.title,
        description: editingTask.description ?? '',
        priority: editingTask.priority,
        status: editingTask.status,
        dueDate: toDatetimeLocalValue(editingTask.dueDate),
      });
    } else {
      reset({
        title: '',
        description: '',
        priority: 'MEDIUM',
        status: 'PENDING',
        dueDate: '',
      });
    }
  }, [open, editingTask, reset]);

  function handleFormSubmit(values: TaskFormValues) {
    const dueDateIso = values.dueDate ? new Date(values.dueDate).toISOString() : null;
    const descriptionValue = values.description ? values.description : null;

    if (editingTask) {
      onSubmitEdit(editingTask.id, {
        title: values.title,
        description: descriptionValue,
        priority: values.priority,
        status: values.status,
        dueDate: dueDateIso,
      });
    } else {
      onSubmitCreate({
        title: values.title,
        description: descriptionValue,
        priority: values.priority,
        status: values.status === 'COMPLETED' ? 'PENDING' : values.status,
        dueDate: dueDateIso,
      });
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit Task' : 'Create Task'}
      description={
        isEditing
          ? 'Update task details, priority, or status.'
          : 'Add a new task to organize and track your time.'
      }
    >
      {errorMessage && (
        <div className="mb-4">
          <ErrorBanner message={errorMessage} />
        </div>
      )}

      <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4" noValidate>
        <Input
          label="Title"
          placeholder="e.g., Follow up with UI Designer"
          error={errors.title?.message}
          {...register('title')}
        />

        <Textarea
          label="Description"
          rows={3}
          placeholder="Add context, links, or acceptance criteria..."
          error={errors.description?.message}
          {...register('description')}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Priority" error={errors.priority?.message} {...register('priority')}>
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
          </Select>

          <Select label="Status" error={errors.status?.message} {...register('status')}>
            <option value="PENDING">Pending</option>
            <option value="IN_PROGRESS">In Progress</option>
            {isEditing && <option value="COMPLETED">Completed</option>}
          </Select>
        </div>

        <Input
          label="Due date & time (optional)"
          type="datetime-local"
          error={errors.dueDate?.message}
          {...register('dueDate')}
        />

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button variant="ghost" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            {isEditing ? 'Save Changes' : 'Create Task'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

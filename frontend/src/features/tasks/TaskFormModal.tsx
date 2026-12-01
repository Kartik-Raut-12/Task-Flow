import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { Button, Input, Modal, Select, Textarea } from '../../components/ui';
import { suggestTaskDetails } from '../../lib/api-client';
import { toDatetimeLocalValue } from '../../lib/utils';
import type { CreateTaskPayload, TaskDto, UpdateTaskPayload } from '../../types/api';

const taskFormSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200, 'Max 200 characters'),
  description: z.string().trim().max(5000, 'Max 5000 characters'),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']),
  status: z.enum(['PENDING', 'IN_PROGRESS', 'COMPLETED']),
  dueDate: z.string(),
});

type TaskFormValues = z.infer<typeof taskFormSchema>;

export interface TaskFormModalProps {
  open: boolean;
  onClose: () => void;
  editingTask: TaskDto | null;
  isSubmitting: boolean;
  errorMessage?: string | null;
  onSubmitCreate: (payload: CreateTaskPayload) => void;
  onSubmitEdit: (taskId: string, payload: UpdateTaskPayload) => void;
}

function TaskFormBody({
  onClose,
  editingTask,
  isSubmitting,
  errorMessage,
  onSubmitCreate,
  onSubmitEdit,
}: Omit<TaskFormModalProps, 'open'>) {
  const isEditing = Boolean(editingTask);
  const [aiInput, setAiInput] = useState('');
  const [capturedRawInput, setCapturedRawInput] = useState<string | null>(null);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<TaskFormValues>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: editingTask
      ? {
          title: editingTask.title,
          description: editingTask.description ?? '',
          priority: editingTask.priority,
          status: editingTask.status,
          dueDate: toDatetimeLocalValue(editingTask.dueDate),
        }
      : {
          title: '',
          description: '',
          priority: 'MEDIUM',
          status: 'PENDING',
          dueDate: '',
        },
  });

  const aiMutation = useMutation({
    mutationFn: (input: string) => suggestTaskDetails({ input }),
    onSuccess: (suggestion) => {
      setValue('title', suggestion.suggestedTitle, { shouldDirty: true, shouldValidate: true });
      setValue('description', suggestion.suggestedDescription, {
        shouldDirty: true,
        shouldValidate: true,
      });
      setCapturedRawInput(suggestion.rawInput);
      setAiNotice('AI suggestion applied below — review or edit before saving.');
    },
    onError: (err) => {
      setAiNotice(err instanceof Error ? err.message : 'AI suggestion unavailable');
    },
  });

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
        rawInput: capturedRawInput,
        priority: values.priority,
        status: values.status === 'COMPLETED' ? 'PENDING' : values.status,
        dueDate: dueDateIso,
      });
    }
  }

  return (
    <>
      {errorMessage && (
        <div className="mb-4">
          <ErrorBanner message={errorMessage} />
        </div>
      )}

      {!isEditing && (
        <div className="mb-5 rounded-xl border border-indigo-500/25 bg-indigo-500/5 p-3.5 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-medium text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>AI Task Assistant (Optional)</span>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              aria-label="Quick task idea for AI"
              placeholder='e.g., "follow up with designer"'
              value={aiInput}
              onChange={(e) => setAiInput(e.target.value)}
              className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              isLoading={aiMutation.isPending}
              disabled={aiInput.trim().length < 3}
              onClick={() => {
                setAiNotice(null);
                aiMutation.mutate(aiInput.trim());
              }}
            >
              <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
              Refine with AI
            </Button>
          </div>
          {aiNotice && (
            <p
              className={`text-xs ${aiMutation.isError ? 'text-amber-300' : 'text-emerald-300'}`}
            >
              {aiNotice}
            </p>
          )}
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
    </>
  );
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

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit Task' : 'Create Task'}
      description={
        isEditing
          ? 'Update task details, priority, or status.'
          : 'Describe your task or use Gemini AI to structure a title and description.'
      }
    >
      {open && (
        <TaskFormBody
          key={editingTask?.id ?? 'new'}
          onClose={onClose}
          editingTask={editingTask}
          isSubmitting={isSubmitting}
          errorMessage={errorMessage}
          onSubmitCreate={onSubmitCreate}
          onSubmitEdit={onSubmitEdit}
        />
      )}
    </Modal>
  );
}

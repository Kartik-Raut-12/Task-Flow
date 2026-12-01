import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as apiClient from '../../lib/api-client';
import type { TaskDto } from '../../types/api';
import { TaskReminderModal } from './TaskReminderModal';

vi.mock('../../lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('../../lib/api-client')>(
    '../../lib/api-client',
  );
  return {
    ...actual,
    fetchReminders: vi.fn(),
    createReminder: vi.fn(),
    updateReminder: vi.fn(),
    deleteReminder: vi.fn(),
  };
});

const SAMPLE_TASK: TaskDto = {
  id: 'task-1',
  userId: 'user-1',
  title: 'Review PR',
  description: null,
  rawInput: null,
  status: 'IN_PROGRESS',
  priority: 'MEDIUM',
  dueDate: null,
  completedAt: null,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  totalTrackedSeconds: 0,
  isTracking: false,
};

function renderModal() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <TaskReminderModal task={SAMPLE_TASK} onClose={vi.fn()} />
    </QueryClientProvider>,
  );
}

describe('TaskReminderModal', () => {
  const futureIso = new Date(Date.now() + 3600_000).toISOString();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiClient.fetchReminders).mockResolvedValue({
      items: [
        {
          id: 'rem-1',
          userId: 'user-1',
          taskId: 'task-1',
          taskTitle: 'Review PR',
          remindAt: futureIso,
          message: 'Check CI status',
          status: 'PENDING',
          triggeredAt: null,
          createdAt: '2026-12-01T10:00:00.000Z',
          updatedAt: '2026-12-01T10:00:00.000Z',
        },
      ],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
  });

  it('rejects past reminder dates, creates a future reminder, dismisses, and deletes', async () => {
    vi.mocked(apiClient.createReminder).mockResolvedValue({
      id: 'rem-2',
      userId: 'user-1',
      taskId: 'task-1',
      taskTitle: 'Review PR',
      remindAt: futureIso,
      message: 'Ping team',
      status: 'PENDING',
      triggeredAt: null,
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-01T10:00:00.000Z',
    });
    vi.mocked(apiClient.updateReminder).mockResolvedValue({
      id: 'rem-1',
      userId: 'user-1',
      taskId: 'task-1',
      taskTitle: 'Review PR',
      remindAt: futureIso,
      message: 'Check CI status',
      status: 'DISMISSED',
      triggeredAt: null,
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-01T10:00:00.000Z',
    });
    vi.mocked(apiClient.deleteReminder).mockResolvedValue(undefined);

    renderModal();
    expect(await screen.findByText('Check CI status')).toBeInTheDocument();

    // Past date triggers client validation error without calling API
    fireEvent.change(screen.getByLabelText('Remind at'), {
      target: { value: '2020-01-01T10:00' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add Reminder' }));
    expect(await screen.findByText('Reminder time must be in the future')).toBeInTheDocument();
    expect(apiClient.createReminder).not.toHaveBeenCalled();

    // Quick preset +5 min sets a valid future date and submits cleanly
    fireEvent.click(screen.getByRole('button', { name: '+5 min' }));
    fireEvent.change(screen.getByLabelText('Note (optional)'), {
      target: { value: 'Ping team' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add Reminder' }));

    await waitFor(() => {
      expect(apiClient.createReminder).toHaveBeenCalledWith(
        expect.objectContaining({
          taskId: 'task-1',
          message: 'Ping team',
        }),
      );
    });

    // Dismiss pending reminder
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss reminder' }));
    await waitFor(() => {
      expect(apiClient.updateReminder).toHaveBeenCalledWith('rem-1', { status: 'DISMISSED' });
    });

    // Delete reminder
    fireEvent.click(screen.getByRole('button', { name: 'Delete reminder' }));
    await waitFor(() => {
      expect(apiClient.deleteReminder).toHaveBeenCalledWith('rem-1');
    });
  });

  it('paginates scheduled reminders when totalPages > 1', async () => {
    vi.mocked(apiClient.fetchReminders).mockResolvedValue({
      items: [
        {
          id: 'rem-1',
          userId: 'user-1',
          taskId: 'task-1',
          taskTitle: 'Review PR',
          remindAt: futureIso,
          message: 'First page reminder',
          status: 'PENDING',
          triggeredAt: null,
          createdAt: '2026-12-01T10:00:00.000Z',
          updatedAt: '2026-12-01T10:00:00.000Z',
        },
      ],
      meta: { page: 1, limit: 10, total: 12, totalPages: 2 },
    });

    renderModal();
    expect(await screen.findByText('Page 1 of 2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => {
      expect(apiClient.fetchReminders).toHaveBeenCalledWith({
        taskId: 'task-1',
        page: 2,
        limit: 10,
      });
    });
  });
});

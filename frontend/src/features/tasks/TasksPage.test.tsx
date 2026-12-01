import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as apiClient from '../../lib/api-client';
import type { TaskDto } from '../../types/api';
import { TasksPage } from './TasksPage';

vi.mock('../../lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('../../lib/api-client')>(
    '../../lib/api-client',
  );
  return {
    ...actual,
    fetchTasks: vi.fn(),
    createTask: vi.fn(),
    updateTask: vi.fn(),
    deleteTask: vi.fn(),
    fetchActiveTimer: vi.fn(),
    startTimer: vi.fn(),
    stopTimer: vi.fn(),
    suggestTaskDetails: vi.fn(),
  };
});

const SAMPLE_TASK: TaskDto = {
  id: 'task-1',
  userId: 'user-1',
  title: 'Finalize API documentation',
  description: 'Confirm endpoints and error envelopes',
  rawInput: null,
  status: 'IN_PROGRESS',
  priority: 'HIGH',
  dueDate: null,
  completedAt: null,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  totalTrackedSeconds: 3600,
  isTracking: false,
};

function renderTasksPage() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <TasksPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('TasksPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiClient.fetchActiveTimer).mockResolvedValue(null);
    vi.mocked(apiClient.fetchTasks).mockResolvedValue({
      items: [SAMPLE_TASK],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
  });

  it('renders fetched tasks with tracked time and priority', async () => {
    renderTasksPage();

    expect(await screen.findByText('Finalize API documentation')).toBeInTheDocument();
    expect(screen.getByTestId('task-total-hms-task-1')).toHaveTextContent('01:00:00');
    expect(screen.getByText('1h')).toBeInTheDocument();
    expect(screen.getByText('High', { selector: 'span' })).toBeInTheDocument();
  });

  it('opens Create Task modal and submits a new task', async () => {
    vi.mocked(apiClient.createTask).mockResolvedValue({
      ...SAMPLE_TASK,
      id: 'task-2',
      title: 'Write integration tests',
      status: 'PENDING',
    });

    renderTasksPage();
    await screen.findByText('Finalize API documentation');

    fireEvent.click(screen.getByRole('button', { name: 'New Task' }));
    fireEvent.change(screen.getByLabelText('Title'), {
      target: { value: 'Write integration tests' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create Task' }));

    await waitFor(() => {
      expect(apiClient.createTask).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Write integration tests',
          priority: 'MEDIUM',
          status: 'PENDING',
        }),
      );
    });
  });

  it('updates task status and confirms soft deletion', async () => {
    vi.mocked(apiClient.updateTask).mockResolvedValue({
      ...SAMPLE_TASK,
      status: 'COMPLETED',
    });
    vi.mocked(apiClient.deleteTask).mockResolvedValue(undefined);

    renderTasksPage();
    await screen.findByText('Finalize API documentation');

    fireEvent.change(
      screen.getByRole('combobox', { name: 'Change status for Finalize API documentation' }),
      { target: { value: 'COMPLETED' } },
    );

    await waitFor(() => {
      expect(apiClient.updateTask).toHaveBeenCalledWith('task-1', { status: 'COMPLETED' });
    });

    fireEvent.click(screen.getByRole('button', { name: 'Delete Finalize API documentation' }));
    expect(screen.getByRole('heading', { name: 'Delete task?' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete Task' }));
    await waitFor(() => {
      expect(apiClient.deleteTask).toHaveBeenCalledWith('task-1');
    });
  });

  it('starts a timer on a task and disables start on completed tasks', async () => {
    vi.mocked(apiClient.fetchTasks).mockResolvedValue({
      items: [
        SAMPLE_TASK,
        {
          ...SAMPLE_TASK,
          id: 'task-completed',
          title: 'Completed task',
          status: 'COMPLETED',
        },
      ],
      meta: { page: 1, limit: 10, total: 2, totalPages: 1 },
    });
    vi.mocked(apiClient.startTimer).mockResolvedValue({
      id: 'log-1',
      taskId: 'task-1',
      taskTitle: 'Finalize API documentation',
      startedAt: new Date().toISOString(),
      endedAt: null,
      notes: null,
    });

    renderTasksPage();
    await screen.findByText('Finalize API documentation');

    const completedStartBtn = screen.getByRole('button', {
      name: 'Start timer for Completed task',
    });
    expect(completedStartBtn).toBeDisabled();

    fireEvent.click(
      screen.getByRole('button', { name: 'Start timer for Finalize API documentation' }),
    );
    await waitFor(() => {
      expect(apiClient.startTimer).toHaveBeenCalledWith({ taskId: 'task-1' });
    });
  });

  it('populates title and description from AI suggestion before saving', async () => {
    vi.mocked(apiClient.suggestTaskDetails).mockResolvedValue({
      rawInput: 'follow up with designer',
      suggestedTitle: 'Follow up with UI Designer',
      suggestedDescription: 'Send a Slack message to confirm wireframe delivery status.',
    });
    vi.mocked(apiClient.createTask).mockResolvedValue({
      ...SAMPLE_TASK,
      id: 'task-ai',
      title: 'Follow up with UI Designer',
      description: 'Send a Slack message to confirm wireframe delivery status.',
      rawInput: 'follow up with designer',
    });

    renderTasksPage();
    await screen.findByText('Finalize API documentation');

    fireEvent.click(screen.getByRole('button', { name: 'New Task' }));
    fireEvent.change(screen.getByLabelText('Quick task idea for AI'), {
      target: { value: 'follow up with designer' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Refine with AI' }));

    await waitFor(() => {
      expect(screen.getByDisplayValue('Follow up with UI Designer')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Create Task' }));

    await waitFor(() => {
      expect(apiClient.createTask).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Follow up with UI Designer',
          description: 'Send a Slack message to confirm wireframe delivery status.',
          rawInput: 'follow up with designer',
        }),
      );
    });
  });
});

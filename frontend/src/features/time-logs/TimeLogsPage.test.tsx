import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as apiClient from '../../lib/api-client';
import type { TimeLogDto } from '../../types/api';
import { TimeLogsPage } from './TimeLogsPage';

vi.mock('../../lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('../../lib/api-client')>(
    '../../lib/api-client',
  );
  return {
    ...actual,
    fetchTasks: vi.fn(),
    fetchTimeLogs: vi.fn(),
    updateTimeLog: vi.fn(),
    deleteTimeLog: vi.fn(),
  };
});

const SAMPLE_LOG: TimeLogDto = {
  id: 'log-1',
  userId: 'user-1',
  taskId: 'task-1',
  taskTitle: 'Implement time logs UI',
  isTaskDeleted: false,
  startedAt: '2026-12-01T09:00:00.000Z',
  endedAt: '2026-12-01T09:30:00.000Z',
  durationSeconds: 1800,
  notes: 'Completed filter bar',
  createdAt: '2026-12-01T09:00:00.000Z',
  updatedAt: '2026-12-01T09:30:00.000Z',
};

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <TimeLogsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('TimeLogsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiClient.fetchTasks).mockResolvedValue({
      items: [],
      meta: { page: 1, limit: 100, total: 0, totalPages: 1 },
    });
    vi.mocked(apiClient.fetchTimeLogs).mockResolvedValue({
      items: [SAMPLE_LOG],
      meta: { page: 1, limit: 15, total: 1, totalPages: 1 },
    });
  });

  it('renders time logs with formatted duration and notes', async () => {
    renderPage();

    expect(await screen.findByText('Implement time logs UI')).toBeInTheDocument();
    expect(screen.getByText('00:30:00')).toBeInTheDocument();
    expect(screen.getByText('Completed filter bar')).toBeInTheDocument();
  });

  it('edits and deletes a completed time log', async () => {
    vi.mocked(apiClient.updateTimeLog).mockResolvedValue({
      ...SAMPLE_LOG,
      notes: 'Updated note',
    });
    vi.mocked(apiClient.deleteTimeLog).mockResolvedValue(undefined);

    renderPage();
    await screen.findByText('Implement time logs UI');

    fireEvent.click(screen.getByRole('button', { name: 'Edit time log for Implement time logs UI' }));
    fireEvent.change(screen.getByLabelText('Session notes (optional)'), {
      target: { value: 'Updated note' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Time Log' }));

    await waitFor(() => {
      expect(apiClient.updateTimeLog).toHaveBeenCalledWith(
        'log-1',
        expect.objectContaining({ notes: 'Updated note' }),
      );
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Delete time log for Implement time logs UI' }),
    );
    expect(screen.getByRole('heading', { name: 'Delete time log?' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Delete Time Log' }));

    await waitFor(() => {
      expect(apiClient.deleteTimeLog).toHaveBeenCalledWith('log-1');
    });
  });
});

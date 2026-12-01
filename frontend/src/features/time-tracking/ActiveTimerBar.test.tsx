import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as apiClient from '../../lib/api-client';
import { ActiveTimerBar } from './ActiveTimerBar';

vi.mock('../../lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('../../lib/api-client')>(
    '../../lib/api-client',
  );
  return {
    ...actual,
    fetchActiveTimer: vi.fn(),
    stopTimer: vi.fn(),
  };
});

function renderBar() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ActiveTimerBar />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ActiveTimerBar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows idle state when no timer is active', async () => {
    vi.mocked(apiClient.fetchActiveTimer).mockResolvedValue(null);
    renderBar();

    expect(await screen.findByText('No active timer')).toBeInTheDocument();
  });

  it('restores live elapsed HH:MM:SS from startedAt and stops active timer on click', async () => {
    const startedAt = new Date(Date.now() - 65_000).toISOString();
    vi.mocked(apiClient.fetchActiveTimer).mockResolvedValue({
      id: 'log-1',
      taskId: 'task-1',
      taskTitle: 'Implement time tracking',
      startedAt,
      elapsedSeconds: 65,
      notes: null,
    });
    vi.mocked(apiClient.stopTimer).mockResolvedValue({
      id: 'log-1',
      taskId: 'task-1',
      taskTitle: 'Implement time tracking',
      startedAt,
      endedAt: new Date().toISOString(),
      durationSeconds: 65,
      notes: null,
      taskTotalTrackedSeconds: 65,
    });

    renderBar();

    expect(await screen.findByText('Implement time tracking')).toBeInTheDocument();
    expect(screen.getByTestId('active-timer-elapsed').textContent).toMatch(/^00:01:0[56]$/);

    fireEvent.click(screen.getByRole('button', { name: 'Stop active timer' }));
    await waitFor(() => {
      expect(apiClient.stopTimer).toHaveBeenCalledWith({});
    });
  });
});

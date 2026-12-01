import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as apiClient from '../../lib/api-client';
import { AnalyticsPage } from './AnalyticsPage';

vi.mock('../../lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('../../lib/api-client')>(
    '../../lib/api-client',
  );
  return {
    ...actual,
    fetchWeeklyAnalytics: vi.fn(),
    fetchProductivityAnalytics: vi.fn(),
  };
});

function renderAnalytics() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <AnalyticsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('AnalyticsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiClient.fetchWeeklyAnalytics).mockResolvedValue({
      weekStart: '2026-11-30',
      weekEnd: '2026-12-06',
      timezone: 'Asia/Kolkata',
      totalTrackedSeconds: 10800,
      averageDailySeconds: 1543,
      completedTasksCount: 3,
      dailyBreakdown: [
        { date: '2026-11-30', dayLabel: 'Mon', trackedSeconds: 3600, sessionsCount: 1, completedTasksCount: 1 },
        { date: '2026-12-01', dayLabel: 'Tue', trackedSeconds: 7200, sessionsCount: 2, completedTasksCount: 2 },
        { date: '2026-12-02', dayLabel: 'Wed', trackedSeconds: 0, sessionsCount: 0, completedTasksCount: 0 },
        { date: '2026-12-03', dayLabel: 'Thu', trackedSeconds: 0, sessionsCount: 0, completedTasksCount: 0 },
        { date: '2026-12-04', dayLabel: 'Fri', trackedSeconds: 0, sessionsCount: 0, completedTasksCount: 0 },
        { date: '2026-12-05', dayLabel: 'Sat', trackedSeconds: 0, sessionsCount: 0, completedTasksCount: 0 },
        { date: '2026-12-06', dayLabel: 'Sun', trackedSeconds: 0, sessionsCount: 0, completedTasksCount: 0 },
      ],
    });
    vi.mocked(apiClient.fetchProductivityAnalytics).mockResolvedValue({
      range: '7d',
      timezone: 'Asia/Kolkata',
      totalTrackedSeconds: 10800,
      byTask: [
        {
          taskId: 'task-1',
          title: 'Build Analytics View',
          isTaskDeleted: false,
          trackedSeconds: 7200,
          percentage: 66.7,
        },
        {
          taskId: 'task-2',
          title: 'Write API tests',
          isTaskDeleted: false,
          trackedSeconds: 3600,
          percentage: 33.3,
        },
      ],
      byPriority: {
        LOW: 0,
        MEDIUM: 3600,
        HIGH: 7200,
      },
    });
  });

  it('renders weekly summary metrics, task breakdown, and toggles 7d/30d range', async () => {
    renderAnalytics();

    expect(await screen.findByText('3h')).toBeInTheDocument();
    expect(screen.getByText('2026-11-30 – 2026-12-06')).toBeInTheDocument();
    expect(screen.getByText('Build Analytics View')).toBeInTheDocument();
    expect(screen.getByText('2h (66.7%)')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '30 days' }));
    await waitFor(() => {
      expect(apiClient.fetchProductivityAnalytics).toHaveBeenCalledWith('30d');
    });
  });
});

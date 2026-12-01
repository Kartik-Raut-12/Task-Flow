import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as apiClient from '../../lib/api-client';
import { AuthContext, type AuthContextValue } from '../auth/auth-context';
import { DashboardPage } from './DashboardPage';

vi.mock('../../lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('../../lib/api-client')>(
    '../../lib/api-client',
  );
  return {
    ...actual,
    fetchDailyDashboard: vi.fn(),
  };
});

const MOCK_AUTH: AuthContextValue = {
  user: { id: 'user-1', email: 'alice@example.com' } as AuthContextValue['user'],
  session: null,
  profile: {
    id: 'user-1',
    email: 'alice@example.com',
    name: 'Alice',
    avatarUrl: null,
    settings: {
      timezone: 'Asia/Kolkata',
      dailyGoalMinutes: 120,
      weekStartsOn: 1,
      inAppReminders: true,
    },
    createdAt: '2026-12-01T00:00:00.000Z',
  },
  isLoading: false,
  isConfigured: true,
  signIn: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
};

describe('DashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiClient.fetchDailyDashboard).mockResolvedValue({
      date: '2026-12-01',
      timezone: 'Asia/Kolkata',
      totalTrackedSeconds: 3600,
      dailyGoalMinutes: 120,
      taskCounts: {
        pending: 2,
        inProgress: 1,
        completedToday: 1,
        totalCompleted: 5,
      },
      tasksWorkedOn: [
        {
          taskId: 'task-1',
          title: 'Build Daily Dashboard',
          status: 'IN_PROGRESS',
          isTaskDeleted: false,
          trackedSecondsToday: 3600,
          sessionsCount: 2,
        },
      ],
      completedTasksToday: [
        {
          taskId: 'task-2',
          title: 'Deploy database migration',
          completedAt: '2026-12-01T08:00:00.000Z',
        },
      ],
      recentActivity: [
        {
          timeLogId: 'log-1',
          taskId: 'task-1',
          taskTitle: 'Build Daily Dashboard',
          isTaskDeleted: false,
          startedAt: '2026-12-01T09:00:00.000Z',
          endedAt: '2026-12-01T10:00:00.000Z',
          clippedSecondsToday: 3600,
          notes: null,
        },
      ],
    });
  });

  it('renders daily tracked total, goal percentage, task counts, and worked-on tasks', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <AuthContext.Provider value={MOCK_AUTH}>
            <DashboardPage />
          </AuthContext.Provider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('1h')).toBeInTheDocument();
    expect(screen.getByText('50% of 120m daily goal')).toBeInTheDocument();
    expect(screen.getAllByText('Build Daily Dashboard').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Deploy database migration')).toBeInTheDocument();
    expect(screen.getByText('5 total completed')).toBeInTheDocument();
  });
});

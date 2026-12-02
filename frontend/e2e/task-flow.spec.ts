import { expect, test } from '@playwright/test';

test('complete task-flow user journey: login, create task, start/reload/stop timer, logs, daily summary, logout', async ({
  page,
}) => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const userEmail = 'e2e@taskflow.test';
  let isSignedIn = false;

  const tasks: Array<{
    id: string;
    userId: string;
    title: string;
    description: string | null;
    rawInput: string | null;
    status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';
    priority: 'LOW' | 'MEDIUM' | 'HIGH';
    dueDate: string | null;
    completedAt: string | null;
    createdAt: string;
    updatedAt: string;
    totalTrackedSeconds: number;
    isTracking: boolean;
  }> = [];

  const logs: Array<{
    id: string;
    userId: string;
    taskId: string;
    taskTitle: string;
    isTaskDeleted: boolean;
    startedAt: string;
    endedAt: string | null;
    durationSeconds: number | null;
    notes: string | null;
    createdAt: string;
    updatedAt: string;
  }> = [];

  let activeTimer: {
    id: string;
    taskId: string;
    taskTitle: string;
    startedAt: string;
    elapsedSeconds: number;
    notes: string | null;
  } | null = null;

  // Mock Supabase Auth endpoints so E2E works deterministically offline & in CI
  await page.route('**/auth/v1/**', async (route) => {
    const url = route.request().url();
    const method = route.request().method();

    if (url.includes('/token') && method === 'POST') {
      isSignedIn = true;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          access_token: 'mock-access-token',
          token_type: 'bearer',
          expires_in: 3600,
          refresh_token: 'mock-refresh-token',
          user: {
            id: userId,
            aud: 'authenticated',
            role: 'authenticated',
            email: userEmail,
            user_metadata: { full_name: 'E2E Tester' },
          },
        }),
      });
      return;
    }

    if (url.includes('/logout')) {
      isSignedIn = false;
      await route.fulfill({ status: 204, body: '' });
      return;
    }

    if (url.includes('/user')) {
      if (!isSignedIn) {
        await route.fulfill({ status: 401, body: JSON.stringify({ message: 'Unauthorized' }) });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: userId,
          email: userEmail,
          user_metadata: { full_name: 'E2E Tester' },
        }),
      });
      return;
    }

    await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });

  // Mock Task-Flow /api/v1 backend statefully
  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.replace(/^.*\/api\/v1/, '');
    const method = req.method();

    if (path === '/users/me') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            id: userId,
            email: userEmail,
            name: 'E2E Tester',
            avatarUrl: null,
            settings: {
              timezone: 'UTC',
              dailyGoalMinutes: 240,
              weekStartsOn: 1,
              inAppReminders: true,
            },
            createdAt: new Date().toISOString(),
          },
        }),
      });
      return;
    }

    if (path === '/notifications') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: { notifications: [], unreadCount: 0 },
          meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
        }),
      });
      return;
    }

    if (path === '/tasks' && method === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: tasks,
          meta: { page: 1, limit: 10, total: tasks.length, totalPages: 1 },
        }),
      });
      return;
    }

    if (path === '/tasks' && method === 'POST') {
      const body = req.postDataJSON() as { title: string; priority?: 'LOW' | 'MEDIUM' | 'HIGH' };
      const now = new Date().toISOString();
      const created = {
        id: `task-${tasks.length + 1}`,
        userId,
        title: body.title,
        description: null,
        rawInput: null,
        status: 'PENDING' as const,
        priority: body.priority ?? ('MEDIUM' as const),
        dueDate: null,
        completedAt: null,
        createdAt: now,
        updatedAt: now,
        totalTrackedSeconds: 0,
        isTracking: false,
      };
      tasks.unshift(created);
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: created }),
      });
      return;
    }

    if (path === '/time-tracking/active' && method === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: activeTimer }),
      });
      return;
    }

    if (path === '/time-tracking/start' && method === 'POST') {
      const body = req.postDataJSON() as { taskId: string };
      const task = tasks.find((t) => t.id === body.taskId)!;
      task.status = 'IN_PROGRESS';
      task.isTracking = true;
      const startedAt = new Date(Date.now() - 5000).toISOString();
      activeTimer = {
        id: `log-${logs.length + 1}`,
        taskId: task.id,
        taskTitle: task.title,
        startedAt,
        elapsedSeconds: 5,
        notes: null,
      };
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            id: activeTimer.id,
            taskId: task.id,
            taskTitle: task.title,
            startedAt,
            endedAt: null,
            notes: null,
          },
        }),
      });
      return;
    }

    if (path === '/time-tracking/stop' && method === 'POST') {
      const current = activeTimer!;
      const task = tasks.find((t) => t.id === current.taskId)!;
      task.isTracking = false;
      task.totalTrackedSeconds += 5;
      const endedAt = new Date().toISOString();
      logs.unshift({
        id: current.id,
        userId,
        taskId: task.id,
        taskTitle: task.title,
        isTaskDeleted: false,
        startedAt: current.startedAt,
        endedAt,
        durationSeconds: 5,
        notes: null,
        createdAt: current.startedAt,
        updatedAt: endedAt,
      });
      activeTimer = null;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            id: current.id,
            taskId: task.id,
            taskTitle: task.title,
            startedAt: current.startedAt,
            endedAt,
            durationSeconds: 5,
            notes: null,
            taskTotalTrackedSeconds: task.totalTrackedSeconds,
          },
        }),
      });
      return;
    }

    if (path === '/time-logs' && method === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: logs,
          meta: { page: 1, limit: 15, total: logs.length, totalPages: 1 },
        }),
      });
      return;
    }

    if (path === '/dashboard/daily' && method === 'GET') {
      const totalTrackedSeconds = logs.reduce((sum, l) => sum + (l.durationSeconds ?? 0), 0);
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            date: '2026-12-01',
            timezone: 'UTC',
            totalTrackedSeconds,
            dailyGoalMinutes: 240,
            taskCounts: {
              pending: tasks.filter((t) => t.status === 'PENDING').length,
              inProgress: tasks.filter((t) => t.status === 'IN_PROGRESS').length,
              completedToday: 0,
              totalCompleted: 0,
            },
            tasksWorkedOn: logs.map((l) => ({
              taskId: l.taskId,
              title: l.taskTitle,
              status: 'IN_PROGRESS',
              isTaskDeleted: false,
              trackedSecondsToday: l.durationSeconds ?? 0,
              sessionsCount: 1,
            })),
            completedTasksToday: [],
            recentActivity: logs.map((l) => ({
              timeLogId: l.id,
              taskId: l.taskId,
              taskTitle: l.taskTitle,
              isTaskDeleted: false,
              startedAt: l.startedAt,
              endedAt: l.endedAt,
              clippedSecondsToday: l.durationSeconds ?? 0,
              notes: null,
            })),
          },
        }),
      });
      return;
    }

    await route.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true,"data":{}}' });
  });

  // 1. Visit public landing page and navigate to Login
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Take Control of Your Time/i })).toBeVisible();
  await page.getByRole('link', { name: 'Log In' }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel('Email').fill(userEmail);
  await page.getByLabel('Password').fill('password123');
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page.getByRole('heading', { name: 'Daily Dashboard' })).toBeVisible();

  // 2. Navigate to Tasks and create a task
  await page.getByRole('link', { name: 'Tasks', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Tasks', exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'New Task' }).click();
  await page.getByLabel('Title').fill('E2E Tracked Task');
  await page.getByRole('dialog').getByRole('button', { name: 'Create Task' }).click();
  await expect(page.getByText('E2E Tracked Task').first()).toBeVisible();

  // 3. Start timer and reload browser — active timer must persist
  await page.getByRole('button', { name: 'Start timer for E2E Tracked Task' }).click();
  await expect(page.getByTestId('active-timer-bar')).toBeVisible();

  await page.reload();
  await expect(page.getByTestId('active-timer-bar')).toBeVisible();
  await expect(page.getByTestId('active-timer-elapsed')).toBeVisible();

  // 4. Stop timer
  await page.getByRole('button', { name: 'Stop active timer' }).click();
  await expect(page.getByText('No active timer')).toBeVisible();

  // 5. View Time Logs
  await page.getByRole('link', { name: 'Time Logs', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Time Logs', exact: true })).toBeVisible();
  await expect(page.locator('span', { hasText: 'E2E Tracked Task' }).first()).toBeVisible();

  // 6. Check Daily Summary
  await page.getByRole('link', { name: 'Dashboard', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Daily Dashboard', exact: true })).toBeVisible();
  await expect(page.getByText('E2E Tracked Task').first()).toBeVisible();

  // 7. Logout
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in to Task-Flow' })).toBeVisible();
});

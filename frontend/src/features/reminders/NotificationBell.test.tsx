import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as apiClient from '../../lib/api-client';
import { NotificationBell } from './NotificationBell';

vi.mock('../../lib/api-client', async () => {
  const actual = await vi.importActual<typeof import('../../lib/api-client')>(
    '../../lib/api-client',
  );
  return {
    ...actual,
    fetchNotifications: vi.fn(),
    markNotificationRead: vi.fn(),
    markAllNotificationsRead: vi.fn(),
  };
});

function renderBell() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <NotificationBell />
    </QueryClientProvider>,
  );
}

describe('NotificationBell', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiClient.fetchNotifications).mockResolvedValue({
      unreadCount: 1,
      notifications: [
        {
          id: 'notif-1',
          userId: 'user-1',
          reminderId: 'rem-1',
          type: 'REMINDER_DUE',
          title: 'Reminder: Submit report',
          body: 'Send before 5 PM',
          isRead: false,
          readAt: null,
          createdAt: '2026-12-01T10:00:00.000Z',
        },
      ],
      meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });
    vi.mocked(apiClient.markNotificationRead).mockResolvedValue(undefined);
    vi.mocked(apiClient.markAllNotificationsRead).mockResolvedValue({ updatedCount: 1 });
  });

  it('displays unread badge, opens popover, and marks notifications read', async () => {
    renderBell();

    expect(await screen.findByTestId('notification-unread-badge')).toHaveTextContent('1');

    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    expect(screen.getByText('Reminder: Submit report')).toBeInTheDocument();
    await waitFor(() => {
      expect(apiClient.fetchNotifications).toHaveBeenCalledTimes(2);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Mark "Reminder: Submit report" as read' }));
    await waitFor(() => {
      expect(apiClient.markNotificationRead).toHaveBeenCalledWith('notif-1');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Mark all read' }));
    await waitFor(() => {
      expect(apiClient.markAllNotificationsRead).toHaveBeenCalled();
    });
  });

  it('paginates notifications inside the popover when totalPages > 1', async () => {
    vi.mocked(apiClient.fetchNotifications).mockResolvedValue({
      unreadCount: 1,
      notifications: [
        {
          id: 'notif-1',
          userId: 'user-1',
          reminderId: 'rem-1',
          type: 'REMINDER_DUE',
          title: 'Reminder: Submit report',
          body: 'Send before 5 PM',
          isRead: false,
          readAt: null,
          createdAt: '2026-12-01T10:00:00.000Z',
        },
      ],
      meta: { page: 1, limit: 10, total: 15, totalPages: 2 },
    });

    renderBell();
    expect(await screen.findByTestId('notification-unread-badge')).toHaveTextContent('1');

    fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    expect(await screen.findByText('Page 1 of 2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => {
      expect(apiClient.fetchNotifications).toHaveBeenCalledWith({ page: 2, limit: 10 });
    });
  });
});

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import App from './App';
import { AuthContext, type AuthContextValue } from './features/auth/auth-context';
import { AuthProvider } from './features/auth/AuthContext';

function makeMockAuth(): AuthContextValue {
  return {
    user: { id: 'user-1', email: 'alice@example.com' } as AuthContextValue['user'],
    session: null,
    profile: {
      id: 'user-1',
      email: 'alice@example.com',
      name: 'Alice',
      avatarUrl: null,
      settings: {
        timezone: 'Asia/Kolkata',
        dailyGoalMinutes: 240,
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
}

describe('App routing, auth guards, and AppShell navigation', () => {
  it('renders public LandingPage at / for unauthenticated visitors', async () => {
    const testQueryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={testQueryClient}>
        <MemoryRouter initialEntries={['/']}>
          <AuthProvider>
            <App />
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByRole('heading', { name: /Take Control of Your Time/i }),
    ).toBeInTheDocument();
  });

  it('redirects unauthenticated visitors from /dashboard to /login', async () => {
    const testQueryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={testQueryClient}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <AuthProvider>
            <App />
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByRole('heading', { name: 'Sign in to Task-Flow' }),
    ).toBeInTheDocument();
  });

  it('renders the signup page on /signup', async () => {
    const testQueryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={testQueryClient}>
        <MemoryRouter initialEntries={['/signup']}>
          <AuthProvider>
            <App />
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByRole('heading', { name: 'Create your account' }),
    ).toBeInTheDocument();
  });

  it('navigates across Dashboard, Tasks, Time Logs, Analytics, and Settings inside AppShell', () => {
    const testQueryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={testQueryClient}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <AuthContext.Provider value={makeMockAuth()}>
            <App />
          </AuthContext.Provider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByRole('heading', { name: 'Daily Dashboard' })).toBeInTheDocument();
    expect(screen.getByText(/Welcome back, Alice/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'Tasks' }));
    expect(screen.getByRole('heading', { name: 'Tasks' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'Time Logs' }));
    expect(screen.getByRole('heading', { name: 'Time Logs' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'Analytics' }));
    expect(screen.getByRole('heading', { name: 'Analytics' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'Settings' }));
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    expect(screen.getByDisplayValue('Alice')).toBeInTheDocument();
  });

  it('opens and closes the mobile navigation drawer', () => {
    const testQueryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={testQueryClient}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <AuthContext.Provider value={makeMockAuth()}>
            <App />
          </AuthContext.Provider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.queryByRole('button', { name: 'Close navigation' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Open navigation' }));
    expect(screen.getByRole('button', { name: 'Close navigation' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Close navigation' }));
    expect(screen.queryByRole('button', { name: 'Close navigation' })).not.toBeInTheDocument();
  });
});

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import App from './App';
import { AuthContext, type AuthContextValue } from './features/auth/auth-context';
import { AuthProvider } from './features/auth/AuthContext';

describe('App routing & auth guards', () => {
  it('redirects unauthenticated visitors from / to /login', () => {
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

    expect(screen.getByRole('heading', { name: 'Sign in to Task-Flow' })).toBeInTheDocument();
  });

  it('renders the signup page on /signup', () => {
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

    expect(screen.getByRole('heading', { name: 'Create your account' })).toBeInTheDocument();
  });

  it('renders protected home view for an authenticated user', () => {
    const testQueryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const mockAuth: AuthContextValue = {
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

    render(
      <QueryClientProvider client={testQueryClient}>
        <MemoryRouter initialEntries={['/']}>
          <AuthContext.Provider value={mockAuth}>
            <App />
          </AuthContext.Provider>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByRole('heading', { name: 'Task-Flow' })).toBeInTheDocument();
    expect(screen.getByText(/Signed in as Alice/)).toBeInTheDocument();
    expect(screen.getByText('Asia/Kolkata')).toBeInTheDocument();
  });
});

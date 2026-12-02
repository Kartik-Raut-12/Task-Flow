import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from './AuthContext';
import { SignupPage } from './SignupPage';

const { signUpMock, getSessionMock, onAuthStateChangeMock } = vi.hoisted(() => ({
  signUpMock: vi.fn(),
  getSessionMock: vi.fn(),
  onAuthStateChangeMock: vi.fn(),
}));

vi.mock('../../lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: {
    auth: {
      getSession: getSessionMock,
      onAuthStateChange: onAuthStateChangeMock,
      signInWithPassword: vi.fn(),
      signUp: signUpMock,
      signOut: vi.fn(),
    },
  },
}));

function renderSignupFlow() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/signup']}>
        <AuthProvider>
          <SignupPage />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function fillAndSubmitSignup(name: string, email: string, password: string) {
  fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: name } });
  fireEvent.change(screen.getByLabelText(/^email$/i), { target: { value: email } });
  fireEvent.change(screen.getByLabelText(/password/i), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: /create account/i }));
}

describe('Signup duplicate email protection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getSessionMock.mockResolvedValue({ data: { session: null } });
    onAuthStateChangeMock.mockReturnValue({
      data: { subscription: { unsubscribe: vi.fn() } },
    });
  });

  it('rejects duplicate confirmed email when Supabase returns empty identities', async () => {
    signUpMock.mockResolvedValue({
      data: {
        user: {
          id: 'existing-user-id',
          email: 'existing@example.com',
          identities: [],
          created_at: '2026-12-01T10:00:00Z',
        },
        session: null,
      },
      error: null,
    });

    renderSignupFlow();
    fillAndSubmitSignup('Alex Morgan', 'Existing@Example.COM', 'password123');

    expect(
      await screen.findByText('An account with this email already exists. Please sign in instead.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Account created!')).not.toBeInTheDocument();
    expect(signUpMock).toHaveBeenCalledWith({
      email: 'existing@example.com',
      password: 'password123',
      options: {
        data: { full_name: 'Alex Morgan' },
      },
    });
  });

  it('rejects repeat signup on an existing unconfirmed account', async () => {
    signUpMock.mockResolvedValue({
      data: {
        user: {
          id: 'unconfirmed-user-id',
          email: 'pending@example.com',
          identities: [{ id: 'identity-1' }],
          created_at: '2026-12-01T10:00:00Z',
          confirmation_sent_at: '2026-12-01T10:05:00Z',
        },
        session: null,
      },
      error: null,
    });

    renderSignupFlow();
    fillAndSubmitSignup('Alex Morgan', 'pending@example.com', 'password123');

    expect(
      await screen.findByText(
        'An account with this email already exists and is awaiting confirmation. Please check your inbox or sign in.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText('Account created!')).not.toBeInTheDocument();
  });

  it('shows friendly error when Supabase returns user_already_exists error', async () => {
    signUpMock.mockResolvedValue({
      data: { user: null, session: null },
      error: { code: 'user_already_exists', message: 'User already registered' },
    });

    renderSignupFlow();
    fillAndSubmitSignup('Alex Morgan', 'taken@example.com', 'password123');

    expect(
      await screen.findByText('An account with this email already exists. Please sign in instead.'),
    ).toBeInTheDocument();
  });

  it('allows genuinely new signup requiring email confirmation', async () => {
    signUpMock.mockResolvedValue({
      data: {
        user: {
          id: 'brand-new-id',
          email: 'newuser@example.com',
          identities: [{ id: 'identity-1' }],
          created_at: '2026-12-02T10:00:00.000Z',
          confirmation_sent_at: '2026-12-02T10:00:00.400Z',
        },
        session: null,
      },
      error: null,
    });

    renderSignupFlow();
    fillAndSubmitSignup('New User', 'newuser@example.com', 'password123');

    await waitFor(() => {
      expect(screen.getByText('Account created!')).toBeInTheDocument();
    });
  });
});

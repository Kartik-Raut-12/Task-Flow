import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '../auth/auth-context';
import { LandingPage } from './LandingPage';

function makeAuth(isAuthenticated: boolean): AuthContextValue {
  return {
    user: isAuthenticated
      ? ({ id: 'user-1', email: 'alice@example.com' } as AuthContextValue['user'])
      : null,
    session: null,
    profile: null,
    isLoading: false,
    isConfigured: true,
    signIn: vi.fn(),
    signUp: vi.fn(),
    signOut: vi.fn(),
  };
}

function renderLanding(isAuthenticated = false) {
  return render(
    <AuthContext.Provider value={makeAuth(isAuthenticated)}>
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('LandingPage', () => {
  it('renders all sections, navigation links, auth CTAs, and interactive FAQ accordion', () => {
    renderLanding(false);

    // Navbar & Hero
    expect(screen.getByRole('link', { name: 'Log In' })).toHaveAttribute('href', '/login');
    expect(screen.getAllByRole('link', { name: /Get Started/i })[0]).toHaveAttribute(
      'href',
      '/signup',
    );
    expect(
      screen.getByRole('heading', { name: /Take Control of Your Time/i }),
    ).toBeInTheDocument();

    // 6 Feature cards
    expect(screen.getByText('Smart Task Management')).toBeInTheDocument();
    expect(screen.getByText('Real-Time Time Tracking')).toBeInTheDocument();
    expect(screen.getByText('AI-Powered Task Suggestions')).toBeInTheDocument();
    expect(screen.getByText('Daily Productivity Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Productivity Analytics')).toBeInTheDocument();
    expect(screen.getByText('Task Reminders')).toBeInTheDocument();

    // How It Works
    expect(screen.getByText('Create Your Tasks.')).toBeInTheDocument();
    expect(screen.getByText('Start Tracking.')).toBeInTheDocument();
    expect(screen.getByText('Understand Your Productivity.')).toBeInTheDocument();

    // Interactive FAQ accordion
    const secondQuestion = screen.getByRole('button', {
      name: 'Can I track time on individual tasks?',
    });
    expect(secondQuestion).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(secondQuestion);
    expect(secondQuestion).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/enforces one active timer at a time/i)).toBeInTheDocument();

    // Final CTA
    expect(screen.getByRole('heading', { name: 'Make Every Minute Count.' })).toBeInTheDocument();
  });

  it('shows Go to Dashboard link in navbar when user is already authenticated', () => {
    renderLanding(true);
    expect(screen.getByRole('link', { name: 'Go to Dashboard' })).toHaveAttribute(
      'href',
      '/dashboard',
    );
  });
});

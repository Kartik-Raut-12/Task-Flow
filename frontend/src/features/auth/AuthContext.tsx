import type { Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { fetchMyProfile } from '../../lib/api-client';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { AuthContext, type AuthContextValue } from './auth-context';

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(isSupabaseConfigured);

  useEffect(() => {
    if (!supabase) {
      setIsInitializing(false);
      return;
    }

    let isMounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!isMounted) return;
        setSession(data.session ?? null);
        setIsInitializing(false);
      })
      .catch(() => {
        if (!isMounted) return;
        setSession(null);
        setIsInitializing(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (!nextSession) {
        queryClient.clear();
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [queryClient]);

  const user = session?.user ?? null;

  const { data: profile = null, isLoading: isProfileLoading } = useQuery({
    queryKey: ['users', 'me', user?.id],
    queryFn: fetchMyProfile,
    enabled: Boolean(session?.access_token),
    retry: false,
  });

  async function signIn(email: string, password: string): Promise<void> {
    if (!supabase) {
      throw new Error('Supabase Auth is not configured');
    }
    const normalizedEmail = email.trim().toLowerCase();
    const { error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });
    if (error) {
      throw error;
    }
  }

  async function signUp(params: {
    email: string;
    password: string;
    name?: string;
  }): Promise<{ needsEmailConfirmation: boolean }> {
    if (!supabase) {
      throw new Error('Supabase Auth is not configured');
    }
    const normalizedEmail = params.email.trim().toLowerCase();
    const { data, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password: params.password,
      options: {
        data: params.name ? { full_name: params.name } : undefined,
      },
    });
    if (error) {
      if (
        error.code === 'user_already_exists' ||
        /already registered|already exists/i.test(error.message)
      ) {
        throw new Error('An account with this email already exists. Please sign in instead.');
      }
      throw error;
    }

    // Supabase masks duplicate confirmed signups with an obfuscated user (identities: [])
    if (Array.isArray(data.user?.identities) && data.user.identities.length === 0) {
      throw new Error('An account with this email already exists. Please sign in instead.');
    }

    // If an unconfirmed user re-submits signup later, Supabase reuses the record without a session
    if (!data.session && data.user?.created_at && data.user?.confirmation_sent_at) {
      const createdAtMs = Date.parse(data.user.created_at);
      const confirmationSentMs = Date.parse(data.user.confirmation_sent_at);
      if (
        Number.isFinite(createdAtMs) &&
        Number.isFinite(confirmationSentMs) &&
        confirmationSentMs - createdAtMs > 5000
      ) {
        throw new Error(
          'An account with this email already exists and is awaiting confirmation. Please check your inbox or sign in.',
        );
      }
    }

    return { needsEmailConfirmation: !data.session };
  }

  async function signOut(): Promise<void> {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    queryClient.clear();
    if (error) {
      throw error;
    }
  }

  const value: AuthContextValue = {
    user,
    session,
    profile,
    isLoading: isInitializing || (Boolean(session) && isProfileLoading),
    isConfigured: isSupabaseConfigured,
    signIn,
    signUp,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

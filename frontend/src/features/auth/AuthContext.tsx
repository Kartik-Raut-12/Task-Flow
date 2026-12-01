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
    const { error } = await supabase.auth.signInWithPassword({ email, password });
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
    const { data, error } = await supabase.auth.signUp({
      email: params.email,
      password: params.password,
      options: {
        data: params.name ? { full_name: params.name } : undefined,
      },
    });
    if (error) {
      throw error;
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

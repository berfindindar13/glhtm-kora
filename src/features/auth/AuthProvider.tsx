import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import type { ProfileRow } from '../../lib/database.types';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import {
  AuthContext,
  type AuthActionResult,
  type AuthContextValue,
  type SignUpInput,
} from './authContext';

interface AuthProviderProps {
  children: ReactNode;
}

async function fetchProfile(userId: string): Promise<ProfileRow | null> {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('profiles')
    .select('id, display_name, role, preferred_language, created_at')
    .eq('id', userId)
    .maybeSingle<ProfileRow>();

  if (error) {
    console.error('Failed to fetch user profile:', error.message);
    return null;
  }

  return data;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);

  const loadSessionAndProfile = useCallback(async (nextSession: Session | null) => {
    setSession(nextSession);
    if (!nextSession?.user) {
      setProfile(null);
      setLoading(false);
      return;
    }

    const userProfile = await fetchProfile(nextSession.user.id);
    setProfile(userProfile);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let active = true;

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        console.error('Failed to load initial session:', error.message);
        setSession(null);
        setProfile(null);
        setLoading(false);
        return;
      }
      void loadSessionAndProfile(data.session);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (!active) return;
        void loadSessionAndProfile(nextSession);
      },
    );

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, [loadSessionAndProfile]);

  const refreshProfile = useCallback(async () => {
    if (!session?.user) {
      setProfile(null);
      return;
    }
    const userProfile = await fetchProfile(session.user.id);
    setProfile(userProfile);
  }, [session?.user]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      if (!supabase) {
        return { error: 'SUPABASE_NOT_CONFIGURED' };
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        return { error: error.message };
      }

      if (data.session) {
        await loadSessionAndProfile(data.session);
      }

      return { error: null };
    },
    [loadSessionAndProfile],
  );

  const signUp = useCallback(
    async (input: SignUpInput): Promise<AuthActionResult> => {
      if (!supabase) {
        return { error: 'SUPABASE_NOT_CONFIGURED' };
      }

      const { data, error } = await supabase.auth.signUp({
        email: input.email.trim(),
        password: input.password,
        options: {
          data: {
            display_name: input.displayName.trim(),
            role: input.role,
            preferred_language: input.preferredLanguage,
          },
        },
      });

      if (error) {
        return { error: error.message };
      }

      if (data.session) {
        await loadSessionAndProfile(data.session);
        return { error: null, needsEmailConfirmation: false };
      }

      return { error: null, needsEmailConfirmation: true };
    },
    [loadSessionAndProfile],
  );

  const signOut = useCallback(async (): Promise<AuthActionResult> => {
    if (!supabase) {
      setSession(null);
      setProfile(null);
      return { error: null };
    }

    const { error } = await supabase.auth.signOut();
    if (error) {
      return { error: error.message };
    }

    setSession(null);
    setProfile(null);
    return { error: null };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      role: profile?.role ?? null,
      loading,
      isConfigured: isSupabaseConfigured,
      signIn,
      signUp,
      signOut,
      refreshProfile,
    }),
    [session, profile, loading, signIn, signUp, signOut, refreshProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

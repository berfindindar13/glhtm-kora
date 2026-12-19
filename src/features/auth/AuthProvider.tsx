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

interface FetchProfileResult {
  profile: ProfileRow | null;
  error: string | null;
  missing: boolean;
}

async function fetchProfile(userId: string): Promise<FetchProfileResult> {
  if (!supabase) {
    return { profile: null, error: null, missing: false };
  }

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, display_name, role, preferred_language, created_at')
      .eq('id', userId)
      .maybeSingle<ProfileRow>();

    if (error) {
      console.error('Failed to fetch user profile:', {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
      });
      const formatted = error.code
        ? `[${error.code}] ${error.message}`
        : error.message;
      return { profile: null, error: formatted, missing: false };
    }

    if (!data) {
      console.warn('No profile row found for signed-in user:', userId);
      return { profile: null, error: null, missing: true };
    }

    return { profile: data, error: null, missing: false };
  } catch (err) {
    console.error('Unexpected error while fetching user profile:', err);
    return {
      profile: null,
      error: err instanceof Error ? err.message : 'Unexpected profile error',
      missing: false,
    };
  }
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileMissing, setProfileMissing] = useState(false);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);

  const loadSessionAndProfile = useCallback(
    async (nextSession: Session | null): Promise<ProfileRow | null> => {
      if (!nextSession?.user) {
        setSession(null);
        setProfile(null);
        setProfileError(null);
        setProfileMissing(false);
        setLoading(false);
        return null;
      }

      setLoading(true);
      setSession(nextSession);

      try {
        const result = await fetchProfile(nextSession.user.id);
        setProfile(result.profile);
        setProfileError(result.error);
        setProfileMissing(result.missing);
        return result.profile;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let active = true;

    void supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          console.error('Failed to load initial session:', error);
          setSession(null);
          setProfile(null);
          setProfileError(null);
          setProfileMissing(false);
          setLoading(false);
          return;
        }
        void loadSessionAndProfile(data.session);
      })
      .catch((err) => {
        if (!active) return;
        console.error('Unexpected error in getSession:', err);
        setSession(null);
        setProfile(null);
        setProfileError(null);
        setProfileMissing(false);
        setLoading(false);
      });

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (!active) return;
        // Defer query outside the auth lock callback to avoid contention.
        window.setTimeout(() => {
          if (active) {
            void loadSessionAndProfile(nextSession);
          }
        }, 0);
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
      setProfileError(null);
      setProfileMissing(false);
      return;
    }
    setLoading(true);
    try {
      const result = await fetchProfile(session.user.id);
      setProfile(result.profile);
      setProfileError(result.error);
      setProfileMissing(result.missing);
    } finally {
      setLoading(false);
    }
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

      let loadedRole = null;
      if (data.session) {
        const loadedProfile = await loadSessionAndProfile(data.session);
        loadedRole = loadedProfile?.role ?? null;
      }

      return { error: null, role: loadedRole };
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
        const loadedProfile = await loadSessionAndProfile(data.session);
        return {
          error: null,
          needsEmailConfirmation: false,
          role: loadedProfile?.role ?? null,
        };
      }

      return { error: null, needsEmailConfirmation: true };
    },
    [loadSessionAndProfile],
  );

  const signOut = useCallback(async (): Promise<AuthActionResult> => {
    if (!supabase) {
      setSession(null);
      setProfile(null);
      setProfileError(null);
      setProfileMissing(false);
      return { error: null };
    }

    const { error } = await supabase.auth.signOut();
    if (error) {
      return { error: error.message };
    }

    setSession(null);
    setProfile(null);
    setProfileError(null);
    setProfileMissing(false);
    return { error: null };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      profileError,
      profileMissing,
      role: profile?.role ?? null,
      loading,
      isConfigured: isSupabaseConfigured,
      signIn,
      signUp,
      signOut,
      refreshProfile,
    }),
    [
      session,
      profile,
      profileError,
      profileMissing,
      loading,
      signIn,
      signUp,
      signOut,
      refreshProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

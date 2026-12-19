import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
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
}

function getFallbackDisplayName(user: User): string {
  const fromMeta = user.user_metadata?.display_name;
  if (typeof fromMeta === 'string' && fromMeta.trim()) {
    return fromMeta.trim();
  }
  const fromEmail = user.email?.split('@')[0]?.trim();
  if (fromEmail) {
    return fromEmail;
  }
  return 'User';
}

async function fetchOrCreateProfile(user: User): Promise<FetchProfileResult> {
  if (!supabase) {
    return { profile: null, error: null };
  }

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, display_name, role, preferred_language, created_at')
      .eq('id', user.id)
      .maybeSingle<ProfileRow>();

    if (error) {
      console.error('Failed to fetch user profile:', error);
      return { profile: null, error: error.message };
    }

    if (data) {
      return { profile: data, error: null };
    }

    // Fallback: if the DB trigger did not create a profile row, try creating
    // a safe 'student' profile client-side.
    console.warn(
      'Profile row missing for signed-in user; attempting client-side fallback insert:',
      user.id,
    );

    const preferredLanguage =
      typeof user.user_metadata?.preferred_language === 'string' &&
      user.user_metadata.preferred_language.trim()
        ? user.user_metadata.preferred_language.trim()
        : 'en';

    const { data: inserted, error: insertError } = await supabase
      .from('profiles')
      .insert({
        id: user.id,
        display_name: getFallbackDisplayName(user),
        role: 'student',
        preferred_language: preferredLanguage,
      })
      .select('id, display_name, role, preferred_language, created_at')
      .single<ProfileRow>();

    if (insertError) {
      console.error('Failed to create fallback user profile:', insertError);
      return { profile: null, error: insertError.message };
    }

    return { profile: inserted, error: null };
  } catch (err) {
    console.error('Unexpected error while loading user profile:', err);
    return {
      profile: null,
      error: err instanceof Error ? err.message : 'Unexpected profile error',
    };
  }
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);

  const loadSessionAndProfile = useCallback(
    async (nextSession: Session | null): Promise<ProfileRow | null> => {
      setSession(nextSession);
      if (!nextSession?.user) {
        setProfile(null);
        setProfileError(null);
        setLoading(false);
        return null;
      }

      try {
        const result = await fetchOrCreateProfile(nextSession.user);
        setProfile(result.profile);
        setProfileError(result.error);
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
        setLoading(false);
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
      setProfileError(null);
      return;
    }
    const result = await fetchOrCreateProfile(session.user);
    setProfile(result.profile);
    setProfileError(result.error);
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
      return { error: null };
    }

    const { error } = await supabase.auth.signOut();
    if (error) {
      return { error: error.message };
    }

    setSession(null);
    setProfile(null);
    setProfileError(null);
    return { error: null };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      profileError,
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
      loading,
      signIn,
      signUp,
      signOut,
      refreshProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

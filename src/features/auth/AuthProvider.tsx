import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session } from '@supabase/supabase-js';
import type { ProfileRow, UserRole } from '../../lib/database.types';
import {
  isSupabaseConfigured,
  supabase,
  supabaseUrl,
} from '../../lib/supabase';
import {
  isLikelyNetworkError,
  reportNetworkOffline,
  reportNetworkOnline,
} from '../offline/useOnlineStatus';
import {
  AuthContext,
  type AuthActionResult,
  type AuthContextValue,
  type SignUpInput,
} from './authContext';

interface AuthProviderProps {
  children: ReactNode;
}

interface CachedProfile {
  id: string;
  display_name: string;
  role: UserRole;
}

interface FetchProfileResult {
  profile: ProfileRow | null;
  error: string | null;
  missing: boolean;
  networkError: boolean;
}

const PROFILE_CACHE_KEY = 'kora:cached_profile';
const VALID_ROLES = new Set<UserRole>(['student', 'teacher', 'moderator']);

function readCachedProfile(userId: string): ProfileRow | null {
  try {
    const raw = window.localStorage.getItem(PROFILE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedProfile>;
    if (
      typeof parsed.id === 'string' &&
      parsed.id === userId &&
      typeof parsed.display_name === 'string' &&
      typeof parsed.role === 'string' &&
      VALID_ROLES.has(parsed.role as UserRole)
    ) {
      return {
        id: parsed.id,
        display_name: parsed.display_name,
        role: parsed.role as UserRole,
        preferred_language: '',
        created_at: '',
      };
    }
  } catch {
    // Ignore storage read errors.
  }
  return null;
}

function writeCachedProfile(profile: ProfileRow): void {
  try {
    const payload: CachedProfile = {
      id: profile.id,
      display_name: profile.display_name,
      role: profile.role,
    };
    window.localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage write errors.
  }
}

function clearCachedProfile(): void {
  try {
    window.localStorage.removeItem(PROFILE_CACHE_KEY);
  } catch {
    // Ignore storage remove errors.
  }
}

// Read persisted Supabase session from localStorage if getSession() fails due to offline token refresh.
function readPersistedSupabaseSession(): Session | null {
  if (!supabaseUrl) return null;
  try {
    const host = new URL(supabaseUrl).hostname;
    const projectRef = host.split('.')[0];
    if (!projectRef) return null;
    const raw = window.localStorage.getItem(`sb-${projectRef}-auth-token`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Session> & {
      currentSession?: Partial<Session>;
    };
    const candidate = parsed.user ? parsed : parsed.currentSession;
    if (candidate && candidate.user?.id && candidate.access_token) {
      return candidate as Session;
    }
  } catch {
    // Ignore parse/storage errors.
  }
  return null;
}

async function fetchProfile(userId: string): Promise<FetchProfileResult> {
  if (!supabase) {
    return { profile: null, error: null, missing: false, networkError: false };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { profile: null, error: null, missing: false, networkError: true };
  }

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, display_name, role, preferred_language, created_at')
      .eq('id', userId)
      .maybeSingle<ProfileRow>();

    if (error) {
      if (isLikelyNetworkError(error)) {
        reportNetworkOffline();
        return {
          profile: null,
          error: null,
          missing: false,
          networkError: true,
        };
      }

      console.error('Failed to fetch user profile:', {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
      });
      const formatted = error.code
        ? `[${error.code}] ${error.message}`
        : error.message;
      return {
        profile: null,
        error: formatted,
        missing: false,
        networkError: false,
      };
    }

    reportNetworkOnline();

    if (!data) {
      console.warn('No profile row found for signed-in user:', userId);
      return {
        profile: null,
        error: null,
        missing: true,
        networkError: false,
      };
    }

    writeCachedProfile(data);
    return { profile: data, error: null, missing: false, networkError: false };
  } catch (err) {
    if (isLikelyNetworkError(err)) {
      reportNetworkOffline();
      return { profile: null, error: null, missing: false, networkError: true };
    }
    console.error('Unexpected error while fetching user profile:', err);
    return {
      profile: null,
      error: err instanceof Error ? err.message : 'Unexpected profile error',
      missing: false,
      networkError: false,
    };
  }
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileMissing, setProfileMissing] = useState(false);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);

  const manualSignOutRef = useRef(false);
  const sessionRef = useRef<Session | null>(null);
  sessionRef.current = session;

  const loadSessionAndProfile = useCallback(
    async (
      nextSession: Session | null,
      options?: { silent?: boolean },
    ): Promise<ProfileRow | null> => {
      if (!nextSession?.user) {
        setSession(null);
        setProfile(null);
        setProfileError(null);
        setProfileMissing(false);
        setLoading(false);
        return null;
      }

      const cached = readCachedProfile(nextSession.user.id);
      setSession(nextSession);

      // Hydrate immediately from cache when offline so UI works with zero delay or errors.
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setProfile(cached);
        setProfileError(null);
        setProfileMissing(false);
        setLoading(false);
        return cached;
      }

      if (!options?.silent) {
        setLoading(true);
      }

      try {
        const result = await fetchProfile(nextSession.user.id);

        if (result.networkError) {
          // Offline / network failure: use cached profile and suppress error banner.
          setProfile(cached);
          setProfileError(null);
          setProfileMissing(false);
          return cached;
        }

        if (result.missing) {
          clearCachedProfile();
        }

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

    const client = supabase;
    let active = true;

    // Pause Supabase token auto-refresh while offline so refresh failures never disturb the session.
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      void client.auth.stopAutoRefresh();
    }

    const handleOnline = () => {
      void client.auth.startAutoRefresh();
      if (active && sessionRef.current) {
        void loadSessionAndProfile(sessionRef.current, { silent: true });
      }
    };

    const handleOffline = () => {
      void client.auth.stopAutoRefresh();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    void client.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          if (isLikelyNetworkError(error)) {
            reportNetworkOffline();
            const persisted = readPersistedSupabaseSession();
            if (persisted) {
              void loadSessionAndProfile(persisted);
              return;
            }
          }
          console.error('Failed to load initial session:', error);
          setSession(null);
          setProfile(null);
          setProfileError(null);
          setProfileMissing(false);
          setLoading(false);
          return;
        }
        if (!data.session && typeof navigator !== 'undefined' && !navigator.onLine) {
          const persisted = readPersistedSupabaseSession();
          if (persisted) {
            void loadSessionAndProfile(persisted);
            return;
          }
        }
        void loadSessionAndProfile(data.session);
      })
      .catch((err) => {
        if (!active) return;
        if (isLikelyNetworkError(err)) {
          reportNetworkOffline();
          const persisted = readPersistedSupabaseSession();
          if (persisted) {
            void loadSessionAndProfile(persisted);
            return;
          }
        }
        console.error('Unexpected error in getSession:', err);
        setSession(null);
        setProfile(null);
        setProfileError(null);
        setProfileMissing(false);
        setLoading(false);
      });

    const { data: authListener } = client.auth.onAuthStateChange(
      (event, nextSession) => {
        if (!active) return;

        // Do not drop the user's session on offline/network token-refresh failures.
        if (
          !nextSession &&
          !manualSignOutRef.current &&
          typeof navigator !== 'undefined' &&
          !navigator.onLine
        ) {
          return;
        }

        if (event === 'SIGNED_OUT') {
          clearCachedProfile();
        }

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
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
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
    await loadSessionAndProfile(session);
  }, [loadSessionAndProfile, session]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      if (!supabase) {
        return { error: 'SUPABASE_NOT_CONFIGURED' };
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        reportNetworkOffline();
        return { error: 'OFFLINE' };
      }

      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) {
          if (isLikelyNetworkError(error)) {
            reportNetworkOffline();
            return { error: 'OFFLINE' };
          }
          return { error: error.message };
        }

        reportNetworkOnline();
        let loadedRole = null;
        if (data.session) {
          const loadedProfile = await loadSessionAndProfile(data.session);
          loadedRole = loadedProfile?.role ?? null;
        }

        return { error: null, role: loadedRole };
      } catch (err) {
        if (isLikelyNetworkError(err)) {
          reportNetworkOffline();
          return { error: 'OFFLINE' };
        }
        return {
          error: err instanceof Error ? err.message : 'Sign-in failed',
        };
      }
    },
    [loadSessionAndProfile],
  );

  const signUp = useCallback(
    async (input: SignUpInput): Promise<AuthActionResult> => {
      if (!supabase) {
        return { error: 'SUPABASE_NOT_CONFIGURED' };
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        reportNetworkOffline();
        return { error: 'OFFLINE' };
      }

      try {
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
          if (isLikelyNetworkError(error)) {
            reportNetworkOffline();
            return { error: 'OFFLINE' };
          }
          return { error: error.message };
        }

        reportNetworkOnline();
        if (data.session) {
          const loadedProfile = await loadSessionAndProfile(data.session);
          return {
            error: null,
            needsEmailConfirmation: false,
            role: loadedProfile?.role ?? null,
          };
        }

        return { error: null, needsEmailConfirmation: true };
      } catch (err) {
        if (isLikelyNetworkError(err)) {
          reportNetworkOffline();
          return { error: 'OFFLINE' };
        }
        return {
          error: err instanceof Error ? err.message : 'Registration failed',
        };
      }
    },
    [loadSessionAndProfile],
  );

  const signOut = useCallback(async (): Promise<AuthActionResult> => {
    manualSignOutRef.current = true;
    clearCachedProfile();

    try {
      if (supabase) {
        const isOfflineNow =
          typeof navigator !== 'undefined' && !navigator.onLine;
        const { error } = await supabase.auth.signOut(
          isOfflineNow ? { scope: 'local' } : undefined,
        );
        if (error && !isLikelyNetworkError(error)) {
          return { error: error.message };
        }
      }
    } catch {
      // Fall through and clear local session state cleanly.
    } finally {
      setSession(null);
      setProfile(null);
      setProfileError(null);
      setProfileMissing(false);
      manualSignOutRef.current = false;
    }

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

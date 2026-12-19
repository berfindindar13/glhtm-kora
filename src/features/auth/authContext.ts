import { createContext } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import type { ProfileRow, UserRole } from '../../lib/database.types';

export type SignUpRole = Extract<UserRole, 'student' | 'teacher'>;

export interface SignUpInput {
  email: string;
  password: string;
  displayName: string;
  role: SignUpRole;
  preferredLanguage: string;
}

export interface AuthActionResult {
  error: string | null;
  needsEmailConfirmation?: boolean;
  role?: UserRole | null;
}

export interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: ProfileRow | null;
  profileError: string | null;
  profileMissing: boolean;
  role: UserRole | null;
  loading: boolean;
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<AuthActionResult>;
  signUp: (input: SignUpInput) => Promise<AuthActionResult>;
  signOut: () => Promise<AuthActionResult>;
  refreshProfile: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

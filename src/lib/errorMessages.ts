/**
 * Maps raw Supabase Auth / JS error messages to i18n translation keys
 * so users never see untranslated English technical error strings.
 * Callers should still log the original error via console.error for debugging.
 */
export function mapAuthErrorKey(rawError: string): string {
  if (rawError === 'SUPABASE_NOT_CONFIGURED') {
    return 'auth.notConfiguredBody';
  }
  if (rawError === 'OFFLINE') {
    return 'offline.needsInternetLogin';
  }

  const normalized = rawError.toLowerCase();

  if (
    normalized.includes('invalid login credentials') ||
    normalized.includes('invalid_credentials')
  ) {
    return 'auth.errors.invalidCredentials';
  }
  if (
    normalized.includes('email not confirmed') ||
    normalized.includes('email_not_confirmed')
  ) {
    return 'auth.errors.emailNotConfirmed';
  }
  if (
    normalized.includes('already registered') ||
    normalized.includes('already exists') ||
    normalized.includes('user_already_exists')
  ) {
    return 'auth.errors.userAlreadyRegistered';
  }
  if (
    normalized.includes('password') &&
    (normalized.includes('at least') ||
      normalized.includes('weak') ||
      normalized.includes('short'))
  ) {
    return 'auth.errors.weakPassword';
  }
  if (
    normalized.includes('invalid email') ||
    normalized.includes('unable to validate email')
  ) {
    return 'auth.errors.invalidEmail';
  }
  if (
    normalized.includes('rate limit') ||
    normalized.includes('too many requests') ||
    normalized.includes('over_request_rate_limit')
  ) {
    return 'auth.errors.rateLimited';
  }

  return 'auth.errors.generic';
}

type AuthAction = 'signIn' | 'signUp' | 'resetPassword' | 'updatePassword' | 'updateProfile';

export function authErrorMessage(error: unknown, action: AuthAction): string {
  const message = error instanceof Error ? error.message.toLowerCase() : '';

  if (message.includes('invalid login') || message.includes('invalid credentials')) {
    return 'Email or password is incorrect.';
  }
  if (message.includes('email not confirmed')) {
    return 'Confirm your email address using the link we sent before signing in.';
  }
  if (message.includes('already registered') || message.includes('already exists')) {
    return 'An account already uses this email. Sign in or reset your password.';
  }
  if (message.includes('rate limit') || message.includes('too many requests')) {
    return 'Too many attempts. Please wait a few minutes and try again.';
  }
  if (message.includes('newer app session') || message.includes('active in another app session')) {
    return 'This account is active on another device. Sign in again to use it here.';
  }
  if (message.includes('could not secure this sign-in') || message.includes('session identifier')) {
    return 'We could not verify this sign-in. Please try again.';
  }
  if (message.includes('failed to fetch') || message.includes('network')) {
    return 'Could not connect. Check your connection and try again.';
  }

  if (action === 'signIn') return 'Could not sign in. Check your details and try again.';
  if (action === 'signUp') return 'Could not create your account. Please try again.';
  if (action === 'resetPassword') return 'Could not send the reset link. Please try again.';
  if (action === 'updatePassword') return 'Could not update your password. Please try again.';
  return 'Could not save your name. Please try again.';
}

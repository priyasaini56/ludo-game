import { isAuthApiError, isAuthRetryableFetchError, type AuthError, type User as SupabaseUser } from '@supabase/supabase-js';

import { supabase } from '@/services/supabase-client';
import { normalizeEmail, type LoginValues, type SignupValues } from '@/utils/validation';

/** The signed-in player. The name is saved in Supabase Auth's user metadata at sign-up. */
export interface User {
  id: string;
  name: string;
  email: string | null;
}

// Signed-in user for this app session, so screens don't refetch it after login.
let currentUser: User | null = null;

// Supabase error codes mapped to messages a player understands; anything else gets the fallback.
const ERROR_MESSAGES: Record<string, string> = {
  invalid_credentials: 'Wrong email or password.',
  user_already_exists: 'An account with this email already exists.',
  email_exists: 'An account with this email already exists.',
  email_not_confirmed: 'Please confirm your email first, using the link we sent you.',
  email_address_invalid: "That email doesn't look right.",
  weak_password: 'Choose a stronger password.',
  over_request_rate_limit: 'Too many attempts. Please wait a minute and try again.',
  over_email_send_rate_limit: 'Too many attempts. Please wait a minute and try again.',
  signup_disabled: 'New sign-ups are closed right now.',
};
const NETWORK_ERROR = "Can't reach the game server. Check your connection and try again.";
const FALLBACK_ERROR = 'Something went wrong. Please try again.';
const CONFIRM_EMAIL_NOTICE = 'Account created! Confirm your email using the link we sent you, then log in.';

/** Turns a Supabase error into an Error whose message the forms show as-is. */
function toFriendlyError(error: AuthError): Error {
  if (isAuthRetryableFetchError(error)) return new Error(NETWORK_ERROR);
  if (isAuthApiError(error) && error.code && ERROR_MESSAGES[error.code]) return new Error(ERROR_MESSAGES[error.code]);
  return new Error(FALLBACK_ERROR);
}

function toUser(user: SupabaseUser): User {
  const name: unknown = user.user_metadata.name;
  return {
    id: user.id,
    name: typeof name === 'string' && name.trim() ? name : 'Player',
    email: user.email || null,
  };
}

function startSession(user: SupabaseUser): User {
  currentUser = toUser(user);
  return currentUser;
}

export async function signUp({ fullName, email, password }: SignupValues): Promise<User> {
  const { data, error } = await supabase.auth.signUp({
    email: normalizeEmail(email),
    password,
    options: { data: { name: fullName.trim() } },
  });
  if (error) throw toFriendlyError(error);
  // No session means "Confirm email" is switched on in Supabase: the player must click the link first.
  if (!data.session || !data.user) throw new Error(CONFIRM_EMAIL_NOTICE);
  return startSession(data.user);
}

export async function logIn({ email, password }: LoginValues): Promise<User> {
  const { data, error } = await supabase.auth.signInWithPassword({ email: normalizeEmail(email), password });
  if (error) throw toFriendlyError(error);
  return startSession(data.user);
}

/** The signed-in user, if login, sign-up or `restoreSession` already ran in this app session. */
export function getCachedUser(): User | null {
  return currentUser;
}

/** Loads the login saved on this device (Supabase refreshes it if needed). Returns null when there is none. */
export async function restoreSession(): Promise<User | null> {
  if (currentUser) return currentUser;
  const { data } = await supabase.auth.getSession();
  return data.session ? startSession(data.session.user) : null;
}

export async function logOut(): Promise<void> {
  currentUser = null;
  await supabase.auth.signOut();
}

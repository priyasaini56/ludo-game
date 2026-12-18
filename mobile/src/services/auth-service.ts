import { isAuthApiError, isAuthRetryableFetchError, type AuthError, type User as SupabaseUser } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import { supabase } from '@/services/supabase-client';
import { normalizeEmail, type LoginValues, type SignupValues } from '@/utils/validation';

/** The name is saved in Supabase Auth's user metadata at sign-up. */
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

export function getCachedUser(): User | null {
  return currentUser;
}

type AccountCheck = { status: 'ok'; user: SupabaseUser } | { status: 'gone' } | { status: 'offline' };

/** Asks Supabase whether the saved login still works; the saved session alone can outlive a deleted account. */
async function checkAccount(): Promise<AccountCheck> {
  const { data, error } = await supabase.auth.getUser();
  if (!error) return { status: 'ok', user: data.user };
  // 401/403/404 mean the account was deleted or the login revoked; anything else (no signal) keeps the player in.
  if (isAuthApiError(error) && [401, 403, 404].includes(error.status)) return { status: 'gone' };
  return { status: 'offline' };
}

export async function restoreSession(): Promise<User | null> {
  if (currentUser) return currentUser;
  const { data } = await supabase.auth.getSession();
  if (!data.session) return null;
  const check = await checkAccount();
  if (check.status === 'gone') {
    await supabase.auth.signOut({ scope: 'local' });
    return null;
  }
  return startSession(check.status === 'ok' ? check.user : data.session.user);
}

let onSessionLost: (() => void) | null = null;

/** The signed-in player lost their login without choosing to (account deleted, login revoked or expired). */
function loseSession(): void {
  if (!currentUser) return;
  currentUser = null;
  onSessionLost?.();
}

/** Logs the player out on this phone if their account no longer exists on the server. */
export async function verifySession(): Promise<void> {
  if (!currentUser) return;
  if ((await checkAccount()).status !== 'gone') return;
  await supabase.auth.signOut({ scope: 'local' });
  loseSession();
}

/** Calls `onLost` when the login ends by itself; checks the account again whenever the app comes back to the front. */
export function watchSession(onLost: () => void): () => void {
  onSessionLost = onLost;
  const auth = supabase.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') loseSession();
  });
  const appState = AppState.addEventListener('change', (state) => {
    if (state === 'active') void verifySession();
  });
  return () => {
    onSessionLost = null;
    auth.data.subscription.unsubscribe();
    appState.remove();
  };
}

/** After the account was deleted: forget the login on this phone only (the server no longer knows the user). */
export async function endDeletedSession(): Promise<void> {
  // Cleared first, so the sign-out event isn't treated as a lost session.
  currentUser = null;
  await supabase.auth.signOut({ scope: 'local' });
}

export async function logOut(): Promise<void> {
  // Cleared first, so the sign-out event isn't treated as a lost session.
  currentUser = null;
  await supabase.auth.signOut();
}

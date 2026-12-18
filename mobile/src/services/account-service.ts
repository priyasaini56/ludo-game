// Deleting a player's account, without an Edge Function: the app calls the delete_my_account() database
// function (supabase/migrations/0010_add_account_deletion.sql), which removes only the signed-in player's
// own login; every table with their data cascades from it.
import { endDeletedSession } from '@/services/auth-service';
import { deleteAllAvatarFiles } from '@/services/avatar-service';
import { failWith, fetchFriends, fetchMyRecord, goOffline, requireUser } from '@/services/player-service';
import { supabase } from '@/services/supabase-client';

/** What the player is about to lose, shown before they confirm. */
export interface AccountSummary {
  coins: number;
  gems: number;
  score: number;
  wins: number;
  friends: number;
  matches: number;
}

export async function fetchAccountSummary(): Promise<AccountSummary> {
  const user = await requireUser();
  const [record, friends, history] = await Promise.all([
    fetchMyRecord(),
    fetchFriends(),
    supabase.from('game_results').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
  ]);
  if (history.error) failWith(history.error);
  return {
    coins: record.coins,
    gems: record.gems,
    score: record.score,
    wins: record.wins,
    friends: friends.length,
    matches: history.count ?? record.matches,
  };
}

// ── Verification code ──────────────────────────────────────────────────────────────────────────
// The player proves the account is theirs with a one-time code before it can be deleted.
//   'screen' (UNDER DEVELOPMENT): the code is made on the phone and shown on screen.
//   'email'  (for release): Supabase emails the code and checks it. Needs the "Magic Link" email
//            template in Supabase to show {{ .Token }}, so the email carries the code.
// Switching to email is this one line; the screen works the same either way.
export const OTP_DELIVERY: 'screen' | 'email' = 'screen';

export const OTP_LENGTH = 6;
/** How long an on-screen code stays valid (an emailed code's lifetime is set in Supabase). */
export const OTP_VALID_MS = 5 * 60 * 1000;
/** Wrong on-screen codes allowed before a new code is needed. */
const MAX_OTP_TRIES = 5;

/** A code that can no longer be used (expired or too many wrong tries): the player must send a new one. */
export class CodeResetError extends Error {}

/** The on-screen code waiting to be typed in ('screen' mode only). */
let pendingCode: { userId: string; code: string; expiresAt: number; tries: number } | null = null;
/** Whose account passed verification; deleting is refused for anyone else. */
let verifiedUserId: string | null = null;

export interface SentCode {
  /** UNDER DEVELOPMENT: the code to show on screen; null when it was emailed. */
  devCode: string | null;
}

/** Sends a new verification code (shown on screen for now, emailed later); any older code stops working. */
export async function sendDeletionCode(): Promise<SentCode> {
  const user = await requireUser();
  verifiedUserId = null;
  pendingCode = null;
  if (OTP_DELIVERY === 'email') {
    if (!user.email) throw new Error('Your account has no email address to send a code to.');
    const { error } = await supabase.auth.signInWithOtp({ email: user.email, options: { shouldCreateUser: false } });
    if (error) throw new Error('The code could not be sent. Please wait a minute and try again.');
    return { devCode: null };
  }
  const code = String(Math.floor(Math.random() * 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, '0');
  pendingCode = { userId: user.id, code, expiresAt: Date.now() + OTP_VALID_MS, tries: 0 };
  return { devCode: code };
}

/** Checks the code the player typed; resolves when it matches, otherwise throws a message to show. */
export async function verifyDeletionCode(input: string): Promise<void> {
  const user = await requireUser();
  const code = input.trim();
  if (OTP_DELIVERY === 'email') {
    if (!user.email) throw new Error('Your account has no email address.');
    const { error } = await supabase.auth.verifyOtp({ email: user.email, token: code, type: 'email' });
    if (error) throw new Error('That code is wrong or has expired. Check your email or send a new code.');
    verifiedUserId = user.id;
    return;
  }
  const pending = pendingCode;
  if (!pending || pending.userId !== user.id) throw new CodeResetError('Tap "Send a New Code" to get a code.');
  if (Date.now() > pending.expiresAt) {
    pendingCode = null;
    throw new CodeResetError('This code has expired. Tap "Send a New Code".');
  }
  if (code !== pending.code) {
    pending.tries += 1;
    const left = MAX_OTP_TRIES - pending.tries;
    if (left <= 0) {
      pendingCode = null;
      throw new CodeResetError('Too many wrong codes. Tap "Send a New Code".');
    }
    throw new Error(`That code is wrong. ${left} ${left === 1 ? 'try' : 'tries'} left.`);
  }
  pendingCode = null;
  verifiedUserId = user.id;
}

const FUNCTION_MISSING_CODES = new Set(['PGRST202', '42883']);

/** Permanently deletes the signed-in player's account and everything in it, then signs out on this phone. */
export async function deleteMyAccount(): Promise<void> {
  const user = await requireUser();
  // Only after the code matched, so nothing can delete an account without passing verification.
  if (verifiedUserId !== user.id) throw new Error('Please verify your account with the code first.');
  // Pictures live in Storage, which the database cascade can't reach, so they go first (best effort).
  await deleteAllAvatarFiles(user.id);
  const { error } = await supabase.rpc('delete_my_account');
  if (error) {
    if (FUNCTION_MISSING_CODES.has(error.code)) {
      throw new Error('Account deletion is not set up yet. Run the account deletion SQL migration in Supabase.');
    }
    failWith(error);
  }
  verifiedUserId = null;
  goOffline();
  await endDeletedSession();
}

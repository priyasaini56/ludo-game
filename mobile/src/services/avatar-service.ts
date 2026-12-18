import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useEffect, useSyncExternalStore } from 'react';

import { failWith, fetchMyRecord, requireUser } from '@/services/player-service';
import { supabase } from '@/services/supabase-client';

const BUCKET = 'Profile_picture';
const AVATAR_PX = 384;
const JPEG_QUALITY = 0.82;
const DECODE_MAX_PX = 1600;
const YEAR_SECONDS = '31536000';

const MISSING_COLUMN_CODES = new Set(['42703', 'PGRST204']);

export interface PickedPhoto {
  uri: string;
  width: number;
  height: number;
}

const urls = new Map<string, string | null>();
const listeners = new Set<() => void>();
const pending = new Set<string>();
const inFlight = new Set<string>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function setUrl(userId: string, url: string | null) {
  if (urls.get(userId) === url) return;
  urls.set(userId, url);
  emit();
}

export function primeAvatars(entries: Iterable<[userId: string, url: string | null]>) {
  let changed = false;
  for (const [userId, url] of entries) {
    if (urls.get(userId) === url) continue;
    urls.set(userId, url);
    changed = true;
  }
  if (changed) emit();
}

async function flush() {
  flushTimer = null;
  const ids = [...pending];
  pending.clear();
  ids.forEach((id) => inFlight.add(id));
  try {
    const { data, error } = await supabase.from('player_stats').select('user_id, avatar_url').in('user_id', ids);
    if (error) {
      if (__DEV__) console.warn('[avatar]', error.code, error.message);
      return; // Leave them unknown so a later mount can retry; the initials show meanwhile.
    }
    const found = new Map<string, string | null>();
    for (const row of data ?? []) {
      const url = typeof row.avatar_url === 'string' && row.avatar_url.length > 0 ? row.avatar_url : null;
      found.set(String(row.user_id), url);
    }
    primeAvatars(ids.map((id) => [id, found.get(id) ?? null] as [string, string | null]));
  } catch (error) {
    if (__DEV__) console.warn('[avatar]', error);
  } finally {
    ids.forEach((id) => inFlight.delete(id));
  }
}

function request(userId: string) {
  if (!userId || urls.has(userId) || pending.has(userId) || inFlight.has(userId)) return;
  pending.add(userId);
  flushTimer ??= setTimeout(() => void flush(), 16);
}

/** The player's picture URL, or null while unknown or when they have none (show initials then). */
export function useAvatarUrl(userId: string | null | undefined): string | null {
  const url = useSyncExternalStore(subscribe, () => (userId ? (urls.get(userId) ?? null) : null));
  useEffect(() => {
    if (userId) request(userId);
  }, [userId]);
  return url;
}

// --- upload & remove ----------------------------------------------------------------------

/** Centre-crops to a square, shrinks to AVATAR_PX and re-encodes as JPEG, which also drops EXIF (GPS etc.). */
async function prepareJpeg(photo: PickedPhoto): Promise<string> {
  const decoded = await ImageManipulator.manipulate(photo.uri, { maxWidth: DECODE_MAX_PX, maxHeight: DECODE_MAX_PX }).renderAsync();
  const side = Math.min(decoded.width, decoded.height);
  const context = ImageManipulator.manipulate(decoded);
  if (decoded.width !== decoded.height) {
    context.crop({
      originX: Math.floor((decoded.width - side) / 2),
      originY: Math.floor((decoded.height - side) / 2),
      width: side,
      height: side,
    });
  }
  if (side > AVATAR_PX) context.resize({ width: AVATAR_PX, height: AVATAR_PX });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: JPEG_QUALITY, base64: true });
  if (!saved.base64) throw new Error("Couldn't read that photo. Try a different one.");
  return saved.base64;
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function storageError(error: { message?: string; statusCode?: string | number } | null | undefined): Error {
  const message = error?.message ?? '';
  if (__DEV__) console.warn('[avatar]', error);
  if (/bucket not found/i.test(message)) {
    return new Error(`The "${BUCKET}" storage bucket was not found. Check its name in Supabase Storage.`);
  }
  if (/row-level security|unauthorized|403/i.test(message)) {
    return new Error('Photo uploads are not set up yet. Run the profile picture SQL migration in Supabase.');
  }
  if (/size|too large|413/i.test(message)) return new Error('That photo is too large. Try a smaller one.');
  if (/network|fetch/i.test(message)) return new Error("Can't reach the server. Check your connection and try again.");
  return new Error("Couldn't upload your photo. Please try again.");
}

async function saveAvatarUrl(userId: string, url: string | null) {
  const { error } = await supabase.from('player_stats').update({ avatar_url: url }).eq('user_id', userId);
  if (!error) return;
  if (MISSING_COLUMN_CODES.has(error.code)) {
    throw new Error('Profile pictures are not set up yet. Run the profile picture SQL migration in Supabase.');
  }
  failWith(error);
}

/** Deletes every file in the player's folder except `keep`. Best effort: a leftover file only costs storage. */
async function removeOldFiles(userId: string, keep?: string) {
  try {
    const { data } = await supabase.storage.from(BUCKET).list(userId, { limit: 100 });
    const stale = (data ?? []).map((file) => `${userId}/${file.name}`).filter((path) => path !== keep);
    if (stale.length > 0) await supabase.storage.from(BUCKET).remove(stale);
  } catch (error) {
    if (__DEV__) console.warn('[avatar] cleanup', error);
  }
}

/** Shrinks, uploads and links a new picture; resolves with its public URL. */
export async function uploadAvatar(photo: PickedPhoto): Promise<string> {
  const user = await requireUser();
  const bytes = base64ToBytes(await prepareJpeg(photo));
  // Makes sure the player_stats row exists, so the update below has something to change.
  await fetchMyRecord();

  const path = `${user.id}/${Date.now()}.jpg`;
  const bucket = supabase.storage.from(BUCKET);
  const { error: uploadError } = await bucket.upload(path, bytes, {
    contentType: 'image/jpeg',
    cacheControl: YEAR_SECONDS,
    upsert: false,
  });
  if (uploadError) throw storageError(uploadError);

  const url = bucket.getPublicUrl(path).data.publicUrl;
  try {
    await saveAvatarUrl(user.id, url);
  } catch (error) {
    await bucket.remove([path]).catch(() => undefined);
    throw error;
  }

  setUrl(user.id, url);
  void removeOldFiles(user.id, path);
  return url;
}

/** Before an account is deleted: removes every picture file the player uploaded. Best effort, like the cleanup above. */
export async function deleteAllAvatarFiles(userId: string): Promise<void> {
  await removeOldFiles(userId);
  setUrl(userId, null);
}

export async function removeAvatar(): Promise<void> {
  const user = await requireUser();
  await saveAvatarUrl(user.id, null);
  setUrl(user.id, null);
  void removeOldFiles(user.id);
}

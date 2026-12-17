// Room invites are shared as an https link to the "join" Supabase Edge Function (chat apps only make
// http(s) links tappable). The function bounces the tap to ludoquest://join/<CODE>, which opens the
// join/[code] screen and seats the player in that room. Someone who isn't logged in yet keeps the code
// here until they are, then Home takes them straight into the room.
import AsyncStorage from '@react-native-async-storage/async-storage';

import { CODE_LENGTH, normalizeRoomCode, type Room, type RoomMode } from '@/services/room-service';

const PENDING_KEY = 'pending-room-invite';
const ROOM_KIND: Record<RoomMode, string> = { classic: 'room', team: 'Team Up room (2 vs 2)', multi: 'Multi-Color room (1 vs 1)' };
const JOIN_FUNCTION_URL = `${(process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').replace(/\/+$/, '')}/functions/v1/join`;

/** The tappable link that opens the app and joins the room. */
export function inviteLink(code: string): string {
  return `${JOIN_FUNCTION_URL}?code=${encodeURIComponent(normalizeRoomCode(code))}`;
}

/** What the share sheet sends: who's inviting, the link, and the code for typing in by hand. */
export function inviteMessage(room: Pick<Room, 'name' | 'code' | 'mode'>): string {
  return [
    `🎲 Join my LudoQuest ${ROOM_KIND[room.mode]} "${room.name}"!`,
    '',
    `Tap to join: ${inviteLink(room.code)}`,
    '',
    `Or open LudoQuest → Play with Friends and enter code ${room.code}`,
  ].join('\n');
}

export function isRoomCode(code: string): boolean {
  return normalizeRoomCode(code).length === CODE_LENGTH;
}

/** Remembers an invite opened before logging in. */
export async function savePendingInvite(code: string): Promise<void> {
  await AsyncStorage.setItem(PENDING_KEY, normalizeRoomCode(code)).catch(() => undefined);
}

/** The invite waiting for this player, if any; it is cleared as it's read so it only opens once. */
export async function takePendingInvite(): Promise<string | null> {
  try {
    const code = await AsyncStorage.getItem(PENDING_KEY);
    if (code !== null) await AsyncStorage.removeItem(PENDING_KEY);
    return code && isRoomCode(code) ? code : null;
  } catch {
    return null;
  }
}

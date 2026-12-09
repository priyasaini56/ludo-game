/**
 * Online rooms in Supabase: `rooms` holds the room and the live game state, `room_players` who has joined.
 * Every phone runs the same rules engine; the player whose turn it is writes the next state, and a
 * version number stops two phones from writing over each other. Other phones follow via Supabase Realtime.
 */
import type { PostgrestError, RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import { createGame, defaultColors, parseGame, type LudoGame } from '@/game/ludo-rules';
import { restoreSession, type User } from '@/services/auth-service';
import { supabase } from '@/services/supabase-client';
import { PLAYER_COLORS, REACTION_EMOJIS, type PlayerColor, type Reaction } from '@/types/game';

export type RoomStatus = 'waiting' | 'playing' | 'finished';

export interface Room {
  id: string;
  code: string;
  name: string;
  hostId: string;
  maxPlayers: number;
  status: RoomStatus;
  game: LudoGame | null;
  version: number;
}

export interface RoomPlayer {
  userId: string;
  name: string;
  color: PlayerColor;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // No 0/O or 1/I, which are easy to mix up.
const CODE_LENGTH = 6;
const MAX_CODE_ATTEMPTS = 5;
/** Postgres "unique violation": a code, seat colour or membership is already taken. */
const UNIQUE_VIOLATION = '23505';
const ROOM_COLUMNS = 'id, code, name, host_id, max_players, status, game_state, version';
const PLAYER_COLUMNS = 'user_id, name, color';

const NETWORK_ERROR = "Can't reach the game server. Check your connection and try again.";

function randomCode(): string {
  return Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join('');
}

export function normalizeRoomCode(code: string): string {
  return code.replace(/\s/g, '').toUpperCase();
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isRoomStatus(value: unknown): value is RoomStatus {
  return value === 'waiting' || value === 'playing' || value === 'finished';
}

function isPlayerColor(value: unknown): value is PlayerColor {
  return typeof value === 'string' && (PLAYER_COLORS as readonly string[]).includes(value);
}

function toRoom(row: unknown): Room | null {
  if (!isRecord(row)) return null;
  const { id, code, name, host_id, max_players, status, game_state, version } = row;
  if (typeof id !== 'string' || typeof code !== 'string' || typeof name !== 'string' || typeof host_id !== 'string') return null;
  if (typeof max_players !== 'number' || !isRoomStatus(status) || typeof version !== 'number') return null;
  return { id, code, name, hostId: host_id, maxPlayers: max_players, status, game: parseGame(game_state), version };
}

function toPlayer(row: unknown): RoomPlayer | null {
  if (!isRecord(row)) return null;
  const { user_id, name, color } = row;
  if (typeof user_id !== 'string' || typeof name !== 'string' || !isPlayerColor(color)) return null;
  return { userId: user_id, name, color };
}

async function requireUser(): Promise<User> {
  const user = await restoreSession();
  if (!user) throw new Error('Please log in again to play online.');
  return user;
}

function fail(message = NETWORK_ERROR): never {
  throw new Error(message);
}

/** Postgres / PostgREST codes worth explaining instead of blaming the connection. */
const TABLE_MISSING_CODES = new Set(['PGRST205', '42P01']);
const PERMISSION_DENIED = '42501';
const CHECK_VIOLATION = '23514';

/** Turns a Supabase error into a message that says what really went wrong. */
function failWith(error: PostgrestError): never {
  if (__DEV__) console.warn('[rooms]', error.code, error.message, error.details, error.hint);
  if (TABLE_MISSING_CODES.has(error.code)) {
    fail('Online rooms are not set up yet. Run the rooms SQL migrations in Supabase.');
  }
  if (error.code === PERMISSION_DENIED) fail('The server refused access to online rooms. Check the table permissions in Supabase.');
  if (error.code === CHECK_VIOLATION) fail('Some room details are not valid. Please check them and try again.');
  if (!error.code) fail(NETWORK_ERROR); // No database code: the request never reached Supabase.
  fail(`Something went wrong on the server (code ${error.code}). Please try again.`);
}

export async function fetchRoom(roomId: string): Promise<Room | null> {
  const { data, error } = await supabase.from('rooms').select(ROOM_COLUMNS).eq('id', roomId).maybeSingle();
  if (error) failWith(error);
  return toRoom(data);
}

/** Players in seat order (the order of the room's colours). */
export async function fetchPlayers(roomId: string): Promise<RoomPlayer[]> {
  const { data, error } = await supabase.from('room_players').select(PLAYER_COLUMNS).eq('room_id', roomId);
  if (error) failWith(error);
  const players = (data ?? []).map(toPlayer).filter((player): player is RoomPlayer => player !== null);
  return players.sort((a, b) => PLAYER_COLORS.indexOf(a.color) - PLAYER_COLORS.indexOf(b.color));
}

/** Creates a room with a fresh code and seats the host in the first colour. A player can host one open room at a time. */
export async function createRoom(name: string, maxPlayers: number): Promise<Room> {
  const user = await requireUser();
  const hosted = await supabase.from('rooms').select('name, code').eq('host_id', user.id).in('status', ['waiting', 'playing']).limit(1).maybeSingle();
  if (hosted.error) failWith(hosted.error);
  if (isRecord(hosted.data) && typeof hosted.data.name === 'string' && typeof hosted.data.code === 'string') {
    fail(`You already host "${hosted.data.name}" (code ${hosted.data.code}). Rejoin it or close it from Your Rooms first.`);
  }
  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
    const { data, error } = await supabase
      .from('rooms')
      .insert({ code: randomCode(), name: name.trim(), host_id: user.id, max_players: maxPlayers })
      .select(ROOM_COLUMNS)
      .single();
    if (error?.code === UNIQUE_VIOLATION) continue; // That code is taken: try another.
    const room = toRoom(data);
    if (error) failWith(error);
    if (!room) fail();

    const seat = await supabase.from('room_players').insert({ room_id: room.id, user_id: user.id, name: user.name, color: defaultColors(maxPlayers)[0] });
    if (seat.error) {
      await supabase.from('rooms').delete().eq('id', room.id);
      failWith(seat.error);
    }
    return room;
  }
  return fail('Could not create a room right now. Please try again.');
}

/** Joins a waiting room by its code, taking the next free colour. Re-joining a room you're already in is fine. */
export async function joinRoom(code: string): Promise<Room> {
  const user = await requireUser();
  const { data, error } = await supabase.from('rooms').select(ROOM_COLUMNS).eq('code', normalizeRoomCode(code)).maybeSingle();
  if (error) failWith(error);
  const room = toRoom(data);
  if (!room) return fail('No room has that code. Check it and try again.');

  const players = await fetchPlayers(room.id);
  if (players.some((player) => player.userId === user.id)) return room;
  if (room.status !== 'waiting') return fail('That game has already started.');

  const taken = new Set(players.map((player) => player.color));
  const color = defaultColors(room.maxPlayers).find((seatColor) => !taken.has(seatColor));
  if (!color) return fail('That room is full.');

  const seat = await supabase.from('room_players').insert({ room_id: room.id, user_id: user.id, name: user.name, color });
  if (seat.error?.code === UNIQUE_VIOLATION) return fail('Someone just took that seat. Please try again.');
  if (seat.error) failWith(seat.error);
  return room;
}

/**
 * Exits a room for good (just going back to another screen keeps your seat, so you can rejoin).
 * The host exiting closes the room for everyone. Anyone else gives up their seat, but only while the room is
 * still waiting: once a game has started their pawns are in it, so they can only step away and come back.
 */
export async function exitRoom(room: Room): Promise<void> {
  const user = await requireUser();
  if (room.hostId !== user.id && room.status !== 'waiting') fail('The game has started, so only the host can close this room.');
  const { error } =
    room.hostId === user.id
      ? await supabase.from('rooms').delete().eq('id', room.id)
      : await supabase.from('room_players').delete().eq('room_id', room.id).eq('user_id', user.id);
  if (error) failWith(error);
}

export interface MyRoom {
  room: Room;
  playerCount: number;
  isHost: boolean;
}

/**
 * Rooms the signed-in player still has a seat in, waiting or being played, newest first. A room stays here
 * until its host closes it (or its game ends), so players can step away and rejoin.
 */
export async function fetchMyRooms(): Promise<MyRoom[]> {
  const user = await requireUser();
  const seats = await supabase.from('room_players').select('room_id').eq('user_id', user.id);
  if (seats.error) failWith(seats.error);
  const roomIds = (seats.data ?? []).map((seat) => (isRecord(seat) ? seat.room_id : null)).filter((id): id is string => typeof id === 'string');
  if (roomIds.length === 0) return [];

  const [rooms, members] = await Promise.all([
    supabase.from('rooms').select(ROOM_COLUMNS).in('id', roomIds).in('status', ['waiting', 'playing']).order('created_at', { ascending: false }),
    supabase.from('room_players').select('room_id').in('room_id', roomIds),
  ]);
  if (rooms.error) failWith(rooms.error);
  if (members.error) failWith(members.error);

  const counts = new Map<string, number>();
  for (const member of members.data ?? []) {
    if (isRecord(member) && typeof member.room_id === 'string') counts.set(member.room_id, (counts.get(member.room_id) ?? 0) + 1);
  }
  return (rooms.data ?? [])
    .map(toRoom)
    .filter((room): room is Room => room !== null)
    .map((room) => ({ room, playerCount: counts.get(room.id) ?? 0, isHost: room.hostId === user.id }));
}

/** Host only: deals everyone into a new game. */
export async function startRoomGame(room: Room): Promise<void> {
  const players = await fetchPlayers(room.id);
  if (players.length < 2) fail('You need at least 2 players to start.');
  const game = createGame(players.map(({ userId, name, color }) => ({ userId, name, color, kind: 'human' })));
  const { data, error } = await supabase
    .from('rooms')
    .update({ status: 'playing', game_state: game, version: room.version + 1 })
    .eq('id', room.id)
    .eq('status', 'waiting')
    .select('id');
  if (error) failWith(error);
  if (!data || data.length === 0) fail('The game has already started.');
}

/**
 * Saves the next game state if nobody else saved one first.
 * Returns the new version, or null when another phone got there first (reload the room and carry on).
 */
export async function saveGameState(roomId: string, version: number, game: LudoGame): Promise<number | null> {
  const nextVersion = version + 1;
  const { data, error } = await supabase
    .from('rooms')
    .update({ game_state: game, version: nextVersion, ...(game.phase === 'finished' && { status: 'finished' }) })
    .eq('id', roomId)
    .eq('version', version)
    .select('id');
  if (error) failWith(error);
  return data && data.length > 0 ? nextVersion : null;
}

export interface RoomListener {
  onRoom?: (room: Room) => void;
  onPlayers?: (players: RoomPlayer[]) => void;
  /** The host closed the room. */
  onClosed?: () => void;
}

function rowRoomId(payload: RealtimePostgresChangesPayload<Record<string, unknown>>): unknown {
  const row = payload.eventType === 'DELETE' ? payload.old : payload.new;
  return row.room_id;
}

/** Live updates for one room. Returns a function that stops listening. */
export function subscribeToRoom(roomId: string, listener: RoomListener): () => void {
  const channel = supabase
    .channel(`room-${roomId}`)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` }, (payload) => {
      const room = toRoom(payload.new);
      if (room) listener.onRoom?.(room);
    })
    // Supabase can't filter DELETE events, so these listen to every change and check the room id themselves.
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'rooms' }, (payload) => {
      if (payload.old.id === roomId) listener.onClosed?.();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'room_players' }, (payload) => {
      if (rowRoomId(payload) !== roomId || !listener.onPlayers) return;
      const onPlayers = listener.onPlayers;
      fetchPlayers(roomId).then(onPlayers, () => undefined);
    })
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}

function isReaction(value: unknown): value is Reaction {
  if (!isRecord(value)) return false;
  return isPlayerColor(value.color) && (REACTION_EMOJIS as readonly unknown[]).includes(value.emoji);
}

export interface ReactionChannel {
  send: (reaction: Reaction) => void;
  leave: () => void;
}

/**
 * Emoji reactions in a room, sent as live Realtime broadcast messages: nothing is stored in the database.
 * Our own reactions aren't echoed back (the sender shows them straight away).
 */
export function joinReactions(roomId: string, onReaction: (reaction: Reaction) => void): ReactionChannel {
  const channel = supabase
    .channel(`reactions-${roomId}`, { config: { broadcast: { self: false } } })
    .on('broadcast', { event: 'reaction' }, ({ payload }) => {
      if (isReaction(payload)) onReaction(payload);
    })
    .subscribe();

  return {
    send: (reaction) => {
      void channel.send({ type: 'broadcast', event: 'reaction', payload: reaction }).catch(() => undefined);
    },
    leave: () => {
      void supabase.removeChannel(channel);
    },
  };
}

/**
 * Tells everyone in the room that this player is on one of its screens (waiting room or board), and reports
 * who else is, through a Realtime presence channel; nothing is stored. Switching to another app counts as
 * away. Returns a function that leaves.
 */
export function joinRoomPresence(roomId: string, userId: string, onChange: (present: ReadonlySet<string>) => void): () => void {
  const channel = supabase.channel(`room-presence-${roomId}`, { config: { presence: { key: userId } } });
  const track = () => {
    if (channel.state === 'joined') void channel.track({ here: true }).catch(() => undefined);
  };
  channel
    .on('presence', { event: 'sync' }, () => onChange(new Set(Object.keys(channel.presenceState()))))
    .subscribe((state) => {
      if (state === 'SUBSCRIBED') track();
    });
  const appState = AppState.addEventListener('change', (next) => {
    if (next === 'active') track();
    else if (channel.state === 'joined') void channel.untrack().catch(() => undefined);
  });
  return () => {
    appState.remove();
    void supabase.removeChannel(channel);
  };
}

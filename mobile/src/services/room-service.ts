// The player whose turn it is writes the next state; a version number stops phones overwriting each other.
import type { PostgrestError, RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import { createGame, defaultColors, isDiceValue, parseGame, type LudoGame, type PlayerSetup } from '@/game/ludo-rules';
import { restoreSession, type User } from '@/services/auth-service';
import { supabase } from '@/services/supabase-client';
import { PLAYER_COLORS, REACTION_EMOJIS, type DiceValue, type PlayerColor, type Reaction } from '@/types/game';

export type RoomStatus = 'waiting' | 'playing' | 'finished';
/** 'team' is Team Up: four players, 2 vs 2. 'multi' is Multi-Color online: two players, two colours each. */
export type RoomMode = 'classic' | 'team' | 'multi';
/** 0 is Team A, 1 is Team B. */
export type Team = 0 | 1;

/** Team A plays red and blue, Team B green and yellow. */
export const TEAM_COLORS: Record<Team, readonly [PlayerColor, PlayerColor]> = { 0: ['red', 'blue'], 1: ['green', 'yellow'] };
export const TEAM_NAMES: Record<Team, string> = { 0: 'Team A', 1: 'Team B' };
const TEAM_ROOM_SIZE = 4;

export interface Room {
  id: string;
  code: string;
  name: string;
  hostId: string;
  maxPlayers: number;
  status: RoomStatus;
  game: LudoGame | null;
  version: number;
  mode: RoomMode;
  /** Team Up, before the game starts: teams the host (or a joiner, for themself) picked, by user id. */
  teamPicks: Partial<Record<string, Team>>;
  /** Multi-Color, before the game starts: the host's two colours. The other player gets the remaining two. */
  hostColors: readonly [PlayerColor, PlayerColor] | null;
}

export const MULTI_ROOM_SIZE = 2;

/** Multi-Color rooms keep the host's two colours in `game_state` until the game starts, like Team Up's picks. */
interface MultiLobby {
  lobby: 'multi';
  hostColors: [PlayerColor, PlayerColor];
}

function parseMultiLobby(value: unknown): MultiLobby | null {
  if (!isRecord(value) || value.lobby !== 'multi' || !Array.isArray(value.hostColors)) return null;
  const [first, second] = value.hostColors as unknown[];
  if (!isPlayerColor(first) || !isPlayerColor(second) || first === second) return null;
  return { lobby: 'multi', hostColors: [first, second] };
}

/** Multi-Color: the colours nobody has claimed, i.e. the joiner's two. */
export function remainingColors(taken: readonly PlayerColor[]): PlayerColor[] {
  return PLAYER_COLORS.filter((color) => !taken.includes(color));
}

/**
 * Team Up rooms keep their team picks in `game_state` until the game starts and replaces them, so
 * no extra column is needed. `parseGame` rejects this shape, so such a room still has `game: null`.
 */
interface TeamLobby {
  lobby: 'team';
  teams: Partial<Record<string, Team>>;
}

function isTeam(value: unknown): value is Team {
  return value === 0 || value === 1;
}

function parseTeamLobby(value: unknown): TeamLobby | null {
  if (!isRecord(value) || value.lobby !== 'team' || !isRecord(value.teams)) return null;
  const teams: Partial<Record<string, Team>> = {};
  for (const [userId, team] of Object.entries(value.teams)) if (isTeam(team)) teams[userId] = team;
  return { lobby: 'team', teams };
}

/** The team a seat starts on: by seat colour, so the first four to join split 2 vs 2. */
export function teamOfColor(color: PlayerColor): Team {
  return TEAM_COLORS[0].includes(color) ? 0 : 1;
}

/** The host's pick if there is one, otherwise the team of the seat. */
export function teamOf(room: Pick<Room, 'teamPicks'>, player: Pick<RoomPlayer, 'userId' | 'color'>): Team {
  return room.teamPicks[player.userId] ?? teamOfColor(player.color);
}

export interface RoomPlayer {
  userId: string;
  name: string;
  color: PlayerColor;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // No 0/O or 1/I, which are easy to mix up.
export const CODE_LENGTH = 6;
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
  const game = parseGame(game_state);
  const teamLobby = parseTeamLobby(game_state);
  const multiLobby = parseMultiLobby(game_state);
  return {
    id,
    code,
    name,
    hostId: host_id,
    maxPlayers: max_players,
    status,
    game,
    version,
    mode: multiLobby ? 'multi' : teamLobby ? 'team' : game ? modeOfGame(game) : 'classic',
    teamPicks: teamLobby?.teams ?? {},
    hostColors: multiLobby?.hostColors ?? null,
  };
}

/** A started game's mode: one person on two colours is Multi-Color; teams of different people are Team Up. */
function modeOfGame(game: LudoGame): RoomMode {
  if (!game.players.some((player) => player.team !== undefined)) return 'classic';
  const userIds = game.players.map((player) => player.userId);
  return new Set(userIds).size < userIds.length ? 'multi' : 'team';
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

/**
 * What the host chose when creating: their colour in a regular room, their team in Team Up (four
 * seats), or their two colours in Multi-Color (two seats; the joiner gets the other two).
 */
export type RoomSetup =
  | { mode: 'classic'; color: PlayerColor }
  | { mode: 'team'; team: Team }
  | { mode: 'multi'; colors: readonly [PlayerColor, PlayerColor] };

function lobbyFor(setup: RoomSetup, userId: string): TeamLobby | MultiLobby | undefined {
  if (setup.mode === 'team') return { lobby: 'team', teams: { [userId]: setup.team } };
  if (setup.mode === 'multi') return { lobby: 'multi', hostColors: [setup.colors[0], setup.colors[1]] };
  return undefined;
}

/** A player can host only one open room at a time. */
export async function createRoom(name: string, maxPlayers: number, setup: RoomSetup): Promise<Room> {
  const user = await requireUser();
  if (setup.mode === 'classic' && !isPlayerColor(setup.color)) fail('Choose your token color.');
  if (setup.mode === 'multi' && (setup.colors.length !== 2 || setup.colors[0] === setup.colors[1])) fail('Choose two different colors.');
  const lobby = lobbyFor(setup, user.id);
  if (setup.mode === 'team') maxPlayers = TEAM_ROOM_SIZE;
  if (setup.mode === 'multi') maxPlayers = MULTI_ROOM_SIZE;
  const hostSeat = setup.mode === 'classic' ? setup.color : setup.mode === 'multi' ? setup.colors[0] : defaultColors(TEAM_ROOM_SIZE)[0];
  const hosted = await supabase.from('rooms').select('name, code').eq('host_id', user.id).in('status', ['waiting', 'playing']).limit(1).maybeSingle();
  if (hosted.error) failWith(hosted.error);
  if (isRecord(hosted.data) && typeof hosted.data.name === 'string' && typeof hosted.data.code === 'string') {
    fail(`You already host "${hosted.data.name}" (code ${hosted.data.code}). Rejoin it or close it from Your Rooms first.`);
  }
  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
    const { data, error } = await supabase
      .from('rooms')
      .insert({ code: randomCode(), name: name.trim(), host_id: user.id, max_players: maxPlayers, ...(lobby && { game_state: lobby }) })
      .select(ROOM_COLUMNS)
      .single();
    if (error?.code === UNIQUE_VIOLATION) continue; // That code is taken: try another.
    const room = toRoom(data);
    if (error) failWith(error);
    if (!room) fail();

    const seat = await supabase.from('room_players').insert({ room_id: room.id, user_id: user.id, name: user.name, color: hostSeat });
    if (seat.error) {
      await supabase.from('rooms').delete().eq('id', room.id);
      failWith(seat.error);
    }
    return room;
  }
  return fail('Could not create a room right now. Please try again.');
}

const MODE_NAMES: Record<RoomMode, string> = { classic: 'a regular room', team: 'a Team Up room', multi: 'a Multi-Color room' };

/**
 * Re-joining a room you already have a seat in is allowed, even after the game started.
 * From Team Up or Multi-Color the code must be a room of that kind; from Play with Friends any room
 * can be joined. Team Up: `team` asks for that team, and the host can still move you.
 * Multi-Color: you get the two colours the host didn't choose.
 */
export async function joinRoom(code: string, entry?: { mode: 'team'; team: Team } | { mode: 'multi' }): Promise<Room> {
  const user = await requireUser();
  const { data, error } = await supabase.from('rooms').select(ROOM_COLUMNS).eq('code', normalizeRoomCode(code)).maybeSingle();
  if (error) failWith(error);
  const room = toRoom(data);
  if (!room) return fail('No room has that code. Check it and try again.');
  if (entry && room.mode !== entry.mode) return fail(`That code is for ${MODE_NAMES[room.mode]}. Join it from the matching mode.`);

  const players = await fetchPlayers(room.id);
  if (players.some((player) => player.userId === user.id)) return room;
  if (room.status !== 'waiting') return fail('That game has already started.');
  if (players.length >= room.maxPlayers) return fail('That room is full.');

  const taken = new Set(players.map((player) => player.color));
  const free = (seatColor: PlayerColor) => !taken.has(seatColor);
  const color =
    room.mode === 'multi'
      ? remainingColors(room.hostColors ?? []).find(free)
      : (defaultColors(room.maxPlayers).find(free) ?? PLAYER_COLORS.find(free));
  if (!color) return fail('That room is full.');
  const teamUp = entry?.mode === 'team' ? entry : undefined;

  const seat = await supabase.from('room_players').insert({ room_id: room.id, user_id: user.id, name: user.name, color });
  if (seat.error?.code === UNIQUE_VIOLATION) return fail('Someone just took that seat. Please try again.');
  if (seat.error) failWith(seat.error);

  // Team Up: join the chosen team (or your seat's) if it has space, otherwise the other one, so teams fill 2 vs 2.
  // You're seated either way, and the host can still move you.
  if (room.mode === 'team') {
    const wanted = teamUp?.team ?? teamOfColor(color);
    const hasSpace = (team: Team) => players.filter((player) => teamOf(room, player) === team).length < TEAM_ROOM_SIZE / 2;
    const team = hasSpace(wanted) ? wanted : wanted === 0 ? 1 : 0;
    if (team !== teamOfColor(color)) await setPlayerTeam(room.id, user.id, team).catch(() => undefined);
  }
  return room;
}

/** Team Up, before the game starts: puts a player on a team. The waiting room lets only the host do this. */
export async function setPlayerTeam(roomId: string, userId: string, team: Team): Promise<void> {
  const room = await fetchRoom(roomId);
  if (!room || room.mode !== 'team' || room.status !== 'waiting') fail('Teams can only be changed before the game starts.');
  const lobby: TeamLobby = { lobby: 'team', teams: { ...room.teamPicks, [userId]: team } };
  const { error } = await supabase.from('rooms').update({ game_state: lobby }).eq('id', roomId).eq('status', 'waiting');
  if (error) failWith(error);
}

/** Host exiting closes the room; others can give up their seat only while the room is still waiting. */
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

/** Rooms stay listed until the host closes them or the game ends, so players can step away and rejoin. */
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

/** Team Up: each team's two players take that team's two colours, in seat order. */
function teamSeats(room: Room, players: readonly RoomPlayer[]): PlayerSetup[] {
  if (players.length !== TEAM_ROOM_SIZE) fail(`Team Up needs ${TEAM_ROOM_SIZE} players to start.`);
  return ([0, 1] as const).flatMap((team) => {
    const members = players.filter((player) => teamOf(room, player) === team);
    if (members.length !== TEAM_ROOM_SIZE / 2) fail('Teams must be 2 vs 2 to start.');
    return members.map(({ userId, name }, index) => ({ userId, name, color: TEAM_COLORS[team][index], kind: 'human' as const, team }));
  });
}

/** Multi-Color: the host plays their two chosen colours, the other player the remaining two. */
function multiSeats(room: Room, players: readonly RoomPlayer[]): PlayerSetup[] {
  if (players.length !== MULTI_ROOM_SIZE) fail('Multi-Color needs 2 players to start.');
  const host = players.find((player) => player.userId === room.hostId);
  const guest = players.find((player) => player.userId !== room.hostId);
  if (!host || !guest || !room.hostColors) return fail('This room is missing its colors. Please create a new room.');
  const sides: [RoomPlayer, readonly PlayerColor[]][] = [
    [host, room.hostColors],
    [guest, remainingColors(room.hostColors)],
  ];
  return sides.flatMap(([{ userId, name }, colors], team) => colors.map((color) => ({ userId, name, color, kind: 'human' as const, team })));
}

export async function startRoomGame(room: Room): Promise<void> {
  const players = await fetchPlayers(room.id);
  if (players.length < 2) fail('You need at least 2 players to start.');
  // Read the room again so the latest team picks are used.
  const latest = room.mode === 'team' ? await fetchRoom(room.id) : room;
  if (!latest) return fail('This room was closed.');
  const seats =
    latest.mode === 'team'
      ? teamSeats(latest, players)
      : latest.mode === 'multi'
        ? multiSeats(latest, players)
        : players.map(({ userId, name, color }) => ({ userId, name, color, kind: 'human' as const }));
  const game = createGame(seats);
  const { data, error } = await supabase
    .from('rooms')
    .update({ status: 'playing', game_state: game, version: room.version + 1 })
    .eq('id', room.id)
    .eq('status', 'waiting')
    .select('id');
  if (error) failWith(error);
  if (!data || data.length === 0) fail('The game has already started.');
}

/** Returns null when another phone saved first; the caller should reload the room. */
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

/** Broadcast only, nothing is stored; our own reactions aren't echoed back. */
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

export interface RollSignal {
  gameKey: number;
  actionCount: number;
  value: DiceValue;
}

function isRollSignal(value: unknown): value is RollSignal {
  if (!isRecord(value)) return false;
  return typeof value.gameKey === 'number' && typeof value.actionCount === 'number' && isDiceValue(value.value);
}

export interface RollChannel {
  send: (signal: RollSignal) => void;
  leave: () => void;
}

export function joinRollSignals(roomId: string, onRoll: (signal: RollSignal) => void): RollChannel {
  const channel = supabase
    .channel(`rolls-${roomId}`, { config: { broadcast: { self: false } } })
    .on('broadcast', { event: 'roll' }, ({ payload }) => {
      if (isRollSignal(payload)) onRoll(payload);
    })
    .subscribe();
  return {
    send: (signal) => {
      void channel.send({ type: 'broadcast', event: 'roll', payload: signal }).catch(() => undefined);
    },
    leave: () => {
      void supabase.removeChannel(channel);
    },
  };
}

/** Realtime presence only, nothing is stored; switching to another app counts as away. */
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

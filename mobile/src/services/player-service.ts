/**
 * Player progress in Supabase:
 * - `game_results`: one row per player per finished game (the Game History screen);
 * - `player_stats`: running totals (profile, home bar, leaderboard);
 * - `friends`: people met in online rooms.
 * Who is online right now comes from a Supabase Realtime presence channel; nothing about it is stored.
 * There is no RLS yet, so any signed-in phone could read or change these rows.
 */
import type { PostgrestError, RealtimeChannel } from '@supabase/supabase-js';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { rankPlayers, type LudoGame } from '@/game/ludo-rules';
import { getCachedUser, restoreSession, type User } from '@/services/auth-service';
import { isRecord, type RoomPlayer } from '@/services/room-service';
import { supabase } from '@/services/supabase-client';

// ---------------------------------------------------------------------------------------------------------
// Rewards
// ---------------------------------------------------------------------------------------------------------

export interface Rewards {
  coins: number;
  gems: number;
  chest: boolean;
}

/** What each finishing place earns, saved to the player's totals when the game ends. */
const REWARDS_BY_PLACE: readonly Rewards[] = [
  { coins: 500, gems: 10, chest: true },
  { coins: 200, gems: 3, chest: false },
  { coins: 100, gems: 0, chest: false },
  { coins: 50, gems: 0, chest: false },
];
const NO_REWARDS: Rewards = { coins: 0, gems: 0, chest: false };

export function rewardsForPlace(place: number): Rewards {
  return REWARDS_BY_PLACE[place - 1] ?? REWARDS_BY_PLACE[REWARDS_BY_PLACE.length - 1];
}

export function formatCount(value: number): string {
  return Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// ---------------------------------------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------------------------------------

const NETWORK_ERROR = "Can't reach the game server. Check your connection and try again.";
const TABLE_MISSING_CODES = new Set(['PGRST205', '42P01']);
const UNIQUE_VIOLATION = '23505';

function failWith(error: PostgrestError): never {
  if (__DEV__) console.warn('[player]', error.code, error.message, error.details, error.hint);
  if (TABLE_MISSING_CODES.has(error.code)) {
    throw new Error('Player stats are not set up yet. Run the player SQL migrations in Supabase.');
  }
  if (!error.code) throw new Error(NETWORK_ERROR);
  throw new Error(`Something went wrong on the server (code ${error.code}). Please try again.`);
}

async function requireUser(): Promise<User> {
  const user = await restoreSession();
  if (!user) throw new Error('Please log in again.');
  return user;
}

function numberOr(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

// ---------------------------------------------------------------------------------------------------------
// Player totals
// ---------------------------------------------------------------------------------------------------------

export interface PlayerRecord {
  userId: string;
  name: string;
  coins: number;
  gems: number;
  /** Every finished game, Pass & Play included. */
  matches: number;
  wins: number;
  losses: number;
  /** Games left before they finished (With AI, or a host closing their room mid-game). */
  exits: number;
  captures: number;
  bestScore: number;
}

const STATS_COLUMNS = 'user_id, name, coins, gems, matches, wins, losses, exits, captures, best_score';

export function emptyRecord(user: Pick<User, 'id' | 'name'>): PlayerRecord {
  return { userId: user.id, name: user.name, coins: 0, gems: 0, matches: 0, wins: 0, losses: 0, exits: 0, captures: 0, bestScore: 0 };
}

/** Wins out of the games that were yours to win (Pass & Play has no "you"). Leaving a game counts against it. */
export function winRate(record: Pick<PlayerRecord, 'wins' | 'losses' | 'exits'>): number {
  const decided = record.wins + record.losses + record.exits;
  return decided > 0 ? record.wins / decided : 0;
}

function toRecord(row: unknown): PlayerRecord | null {
  if (!isRecord(row) || typeof row.user_id !== 'string' || typeof row.name !== 'string') return null;
  return {
    userId: row.user_id,
    name: row.name,
    coins: numberOr(row.coins),
    gems: numberOr(row.gems),
    matches: numberOr(row.matches),
    wins: numberOr(row.wins),
    losses: numberOr(row.losses),
    exits: numberOr(row.exits),
    captures: numberOr(row.captures),
    bestScore: numberOr(row.best_score),
  };
}

function toRecordRow(record: PlayerRecord) {
  return {
    user_id: record.userId,
    name: record.name,
    coins: record.coins,
    gems: record.gems,
    matches: record.matches,
    wins: record.wins,
    losses: record.losses,
    exits: record.exits,
    captures: record.captures,
    best_score: record.bestScore,
    updated_at: new Date().toISOString(),
  };
}

/** The signed-in player's totals; a fresh, all-zero record before their first finished game. */
export async function fetchMyRecord(): Promise<PlayerRecord> {
  const user = await requireUser();
  const { data, error } = await supabase.from('player_stats').select(STATS_COLUMNS).eq('user_id', user.id).maybeSingle();
  if (error) failWith(error);
  return toRecord(data) ?? emptyRecord(user);
}

// ---------------------------------------------------------------------------------------------------------
// Game history
// ---------------------------------------------------------------------------------------------------------

export type MatchMode = 'pass_and_play' | 'with_ai' | 'with_friends';
/** 'played': a Pass & Play game; 'left': the player left before the end. */
export type MatchOutcome = 'won' | 'lost' | 'played' | 'left';

/** How the game screen describes the match it is playing, so the result can be saved. */
export interface MatchInfo {
  mode: MatchMode;
  /** Short extra line, e.g. "2 AI · Medium" or "Room 7F3K92". */
  detail: string;
}

export interface MatchResult {
  id: string;
  mode: MatchMode;
  detail: string;
  playerCount: number;
  outcome: MatchOutcome;
  /** 1 for first place; null in Pass & Play. */
  place: number | null;
  winnerName: string;
  score: number;
  coins: number;
  gems: number;
  captures: number;
  durationSeconds: number;
  playedAt: Date;
}

const RESULT_COLUMNS =
  'id, mode, detail, player_count, outcome, place, winner_name, score, coins, gems, captures, duration_seconds, played_at';
export const HISTORY_PAGE_SIZE = 8;

const MATCH_MODES: readonly string[] = ['pass_and_play', 'with_ai', 'with_friends'];
const MATCH_OUTCOMES: readonly string[] = ['won', 'lost', 'played', 'left'];

function toResult(row: unknown): MatchResult | null {
  if (!isRecord(row)) return null;
  const { id, mode, detail, outcome, winner_name, played_at } = row;
  if (typeof id !== 'string' || typeof detail !== 'string' || typeof winner_name !== 'string') return null;
  if (typeof mode !== 'string' || !MATCH_MODES.includes(mode) || typeof outcome !== 'string' || !MATCH_OUTCOMES.includes(outcome)) {
    return null;
  }
  if (typeof played_at !== 'string') return null;
  return {
    id,
    mode: mode as MatchMode,
    detail,
    playerCount: numberOr(row.player_count, 2),
    outcome: outcome as MatchOutcome,
    place: typeof row.place === 'number' ? row.place : null,
    winnerName: winner_name,
    score: numberOr(row.score),
    coins: numberOr(row.coins),
    gems: numberOr(row.gems),
    captures: numberOr(row.captures),
    durationSeconds: numberOr(row.duration_seconds),
    playedAt: new Date(played_at),
  };
}

export type HistoryFilter = 'all' | MatchOutcome;

/** One page of the signed-in player's games, newest first. */
export interface HistoryPage {
  results: MatchResult[];
  /** How many games match the filter in all, for the page numbers. */
  total: number;
}

/** One page (counted from 0) of the signed-in player's games, newest first. */
export async function fetchHistory(filter: HistoryFilter, page: number): Promise<HistoryPage> {
  const user = await requireUser();
  let query = supabase.from('game_results').select(RESULT_COLUMNS, { count: 'exact' }).eq('user_id', user.id);
  if (filter !== 'all') query = query.eq('outcome', filter);
  const from = page * HISTORY_PAGE_SIZE;
  const { data, error, count } = await query.order('played_at', { ascending: false }).range(from, from + HISTORY_PAGE_SIZE - 1);
  if (error) failWith(error);
  const results = (data ?? []).map(toResult).filter((result): result is MatchResult => result !== null);
  return { results, total: count ?? results.length };
}

/**
 * Saves a game for the signed-in player and adds it to their totals: a finished game with its result, or with
 * `left` a game they quit before the end (no rewards, counted as left). Safe to call more than once for the
 * same game: the second save is refused by the database and the totals are left alone.
 */
async function saveMatchResult(game: LudoGame, myColor: string | undefined, match: MatchInfo, left = false): Promise<void> {
  const user = await requireUser();
  const standings = rankPlayers(game);
  const mine = myColor === undefined ? undefined : standings.find((standing) => standing.player.color === myColor);
  const outcome: MatchOutcome = left ? 'left' : !mine ? 'played' : mine.rank === 1 ? 'won' : 'lost';
  // Pass & Play is everyone on one phone, so nobody in it is "you" and it earns nothing; leaving earns nothing.
  const rewards = mine && !left ? rewardsForPlace(mine.rank) : NO_REWARDS;
  const captures = mine?.player.captures ?? 0;
  const score = left ? 0 : (mine?.score ?? 0);

  const { error } = await supabase.from('game_results').insert({
    user_id: user.id,
    game_key: String(game.startedAt),
    mode: match.mode,
    detail: match.detail,
    player_count: game.players.length,
    outcome,
    place: left ? null : (mine?.rank ?? null),
    winner_name: left ? '' : standings[0].player.name,
    score,
    coins: rewards.coins,
    gems: rewards.gems,
    captures,
    duration_seconds: Math.max(0, Math.round((Date.now() - game.startedAt) / 1000)),
  });
  if (error?.code === UNIQUE_VIOLATION) return; // Already saved (e.g. the screen opened twice).
  if (error) failWith(error);

  const before = await fetchMyRecord();
  const after: PlayerRecord = {
    ...before,
    name: user.name,
    coins: before.coins + rewards.coins,
    gems: before.gems + rewards.gems,
    matches: before.matches + 1,
    wins: before.wins + (outcome === 'won' ? 1 : 0),
    losses: before.losses + (outcome === 'lost' ? 1 : 0),
    exits: before.exits + (outcome === 'left' ? 1 : 0),
    captures: before.captures + captures,
    bestScore: Math.max(before.bestScore, score),
  };
  const saved = await supabase.from('player_stats').upsert(toRecordRow(after));
  if (saved.error) failWith(saved.error);
}

function logSaveError(error: unknown) {
  if (__DEV__) console.warn('[player] could not save the result', error);
}

/** Whether leaving this game now should be saved as "left": it was under way, unfinished, and had a "you". */
function isUnfinished(game: LudoGame | null, myColor: string | undefined): game is LudoGame {
  return game !== null && myColor !== undefined && game.phase !== 'finished' && game.lastRoll !== null;
}

/**
 * Saves a game the player is quitting before the end as "left" (e.g. a host closing their room mid-game).
 * Does nothing for a finished game, one nobody has rolled in yet, or Pass & Play.
 */
export function saveLeftMatch(game: LudoGame | null, myColor: string | undefined, match: MatchInfo): void {
  if (match.mode === 'pass_and_play' || !isUnfinished(game, myColor)) return;
  saveMatchResult(game, myColor, match, true).catch(logSaveError);
}

/**
 * Saves the match once, as soon as it finishes. With `saveOnLeave` (games against the AI), closing the
 * screen mid-game, by the Leave button or the phone's back button, saves it as "left".
 * Failures are only logged: they must not spoil the victory screen.
 */
export function useSaveMatchResult(game: LudoGame, myColor: string | undefined, match: MatchInfo | undefined, saveOnLeave = false): void {
  const savedKey = useRef<number | null>(null);
  useEffect(() => {
    if (!match || game.phase !== 'finished' || savedKey.current === game.startedAt) return;
    savedKey.current = game.startedAt;
    saveMatchResult(game, myColor, match).catch(logSaveError);
  }, [game, myColor, match]);

  // The latest values, for the leave check when the screen closes.
  const latest = useRef({ game, myColor, match });
  useEffect(() => {
    latest.current = { game, myColor, match };
  });
  useEffect(() => {
    if (!saveOnLeave) return;
    const current = latest;
    return () => {
      const { game: lastGame, myColor: lastColor, match: lastMatch } = current.current;
      if (lastMatch) saveLeftMatch(lastGame, lastColor, lastMatch);
    };
  }, [saveOnLeave]);
}

// ---------------------------------------------------------------------------------------------------------
// Friends
// ---------------------------------------------------------------------------------------------------------

export interface Friend {
  userId: string;
  name: string;
  lastPlayedAt: Date;
}

function toFriend(row: unknown): Friend | null {
  if (!isRecord(row) || typeof row.friend_id !== 'string' || typeof row.friend_name !== 'string') return null;
  if (typeof row.last_played_at !== 'string') return null;
  return { userId: row.friend_id, name: row.friend_name, lastPlayedAt: new Date(row.last_played_at) };
}

/** Remembers everyone else in the room as a friend of the signed-in player (each phone saves its own side). */
export async function rememberFriends(players: readonly RoomPlayer[]): Promise<void> {
  const me = getCachedUser();
  if (!me) return;
  const now = new Date().toISOString();
  const rows = players
    .filter((player) => player.userId !== me.id)
    .map((player) => ({ user_id: me.id, friend_id: player.userId, friend_name: player.name, last_played_at: now }));
  if (rows.length === 0) return;
  const { error } = await supabase.from('friends').upsert(rows);
  if (error) failWith(error);
}

/** The signed-in player's friends, most recently played with first. */
export async function fetchFriends(): Promise<Friend[]> {
  const user = await requireUser();
  const { data, error } = await supabase
    .from('friends')
    .select('friend_id, friend_name, last_played_at')
    .eq('user_id', user.id)
    .order('last_played_at', { ascending: false });
  if (error) failWith(error);
  return (data ?? []).map(toFriend).filter((friend): friend is Friend => friend !== null);
}

// ---------------------------------------------------------------------------------------------------------
// Leaderboard
// ---------------------------------------------------------------------------------------------------------

export type LeaderboardScope = 'global' | 'friends' | 'week';

export interface LeaderboardEntry {
  userId: string;
  name: string;
  /** All-time for global and friends, this week's for the weekly board. */
  wins: number;
  coins: number;
}

const LEADERBOARD_SIZE = 50;
/** The weekly board adds up rows on the phone, so it reads at most this many of the week's results. */
const WEEK_ROW_LIMIT = 2000;

/** Most wins first; coins break ties. */
function byRank(a: LeaderboardEntry, b: LeaderboardEntry): number {
  return b.wins - a.wins || b.coins - a.coins;
}

/** Monday 00:00 of this week, local time. */
function startOfWeek(now = new Date()): Date {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}

async function fetchWeeklyBoard(): Promise<LeaderboardEntry[]> {
  const { data, error } = await supabase
    .from('game_results')
    .select('user_id, coins, outcome')
    .gte('played_at', startOfWeek().toISOString())
    .limit(WEEK_ROW_LIMIT);
  if (error) failWith(error);
  const totals = new Map<string, { wins: number; coins: number }>();
  for (const row of data ?? []) {
    if (!isRecord(row) || typeof row.user_id !== 'string') continue;
    const total = totals.get(row.user_id) ?? { wins: 0, coins: 0 };
    total.wins += row.outcome === 'won' ? 1 : 0;
    total.coins += numberOr(row.coins);
    totals.set(row.user_id, total);
  }
  const userIds = [...totals.keys()];
  if (userIds.length === 0) return [];
  // Names live in player_stats, so they stay current even if someone renames themselves.
  const names = await supabase.from('player_stats').select('user_id, name').in('user_id', userIds);
  if (names.error) failWith(names.error);
  const nameById = new Map<string, string>();
  for (const row of names.data ?? []) {
    if (isRecord(row) && typeof row.user_id === 'string' && typeof row.name === 'string') nameById.set(row.user_id, row.name);
  }
  return userIds
    .map((userId) => ({ userId, name: nameById.get(userId) ?? 'Player', ...(totals.get(userId) ?? { wins: 0, coins: 0 }) }))
    .filter((entry) => entry.wins > 0 || entry.coins > 0)
    .sort(byRank)
    .slice(0, LEADERBOARD_SIZE);
}

/** Top players by wins, best first. */
export async function fetchLeaderboard(scope: LeaderboardScope): Promise<LeaderboardEntry[]> {
  if (scope === 'week') return fetchWeeklyBoard();
  let query = supabase.from('player_stats').select(STATS_COLUMNS);
  if (scope === 'friends') {
    const user = await requireUser();
    const friends = await fetchFriends();
    query = query.in('user_id', [user.id, ...friends.map((friend) => friend.userId)]);
  }
  const { data, error } = await query
    .order('wins', { ascending: false })
    .order('coins', { ascending: false })
    .limit(LEADERBOARD_SIZE);
  if (error) failWith(error);
  return (data ?? [])
    .map(toRecord)
    .filter((record): record is PlayerRecord => record !== null)
    .map(({ userId, name, wins, coins }) => ({ userId, name, wins, coins }));
}

// ---------------------------------------------------------------------------------------------------------
// Who is online (Realtime presence)
// ---------------------------------------------------------------------------------------------------------

export type PresenceStatus = 'online' | 'in_game';

const PRESENCE_CHANNEL = 'players-online';

let presenceChannel: RealtimeChannel | null = null;
let presenceUserId: string | null = null;
let myPresence: PresenceStatus = 'online';
let onlinePlayers: ReadonlyMap<string, PresenceStatus> = new Map();
const presenceListeners = new Set<() => void>();

function publishPresence(next: ReadonlyMap<string, PresenceStatus>): void {
  onlinePlayers = next;
  presenceListeners.forEach((listener) => listener());
}

function trackMe(): void {
  if (presenceChannel?.state === 'joined') void presenceChannel.track({ status: myPresence }).catch(() => undefined);
}

/** Shows the signed-in player as online to everyone (and lets this phone see who else is). Safe to call often. */
export function goOnline(userId: string): void {
  if (presenceChannel && presenceUserId === userId) return;
  goOffline();
  presenceUserId = userId;
  const channel = supabase.channel(PRESENCE_CHANNEL, { config: { presence: { key: userId } } });
  channel
    .on('presence', { event: 'sync' }, () => {
      const next = new Map<string, PresenceStatus>();
      for (const [key, metas] of Object.entries(channel.presenceState<{ status?: unknown }>())) {
        const inGame = metas.some((meta) => meta.status === 'in_game');
        next.set(key, inGame ? 'in_game' : 'online');
      }
      publishPresence(next);
    })
    .subscribe((state) => {
      if (state === 'SUBSCRIBED') trackMe();
    });
  presenceChannel = channel;
}

/** Stops sharing presence, e.g. on log out. */
export function goOffline(): void {
  if (presenceChannel) void supabase.removeChannel(presenceChannel);
  presenceChannel = null;
  presenceUserId = null;
  publishPresence(new Map());
}

/** Marks the player as busy in a match (or back in the lobby). */
export function setPresenceStatus(status: PresenceStatus): void {
  myPresence = status;
  trackMe();
}

function subscribePresence(listener: () => void): () => void {
  presenceListeners.add(listener);
  return () => presenceListeners.delete(listener);
}

/** Live map of online players' ids to what they are doing; anyone missing is offline. */
export function useOnlinePlayers(): ReadonlyMap<string, PresenceStatus> {
  return useSyncExternalStore(subscribePresence, () => onlinePlayers);
}

// ---------------------------------------------------------------------------------------------------------
// Loading data into a screen
// ---------------------------------------------------------------------------------------------------------

export type Loadable<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: T };

/** Runs `load` on mount (and whenever it changes); `reload` runs it again, e.g. for a retry button. */
export function useLoadable<T>(load: () => Promise<T>): Loadable<T> & { reload: () => void } {
  const [state, setState] = useState<Loadable<T>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    load().then(
      (data) => active && setState({ status: 'ready', data }),
      (error: unknown) => active && setState({ status: 'error', message: error instanceof Error ? error.message : NETWORK_ERROR }),
    );
    return () => {
      active = false;
    };
  }, [load, attempt]);

  const reload = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((count) => count + 1);
  }, []);
  return { ...state, reload };
}

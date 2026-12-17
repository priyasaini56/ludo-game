// There is no RLS yet, so any signed-in phone could read or change these rows.
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PostgrestError, RealtimeChannel } from '@supabase/supabase-js';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { homeCount, rankPlayers, type LudoGame } from '@/game/ludo-rules';
import { getCachedUser, restoreSession, type User } from '@/services/auth-service';
import { isRecord, type RoomPlayer } from '@/services/room-service';
import { supabase } from '@/services/supabase-client';

export interface Rewards {
  coins: number;
  gems: number;
  score: number;
}

export type MatchMode = 'pass_and_play' | 'with_ai' | 'with_friends';

/** What each finishing place earns in each mode; the place reward already includes finishing the match. */
const MATCH_REWARDS: Record<MatchMode, readonly Rewards[]> = {
  pass_and_play: [
    { coins: 30, gems: 1, score: 10 },
    { coins: 20, gems: 0, score: 5 },
    { coins: 10, gems: 0, score: 3 },
    { coins: 5, gems: 0, score: 1 },
  ],
  with_ai: [
    { coins: 50, gems: 1, score: 25 },
    { coins: 30, gems: 0, score: 15 },
    { coins: 15, gems: 0, score: 8 },
    { coins: 5, gems: 0, score: 3 },
  ],
  with_friends: [
    { coins: 100, gems: 1, score: 100 },
    { coins: 60, gems: 0, score: 50 },
    { coins: 35, gems: 0, score: 25 },
    { coins: 20, gems: 0, score: 10 },
  ],
};
const NO_REWARDS: Rewards = { coins: 0, gems: 0, score: 0 };

export function rewardsForPlace(mode: MatchMode, place: number): Rewards {
  const table = MATCH_REWARDS[mode];
  return table[place - 1] ?? table[table.length - 1];
}

/** Given once, when a new player's totals are first created. */
export const WELCOME_REWARD = { coins: 500, gems: 1 } as const;

export function formatCount(value: number): string {
  return Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** "500 coins + 1 diamond". */
export function formatReward(coins: number, gems: number): string {
  const parts = [coins > 0 && `${formatCount(coins)} coins`, gems > 0 && `${gems} ${gems === 1 ? 'diamond' : 'diamonds'}`];
  return parts.filter(Boolean).join(' + ');
}

const NETWORK_ERROR = "Can't reach the game server. Check your connection and try again.";
const TABLE_MISSING_CODES = new Set(['PGRST205', '42P01']);
const UNIQUE_VIOLATION = '23505';

export function failWith(error: PostgrestError): never {
  if (__DEV__) console.warn('[player]', error.code, error.message, error.details, error.hint);
  if (TABLE_MISSING_CODES.has(error.code)) {
    throw new Error('Player stats are not set up yet. Run the player SQL migrations in Supabase.');
  }
  if (!error.code) throw new Error(NETWORK_ERROR);
  throw new Error(`Something went wrong on the server (code ${error.code}). Please try again.`);
}

export async function requireUser(): Promise<User> {
  const user = await restoreSession();
  if (!user) throw new Error('Please log in again.');
  return user;
}

function numberOr(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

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
  /** Running total of place points from every match; the leaderboard ranks by it. */
  score: number;
}

const STATS_COLUMNS = 'user_id, name, coins, gems, matches, wins, losses, exits, captures, score';

export function emptyRecord(user: Pick<User, 'id' | 'name'>): PlayerRecord {
  return { userId: user.id, name: user.name, coins: 0, gems: 0, matches: 0, wins: 0, losses: 0, exits: 0, captures: 0, score: 0 };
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
    score: numberOr(row.score),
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
    score: record.score,
    updated_at: new Date().toISOString(),
  };
}

async function readRecord(userId: string): Promise<PlayerRecord | null> {
  const { data, error } = await supabase.from('player_stats').select(STATS_COLUMNS).eq('user_id', userId).maybeSingle();
  if (error) failWith(error);
  return toRecord(data);
}

/** A new player's first load: the claim row makes sure the welcome reward is only ever given once. */
async function createWithWelcome(user: User): Promise<PlayerRecord> {
  const claim = await supabase
    .from('reward_claims')
    .insert({ user_id: user.id, reward_key: 'welcome', period: 'once', coins: WELCOME_REWARD.coins, gems: WELCOME_REWARD.gems });
  // Another screen created it at the same moment: read what that one saved instead of overwriting it.
  if (claim.error?.code === UNIQUE_VIOLATION) return (await readRecord(user.id)) ?? emptyRecord(user);
  if (claim.error) failWith(claim.error);
  const record: PlayerRecord = { ...emptyRecord(user), coins: WELCOME_REWARD.coins, gems: WELCOME_REWARD.gems };
  const saved = await supabase.from('player_stats').upsert(toRecordRow(record));
  if (saved.error) failWith(saved.error);
  return record;
}

export async function fetchMyRecord(): Promise<PlayerRecord> {
  const user = await requireUser();
  return (await readRecord(user.id)) ?? createWithWelcome(user);
}

/** Only players who got the gift recently see the popup, so long-time players never get it out of the blue. */
const WELCOME_POPUP_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;
const welcomeSeenKey = (userId: string) => `welcome-kit-seen:${userId}`;

/** Whether to show the Welcome Kit popup: the gift was given lately and this phone hasn't shown it yet. */
export async function shouldShowWelcomeKit(): Promise<boolean> {
  const user = await requireUser();
  if ((await AsyncStorage.getItem(welcomeSeenKey(user.id))) !== null) return false;
  const { data, error } = await supabase
    .from('reward_claims')
    .select('claimed_at')
    .eq('user_id', user.id)
    .eq('reward_key', 'welcome')
    .eq('period', 'once')
    .maybeSingle();
  if (error) failWith(error);
  if (!isRecord(data) || typeof data.claimed_at !== 'string') return false;
  return Date.now() - new Date(data.claimed_at).getTime() < WELCOME_POPUP_DAYS * DAY_MS;
}

export async function markWelcomeKitSeen(): Promise<void> {
  const user = getCachedUser();
  if (user) await AsyncStorage.setItem(welcomeSeenKey(user.id), '1');
}

/** Adds coins and diamonds to the signed-in player's wallet; negative amounts spend them. */
export async function creditWallet(coins: number, gems: number): Promise<void> {
  const before = await fetchMyRecord();
  const saved = await supabase.from('player_stats').upsert(toRecordRow({ ...before, coins: before.coins + coins, gems: before.gems + gems }));
  if (saved.error) failWith(saved.error);
}
/** 'played': a Pass & Play game; 'left': the player left before the end. */
export type MatchOutcome = 'won' | 'lost' | 'played' | 'left';

export interface MatchInfo {
  mode: MatchMode;
  /** Short extra line, e.g. "2 AI · Medium" or "Room 7F3K92". */
  detail: string;
  /** Pass & Play has no "you", so this seat (player 1, the phone's owner) earns the place reward. */
  rewardColor?: string;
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

export interface HistoryPage {
  results: MatchResult[];
  /** How many games match the filter in all, for the page numbers. */
  total: number;
}

/** `page` counts from 0. */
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

/** How many of the most recent games to look through for the current win streak. */
const STREAK_LOOKBACK = 100;

/**
 * Wins in a row, counting back from the latest game. Pass & Play games (no "you") are skipped; a loss or
 * leaving a game ends the streak.
 */
export async function fetchWinStreak(): Promise<number> {
  const user = await requireUser();
  const { data, error } = await supabase
    .from('game_results')
    .select('outcome')
    .eq('user_id', user.id)
    .neq('outcome', 'played')
    .order('played_at', { ascending: false })
    .limit(STREAK_LOOKBACK);
  if (error) failWith(error);
  let streak = 0;
  for (const row of data ?? []) {
    if (!isRecord(row) || row.outcome !== 'won') break;
    streak++;
  }
  return streak;
}

/** Safe to call twice for one game: the database rejects the duplicate and the totals stay unchanged. */
async function saveMatchResult(game: LudoGame, myColor: string | undefined, match: MatchInfo, left = false): Promise<void> {
  const user = await requireUser();
  const standings = rankPlayers(game);
  const mine = myColor === undefined ? undefined : standings.find((standing) => standing.player.color === myColor);
  const outcome: MatchOutcome = left ? 'left' : !mine ? 'played' : mine.rank === 1 ? 'won' : 'lost';
  const rewardColor = myColor ?? match.rewardColor;
  const earner = rewardColor === undefined ? undefined : standings.find((standing) => standing.player.color === rewardColor);
  // Leaving earns nothing.
  const rewards = earner && !left ? rewardsForPlace(match.mode, earner.rank) : NO_REWARDS;
  const captures = earner?.player.captures ?? 0;
  const score = rewards.score;

  const { error } = await supabase.from('game_results').insert({
    user_id: user.id,
    game_key: String(game.startedAt),
    mode: match.mode,
    detail: match.detail,
    player_count: game.players.length,
    outcome,
    place: left ? null : (earner?.rank ?? null),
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
    score: before.score + score,
  };
  const saved = await supabase.from('player_stats').upsert(toRecordRow(after));
  if (saved.error) failWith(saved.error);

  // Abandoned matches count for nothing; Pass & Play's seat 1 wins or loses by its place.
  if (outcome === 'left' || !earner) return;
  await recordAchievementMatch(user.id, {
    mode: match.mode,
    won: outcome === 'won' || (outcome === 'played' && earner.rank === 1),
    sixes: earner.player.sixes ?? 0,
    tripleSixes: earner.player.tripleSixes ?? 0,
    captures,
    tokensHome: homeCount(earner.player),
    wasCaptured: (earner.player.timesCaptured ?? 0) > 0,
  });
}

function logSaveError(error: unknown) {
  if (__DEV__) console.warn('[player] could not save the result', error);
}

/** Whether leaving this game now should be saved as "left": it was under way, unfinished, and had a "you". */
function isUnfinished(game: LudoGame | null, myColor: string | undefined): game is LudoGame {
  return game !== null && myColor !== undefined && game.phase !== 'finished' && game.lastRoll !== null;
}

/** Skips finished games, games nobody has rolled in yet, and Pass & Play. */
export function saveLeftMatch(game: LudoGame | null, myColor: string | undefined, match: MatchInfo): void {
  if (match.mode === 'pass_and_play' || !isUnfinished(game, myColor)) return;
  saveMatchResult(game, myColor, match, true).catch(logSaveError);
}

/** With `saveOnLeave`, closing the screen mid-game saves it as "left"; failures are only logged. */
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

export type LeaderboardScope = 'global' | 'friends' | 'week' | 'month';

export interface LeaderboardEntry {
  userId: string;
  name: string;
  /** All-time for global and friends; this week's or this month's for those boards. */
  score: number;
  wins: number;
  coins: number;
}

const LEADERBOARD_SIZE = 50;
/** The weekly and monthly boards add up rows on the phone, so they read at most this many results. */
const WEEK_ROW_LIMIT = 2000;

/** Highest score first; wins, then coins, break ties. */
function byRank(a: LeaderboardEntry, b: LeaderboardEntry): number {
  return b.score - a.score || b.wins - a.wins || b.coins - a.coins;
}

/** Monday 00:00 of this week, local time. */
function startOfWeek(now = new Date()): Date {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}

/** The 1st of this month, 00:00 local time. */
function startOfMonth(now = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

/** Everyone ranked by what they earned since `since`, best first (not cut to the top 50). */
async function fetchPeriodRanking(since: Date): Promise<LeaderboardEntry[]> {
  const { data, error } = await supabase
    .from('game_results')
    .select('user_id, coins, outcome, score')
    .gte('played_at', since.toISOString())
    .limit(WEEK_ROW_LIMIT);
  if (error) failWith(error);
  const totals = new Map<string, { score: number; wins: number; coins: number }>();
  for (const row of data ?? []) {
    if (!isRecord(row) || typeof row.user_id !== 'string') continue;
    const total = totals.get(row.user_id) ?? { score: 0, wins: 0, coins: 0 };
    total.score += numberOr(row.score);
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
    .map((userId) => ({ userId, name: nameById.get(userId) ?? 'Player', ...(totals.get(userId) ?? { score: 0, wins: 0, coins: 0 }) }))
    .filter((entry) => entry.score > 0 || entry.wins > 0)
    .sort(byRank);
}

/** Where the signed-in player stands; `rank` is null when they have no score on this board yet. */
export interface MyStanding {
  rank: number | null;
  entry: LeaderboardEntry;
}

export interface Leaderboard {
  entries: LeaderboardEntry[];
  me: MyStanding;
}

/** All-time board, optionally only some players; the player's own rank is counted even when it is below the top 50. */
async function fetchAllTimeBoard(record: PlayerRecord, userIds?: string[]): Promise<Leaderboard> {
  let query = supabase.from('player_stats').select(STATS_COLUMNS);
  if (userIds) query = query.in('user_id', userIds);
  const { data, error } = await query
    .order('score', { ascending: false })
    .order('wins', { ascending: false })
    .order('coins', { ascending: false })
    .limit(LEADERBOARD_SIZE);
  if (error) failWith(error);
  const entries = (data ?? [])
    .map(toRecord)
    .filter((found): found is PlayerRecord => found !== null)
    .map(({ userId, name, score, wins, coins }) => ({ userId, name, score, wins, coins }));
  const mine: LeaderboardEntry = { userId: record.userId, name: record.name, score: record.score, wins: record.wins, coins: record.coins };
  const index = entries.findIndex((entry) => entry.userId === record.userId);
  if (index >= 0) return { entries, me: { rank: index + 1, entry: entries[index] } };
  let ahead = supabase.from('player_stats').select('user_id', { count: 'exact', head: true }).gt('score', record.score);
  if (userIds) ahead = ahead.in('user_id', userIds);
  const counted = await ahead;
  if (counted.error) failWith(counted.error);
  return { entries, me: { rank: (counted.count ?? 0) + 1, entry: mine } };
}

async function fetchPeriodBoard(since: Date, record: PlayerRecord): Promise<Leaderboard> {
  const ranking = await fetchPeriodRanking(since);
  const index = ranking.findIndex((entry) => entry.userId === record.userId);
  const me: MyStanding =
    index >= 0
      ? { rank: index + 1, entry: ranking[index] }
      : { rank: null, entry: { userId: record.userId, name: record.name, score: 0, wins: 0, coins: 0 } };
  return { entries: ranking.slice(0, LEADERBOARD_SIZE), me };
}

export async function fetchLeaderboard(scope: LeaderboardScope): Promise<Leaderboard> {
  const record = await fetchMyRecord();
  if (scope === 'week') return fetchPeriodBoard(startOfWeek(), record);
  if (scope === 'month') return fetchPeriodBoard(startOfMonth(), record);
  if (scope === 'friends') {
    const friends = await fetchFriends();
    return fetchAllTimeBoard(record, [record.userId, ...friends.map((friend) => friend.userId)]);
  }
  return fetchAllTimeBoard(record);
}

/** Login reward for each day of the 7-day cycle; after day 7 it starts again at day 1. */
export const LOGIN_REWARDS: readonly { coins: number; gems: number }[] = [
  { coins: 50, gems: 0 },
  { coins: 75, gems: 0 },
  { coins: 100, gems: 0 },
  { coins: 125, gems: 0 },
  { coins: 150, gems: 0 },
  { coins: 200, gems: 0 },
  { coins: 250, gems: 1 },
];

type MissionMeasure = 'matches' | 'wins' | 'captures' | 'fullDays';

interface MissionSpec {
  key: string;
  title: string;
  measure: MissionMeasure;
  target: number;
  coins: number;
  gems: number;
}

const DAILY_MISSIONS: readonly MissionSpec[] = [
  { key: 'daily-play-1', title: 'Play 1 match', measure: 'matches', target: 1, coins: 30, gems: 0 },
  { key: 'daily-play-3', title: 'Play 3 matches', measure: 'matches', target: 3, coins: 50, gems: 0 },
  { key: 'daily-win-1', title: 'Win 1 match', measure: 'wins', target: 1, coins: 50, gems: 0 },
  { key: 'daily-capture-3', title: 'Capture 3 opponent tokens', measure: 'captures', target: 3, coins: 40, gems: 0 },
];

const WEEKLY_MISSIONS: readonly MissionSpec[] = [
  { key: 'weekly-play-10', title: 'Play 10 matches', measure: 'matches', target: 10, coins: 150, gems: 0 },
  { key: 'weekly-win-5', title: 'Win 5 matches', measure: 'wins', target: 5, coins: 200, gems: 0 },
  { key: 'weekly-capture-15', title: 'Capture 15 opponent tokens', measure: 'captures', target: 15, coins: 150, gems: 0 },
  { key: 'weekly-daily-3', title: 'Complete all daily missions on 3 different days', measure: 'fullDays', target: 3, coins: 0, gems: 1 },
];

export interface Mission extends MissionSpec {
  progress: number;
  claimed: boolean;
}

export interface LoginState {
  /** Today's day in the 7-day cycle (1 to 7). */
  day: number;
  claimedToday: boolean;
}

export interface RewardsOverview {
  login: LoginState;
  daily: Mission[];
  weekly: Mission[];
}

interface DayTally {
  matches: number;
  wins: number;
  captures: number;
}

/** Local calendar day as YYYY-MM-DD, so days and weeks turn over at the player's own midnight. */
function dayKey(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function measureOf(tally: DayTally, measure: Exclude<MissionMeasure, 'fullDays'>): number {
  return tally[measure];
}

function isFullDay(tally: DayTally): boolean {
  return DAILY_MISSIONS.every((mission) => mission.measure === 'fullDays' || measureOf(tally, mission.measure) >= mission.target);
}

/** Login streak, mission progress (from this week's finished games) and what has been claimed. */
export async function fetchRewards(): Promise<RewardsOverview> {
  const user = await requireUser();
  const now = new Date();
  const today = dayKey(now);
  const yesterday = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  const week = dayKey(startOfWeek(now));

  const [results, claims, lastLogin] = await Promise.all([
    supabase
      .from('game_results')
      .select('outcome, captures, played_at')
      .eq('user_id', user.id)
      .neq('outcome', 'left')
      .gte('played_at', startOfWeek(now).toISOString())
      .limit(WEEK_ROW_LIMIT),
    supabase.from('reward_claims').select('reward_key, period').eq('user_id', user.id).in('period', [today, week]),
    supabase
      .from('reward_claims')
      .select('period, day')
      .eq('user_id', user.id)
      .eq('reward_key', 'login')
      .order('claimed_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (results.error) failWith(results.error);
  if (claims.error) failWith(claims.error);
  if (lastLogin.error) failWith(lastLogin.error);

  const tallies = new Map<string, DayTally>();
  for (const row of results.data ?? []) {
    if (!isRecord(row) || typeof row.played_at !== 'string') continue;
    const key = dayKey(new Date(row.played_at));
    const tally = tallies.get(key) ?? { matches: 0, wins: 0, captures: 0 };
    tally.matches += 1;
    tally.wins += row.outcome === 'won' ? 1 : 0;
    tally.captures += numberOr(row.captures);
    tallies.set(key, tally);
  }
  const todayTally = tallies.get(today) ?? { matches: 0, wins: 0, captures: 0 };
  const weekTally = [...tallies.values()].reduce(
    (sum, tally) => ({ matches: sum.matches + tally.matches, wins: sum.wins + tally.wins, captures: sum.captures + tally.captures }),
    { matches: 0, wins: 0, captures: 0 },
  );
  const fullDays = [...tallies.values()].filter(isFullDay).length;

  const claimed = new Set<string>();
  for (const row of claims.data ?? []) {
    if (isRecord(row) && typeof row.reward_key === 'string' && typeof row.period === 'string') claimed.add(`${row.reward_key}@${row.period}`);
  }
  const toMission = (spec: MissionSpec, tally: DayTally, period: string): Mission => ({
    ...spec,
    progress: Math.min(spec.target, spec.measure === 'fullDays' ? fullDays : measureOf(tally, spec.measure)),
    claimed: claimed.has(`${spec.key}@${period}`),
  });

  // Missing a day starts the cycle again at day 1.
  const last = isRecord(lastLogin.data) ? lastLogin.data : null;
  const lastDay = last ? numberOr(last.day, 1) : 0;
  const login: LoginState =
    last?.period === today
      ? { day: lastDay, claimedToday: true }
      : { day: last?.period === yesterday ? (lastDay % LOGIN_REWARDS.length) + 1 : 1, claimedToday: false };

  return {
    login,
    daily: DAILY_MISSIONS.map((spec) => toMission(spec, todayTally, today)),
    weekly: WEEKLY_MISSIONS.map((spec) => toMission(spec, weekTally, week)),
  };
}

async function recordClaim(row: { reward_key: string; period: string; coins: number; gems: number; day?: number }): Promise<void> {
  const user = await requireUser();
  const { error } = await supabase.from('reward_claims').insert({ user_id: user.id, ...row });
  if (error?.code === UNIQUE_VIOLATION) throw new Error('You have already claimed this reward.');
  if (error) failWith(error);
  await creditWallet(row.coins, row.gems);
}

export async function claimLoginReward(): Promise<void> {
  const { login } = await fetchRewards();
  if (login.claimedToday) throw new Error('You have already claimed today\'s reward. Come back tomorrow!');
  const reward = LOGIN_REWARDS[login.day - 1];
  await recordClaim({ reward_key: 'login', period: dayKey(new Date()), coins: reward.coins, gems: reward.gems, day: login.day });
}

export async function claimMission(key: string): Promise<void> {
  const { daily, weekly } = await fetchRewards();
  const isDaily = daily.some((mission) => mission.key === key);
  const mission = [...daily, ...weekly].find((candidate) => candidate.key === key);
  if (!mission) throw new Error('That mission no longer exists.');
  if (mission.claimed) throw new Error('You have already claimed this reward.');
  if (mission.progress < mission.target) throw new Error('Finish the mission first.');
  const period = isDaily ? dayKey(new Date()) : dayKey(startOfWeek());
  await recordClaim({ reward_key: key, period, coins: mission.coins, gems: mission.gems });
}

export type AchievementCategory = 'gameplay' | 'streak' | 'special';

type ModeCounts = Record<MatchMode, number>;

/** Lifetime totals from completed matches; they only ever go up, so an unlock can never be lost. */
interface AchievementCounters {
  matches: ModeCounts;
  wins: ModeCounts;
  sixes: number;
  tripleSixes: number;
  captures: number;
  tokensHome: number;
  comebackWins: number;
  winStreak: number;
  bestWinStreak: number;
  daysPlayed: number;
  lastPlayedDay: string | null;
}

interface AchievementSpec {
  key: string;
  category: AchievementCategory;
  title: string;
  description: string;
  target: number;
  coins: number;
  gems: number;
  measure: (counters: AchievementCounters) => number;
}

const sumModes = (counts: ModeCounts) => counts.pass_and_play + counts.with_ai + counts.with_friends;
const allWins = (counters: AchievementCounters) => sumModes(counters.wins);
const allMatches = (counters: AchievementCounters) => sumModes(counters.matches);
const bestStreak = (counters: AchievementCounters) => counters.bestWinStreak;
const ALL_ROUNDER_WINS = 5;

function achievement(
  key: string,
  category: AchievementCategory,
  title: string,
  description: string,
  target: number,
  [coins, gems]: [number, number],
  measure: AchievementSpec['measure'],
): AchievementSpec {
  return { key, category, title, description, target, coins, gems, measure };
}

// "With friends" means human opponents: Pass & Play on one phone or an online room.
const ACHIEVEMENTS: readonly AchievementSpec[] = [
  achievement('first-victory', 'gameplay', 'First Victory', 'Win your first match', 1, [500, 0], allWins),
  achievement('rolling-master', 'gameplay', 'Rolling Master', 'Roll a six 50 times', 50, [200, 0], (c) => c.sixes),
  achievement('dice-expert', 'gameplay', 'Dice Expert', 'Roll a six 200 times', 200, [400, 1], (c) => c.sixes),
  achievement('lucky-dice', 'gameplay', 'Lucky Dice', 'Roll three sixes in a row', 1, [150, 0], (c) => c.tripleSixes),
  achievement('first-capture', 'gameplay', 'First Capture', 'Capture your first opponent token', 1, [100, 0], (c) => c.captures),
  achievement('token-hunter', 'gameplay', 'Token Hunter', 'Capture 25 opponent tokens', 25, [250, 1], (c) => c.captures),
  achievement('predator', 'gameplay', 'Predator', 'Capture 100 opponent tokens', 100, [500, 2], (c) => c.captures),
  achievement('home-runner', 'gameplay', 'Home Runner', 'Get 10 tokens safely home', 10, [250, 1], (c) => c.tokensHome),
  achievement('safe-master', 'gameplay', 'Safe Master', 'Get 50 tokens safely home', 50, [500, 2], (c) => c.tokensHome),
  achievement('match-player', 'gameplay', 'Match Player', 'Complete 10 matches', 10, [200, 0], allMatches),
  achievement('match-veteran', 'gameplay', 'Match Veteran', 'Complete 50 matches', 50, [500, 1], allMatches),
  achievement('ludo-legend', 'gameplay', 'Ludo Legend', 'Complete 100 matches', 100, [1000, 2], allMatches),

  achievement('winning-start', 'streak', 'Winning Start', 'Win 2 matches in a row', 2, [150, 0], bestStreak),
  achievement('win-streak-3', 'streak', 'Win Streak III', 'Win 3 matches in a row', 3, [300, 1], bestStreak),
  achievement('hot-streak', 'streak', 'Hot Streak', 'Win 5 matches in a row', 5, [500, 1], bestStreak),
  achievement('unstoppable', 'streak', 'Unstoppable', 'Win 7 matches in a row', 7, [750, 2], bestStreak),
  achievement('dominator', 'streak', 'Dominator', 'Win 10 matches in a row', 10, [1000, 3], bestStreak),
  achievement('perfect-champion', 'streak', 'Perfect Champion', 'Win 15 matches in a row', 15, [1500, 5], bestStreak),

  achievement('social-player', 'special', 'Social Player', 'Play 10 matches with friends', 10, [200, 0], (c) => c.matches.pass_and_play + c.matches.with_friends),
  achievement('friendly-champion', 'special', 'Friendly Champion', 'Win 10 matches with friends', 10, [400, 1], (c) => c.wins.pass_and_play + c.wins.with_friends),
  achievement('home-champion', 'special', 'Home Champion', 'Win 10 Pass & Play matches', 10, [300, 1], (c) => c.wins.pass_and_play),
  achievement('ai-slayer', 'special', 'AI Slayer', 'Win 10 matches against AI', 10, [400, 1], (c) => c.wins.with_ai),
  achievement('online-warrior', 'special', 'Online Warrior', 'Win 10 online matches', 10, [500, 2], (c) => c.wins.with_friends),
  achievement('online-champion', 'special', 'Online Champion', 'Win 50 online matches', 50, [1000, 3], (c) => c.wins.with_friends),
  achievement('all-rounder', 'special', 'All-Rounder', 'Win 5 matches in each of the 3 modes', ALL_ROUNDER_WINS * 3, [500, 2], (c) =>
    Object.values(c.wins).reduce((sum, wins) => sum + Math.min(ALL_ROUNDER_WINS, wins), 0),
  ),
  achievement('regular-player', 'special', 'Regular Player', 'Play on 3 different days', 3, [150, 0], (c) => c.daysPlayed),
  achievement('dedicated-player', 'special', 'Dedicated Player', 'Play on 7 different days', 7, [300, 1], (c) => c.daysPlayed),
  achievement('loyal-player', 'special', 'Loyal Player', 'Play on 30 different days', 30, [750, 2], (c) => c.daysPlayed),
  achievement('comeback-king', 'special', 'Comeback King', 'Win a match after an opponent captured one of your tokens', 1, [300, 1], (c) => c.comebackWins),
  achievement('royal-champion', 'special', 'Royal Champion', 'Win 100 online matches', 100, [2000, 5], (c) => c.wins.with_friends),
];

export const ACHIEVEMENT_COUNT = ACHIEVEMENTS.length;

export interface Achievement extends Omit<AchievementSpec, 'measure'> {
  /** Capped at the target. */
  progress: number;
  claimed: boolean;
}

interface MatchTally {
  mode: MatchMode;
  won: boolean;
  sixes: number;
  tripleSixes: number;
  captures: number;
  tokensHome: number;
  wasCaptured: boolean;
}

function emptyCounters(): AchievementCounters {
  const zero: ModeCounts = { pass_and_play: 0, with_ai: 0, with_friends: 0 };
  return {
    matches: { ...zero },
    wins: { ...zero },
    sixes: 0,
    tripleSixes: 0,
    captures: 0,
    tokensHome: 0,
    comebackWins: 0,
    winStreak: 0,
    bestWinStreak: 0,
    daysPlayed: 0,
    lastPlayedDay: null,
  };
}

/** A completed loss resets the streak; abandoned matches never reach here. */
function addMatch(counters: AchievementCounters, tally: MatchTally, day: string): AchievementCounters {
  const winStreak = tally.won ? counters.winStreak + 1 : 0;
  return {
    matches: { ...counters.matches, [tally.mode]: counters.matches[tally.mode] + 1 },
    wins: { ...counters.wins, [tally.mode]: counters.wins[tally.mode] + (tally.won ? 1 : 0) },
    sixes: counters.sixes + tally.sixes,
    tripleSixes: counters.tripleSixes + tally.tripleSixes,
    captures: counters.captures + tally.captures,
    tokensHome: counters.tokensHome + tally.tokensHome,
    comebackWins: counters.comebackWins + (tally.won && tally.wasCaptured ? 1 : 0),
    winStreak,
    bestWinStreak: Math.max(counters.bestWinStreak, winStreak),
    daysPlayed: counters.daysPlayed + (counters.lastPlayedDay === day ? 0 : 1),
    lastPlayedDay: day,
  };
}

const PROGRESS_COLUMNS =
  'matches_pass_and_play, matches_with_ai, matches_with_friends, wins_pass_and_play, wins_with_ai, wins_with_friends, ' +
  'sixes, triple_sixes, captures, tokens_home, comeback_wins, win_streak, best_win_streak, days_played, last_played_day';

function toCounters(row: unknown): AchievementCounters | null {
  if (!isRecord(row)) return null;
  return {
    matches: { pass_and_play: numberOr(row.matches_pass_and_play), with_ai: numberOr(row.matches_with_ai), with_friends: numberOr(row.matches_with_friends) },
    wins: { pass_and_play: numberOr(row.wins_pass_and_play), with_ai: numberOr(row.wins_with_ai), with_friends: numberOr(row.wins_with_friends) },
    sixes: numberOr(row.sixes),
    tripleSixes: numberOr(row.triple_sixes),
    captures: numberOr(row.captures),
    tokensHome: numberOr(row.tokens_home),
    comebackWins: numberOr(row.comeback_wins),
    winStreak: numberOr(row.win_streak),
    bestWinStreak: numberOr(row.best_win_streak),
    daysPlayed: numberOr(row.days_played),
    lastPlayedDay: typeof row.last_played_day === 'string' ? row.last_played_day : null,
  };
}

function toCountersRow(userId: string, counters: AchievementCounters) {
  return {
    user_id: userId,
    matches_pass_and_play: counters.matches.pass_and_play,
    matches_with_ai: counters.matches.with_ai,
    matches_with_friends: counters.matches.with_friends,
    wins_pass_and_play: counters.wins.pass_and_play,
    wins_with_ai: counters.wins.with_ai,
    wins_with_friends: counters.wins.with_friends,
    sixes: counters.sixes,
    triple_sixes: counters.tripleSixes,
    captures: counters.captures,
    tokens_home: counters.tokensHome,
    comeback_wins: counters.comebackWins,
    win_streak: counters.winStreak,
    best_win_streak: counters.bestWinStreak,
    days_played: counters.daysPlayed,
    last_played_day: counters.lastPlayedDay,
    updated_at: new Date().toISOString(),
  };
}

async function readCounters(userId: string): Promise<AchievementCounters | null> {
  const { data, error } = await supabase.from('achievement_progress').select(PROGRESS_COLUMNS).eq('user_id', userId).maybeSingle();
  if (error) failWith(error);
  return toCounters(data);
}

const HISTORY_SEED_LIMIT = 5000;

/** Players who had games before achievements existed start from their history; dice and comeback stats weren't kept then. */
async function seedCounters(userId: string): Promise<AchievementCounters> {
  const { data, error } = await supabase
    .from('game_results')
    .select('mode, outcome, place, captures, played_at')
    .eq('user_id', userId)
    .neq('outcome', 'left')
    .order('played_at', { ascending: true })
    .limit(HISTORY_SEED_LIMIT);
  if (error) failWith(error);
  let counters = emptyCounters();
  for (const row of data ?? []) {
    if (!isRecord(row) || typeof row.mode !== 'string' || !MATCH_MODES.includes(row.mode) || typeof row.played_at !== 'string') continue;
    const won = row.outcome === 'won' || (row.outcome === 'played' && row.place === 1);
    const tally: MatchTally = {
      mode: row.mode as MatchMode,
      won,
      sixes: 0,
      tripleSixes: 0,
      captures: numberOr(row.captures),
      // A winner has every token home; for other places it wasn't saved.
      tokensHome: won ? 4 : 0,
      wasCaptured: false,
    };
    counters = addMatch(counters, tally, dayKey(new Date(row.played_at)));
  }
  return counters;
}

/** `latest` is a match already in the history: only what history can't tell is added for it. */
async function createCounters(userId: string, latest?: MatchTally): Promise<AchievementCounters> {
  const seeded = await seedCounters(userId);
  const counters: AchievementCounters = latest
    ? {
        ...seeded,
        sixes: seeded.sixes + latest.sixes,
        tripleSixes: seeded.tripleSixes + latest.tripleSixes,
        tokensHome: seeded.tokensHome + latest.tokensHome - (latest.won ? 4 : 0),
        comebackWins: seeded.comebackWins + (latest.won && latest.wasCaptured ? 1 : 0),
      }
    : seeded;
  const { error } = await supabase.from('achievement_progress').insert(toCountersRow(userId, counters));
  // Another screen created it at the same moment: use that one.
  if (error?.code === UNIQUE_VIOLATION) return (await readCounters(userId)) ?? counters;
  if (error) failWith(error);
  return counters;
}

/** Runs once per saved match: game_results' unique game_key already stopped duplicates before this point. */
async function recordAchievementMatch(userId: string, tally: MatchTally): Promise<void> {
  const before = await readCounters(userId);
  // A brand-new row is seeded from history, which already includes this match.
  if (!before) {
    await createCounters(userId, tally);
    return;
  }
  const saved = await supabase.from('achievement_progress').upsert(toCountersRow(userId, addMatch(before, tally, dayKey(new Date()))));
  if (saved.error) failWith(saved.error);
}

const ACHIEVEMENT_PREFIX = 'achievement:';
/** Achievements can be claimed once ever, so they all share this claim period. */
const ONCE = 'once';

export async function fetchAchievements(): Promise<Achievement[]> {
  const user = await requireUser();
  const [counters, claims] = await Promise.all([
    readCounters(user.id).then((found) => found ?? createCounters(user.id)),    supabase.from('reward_claims').select('reward_key').eq('user_id', user.id).eq('period', ONCE).like('reward_key', `${ACHIEVEMENT_PREFIX}%`),
  ]);
  if (claims.error) failWith(claims.error);
  const claimed = new Set<string>();
  for (const row of claims.data ?? []) {
    if (isRecord(row) && typeof row.reward_key === 'string') claimed.add(row.reward_key.slice(ACHIEVEMENT_PREFIX.length));
  }
  return ACHIEVEMENTS.map(({ measure, ...spec }) => ({
    ...spec,
    progress: Math.min(spec.target, measure(counters)),
    claimed: claimed.has(spec.key),
  }));
}

/** The claim row's primary key makes a second claim (from any phone) fail before any coins are added. */
export async function claimAchievement(key: string): Promise<void> {
  const found = (await fetchAchievements()).find((candidate) => candidate.key === key);
  if (!found) throw new Error('That achievement no longer exists.');
  if (found.claimed) throw new Error('You have already claimed this reward.');
  if (found.progress < found.target) throw new Error('Complete the achievement first.');
  await recordClaim({ reward_key: `${ACHIEVEMENT_PREFIX}${key}`, period: ONCE, coins: found.coins, gems: found.gems });
}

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

/** Safe to call often: it does nothing if already online as this user. */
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

export function goOffline(): void {
  if (presenceChannel) void supabase.removeChannel(presenceChannel);
  presenceChannel = null;
  presenceUserId = null;
  publishPresence(new Map());
}

export function setPresenceStatus(status: PresenceStatus): void {
  myPresence = status;
  trackMe();
}

function subscribePresence(listener: () => void): () => void {
  presenceListeners.add(listener);
  return () => presenceListeners.delete(listener);
}

/** Anyone missing from the map is offline. */
export function useOnlinePlayers(): ReadonlyMap<string, PresenceStatus> {
  return useSyncExternalStore(subscribePresence, () => onlinePlayers);
}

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

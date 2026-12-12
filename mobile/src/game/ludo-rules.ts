// Positions count from the owner's start: -1 yard, 0-50 shared track, 51-55 home column, 56 home.
import { PLAYER_COLORS, type DiceValue, type PlayerColor } from '@/types/game';

export const YARD = -1;
export const LAST_TRACK_POSITION = 50;
export const HOME = 56;
export const TOKENS_PER_PLAYER = 4;
export const TRACK_LENGTH = 52;

/** Rolling three sixes in a row forfeits the turn. */
const MAX_SIXES_IN_ROW = 3;

/** Where each colour joins the shared track, counted clockwise from red's start. */
export const START_OFFSET: Record<PlayerColor, number> = { red: 0, green: 13, yellow: 26, blue: 39 };
/** Track cells where tokens can't be captured: the four start cells and the four star cells. */
const SAFE_TRACK_CELLS = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

export type PlayerKind = 'human' | 'bot';
export type BotDifficulty = 'easy' | 'medium' | 'hard';

export interface LudoPlayer {
  color: PlayerColor;
  name: string;
  kind: PlayerKind;
  /** Supabase user id in online rooms; undefined in local games. */
  userId?: string;
  /**
   * Multi-Color Mode: colours with the same team are played by one person. They never capture each
   * other and win together once both have every token home. Undefined in ordinary games.
   */
  team?: number;
  tokens: number[];
  /** Opponent tokens this player has sent back to their yard (optional: older saved games lack it). */
  captures?: number;
  /** Achievement counters for this match (optional: older saved games lack them). */
  sixes?: number;
  tripleSixes?: number;
  timesCaptured?: number;
}

export type GameEvent =
  | { type: 'capture'; by: PlayerColor; victim: PlayerColor }
  | { type: 'home'; color: PlayerColor }
  | { type: 'no-moves'; color: PlayerColor }
  | { type: 'three-sixes'; color: PlayerColor };

export interface LudoGame {
  /** In turn order (clockwise). */
  players: LudoPlayer[];
  turn: number;
  phase: 'roll' | 'move' | 'finished';
  /** The roll waiting to be used, during the 'move' phase. */
  dice: DiceValue | null;
  /** The most recent roll (kept after it is used, so the die keeps showing it). */
  lastRoll: { color: PlayerColor; value: DiceValue } | null;
  sixesInRow: number;
  winner: PlayerColor | null;
  event: GameEvent | null;
  /** Counts every roll and move; lets the screen notice changes and animate once per action. */
  actionCount: number;
  startedAt: number;
  /** The most recent token move (optional: older saved games lack it). */
  lastMove?: LudoMove | null;
}

/** One token: its colour and which of that colour's four tokens. */
export interface TokenRef {
  color: PlayerColor;
  tokenIndex: number;
}

export interface LudoMove {
  color: PlayerColor;
  tokenIndex: number;
  from: number;
  to: number;
  /** The `actionCount` this move produced, to tell whether it is the latest action. */
  action: number;
}

export interface PlayerSetup {
  color: PlayerColor;
  name: string;
  kind: PlayerKind;
  userId?: string;
  /** See `LudoPlayer.team`. */
  team?: number;
}

export class IllegalActionError extends Error {}

/** Same colour, or partners (Multi-Color Mode or Team Up). */
export function sameSide(a: Pick<LudoPlayer, 'color' | 'team'>, b: Pick<LudoPlayer, 'color' | 'team'>): boolean {
  return a.color === b.color || (a.team !== undefined && a.team === b.team);
}

function isFinished(player: LudoPlayer): boolean {
  return player.tokens.every((position) => position === HOME);
}

/**
 * Multi-Color Mode: one person plays both colours of a side, so the side has one turn: one roll, then
 * a move with a token of either colour. Team Up partners are different people and keep their own turns.
 */
export function sharesTurns(game: Pick<LudoGame, 'players'>): boolean {
  const { players } = game;
  if (!players.every((player) => player.team !== undefined)) return false;
  return players.every((a) =>
    players.every((b) => a.team !== b.team || (a.userId === b.userId && a.kind === b.kind && a.name === b.name)),
  );
}

/** A fresh game; players are put in clockwise turn order whatever order they were given in. */
export function createGame(setups: readonly PlayerSetup[], now = Date.now()): LudoGame {
  const players = PLAYER_COLORS.flatMap((color) => {
    const setup = setups.find((player) => player.color === color);
    return setup ? [{ ...setup, tokens: Array.from({ length: TOKENS_PER_PLAYER }, () => YARD) }] : [];
  });
  if (players.length < 2 || players.length !== setups.length) throw new IllegalActionError('A game needs 2–4 players with different colours.');

  return {
    players,
    turn: 0,
    phase: 'roll',
    dice: null,
    lastRoll: null,
    sixesInRow: 0,
    winner: null,
    event: null,
    actionCount: 0,
    startedAt: now,
    lastMove: null,
  };
}

/** Animation steps for the latest move: 0 if it wasn't a move, 2 for leaving the yard, else cells walked. */
export function stepsJustWalked(game: LudoGame): number {
  const move = game.lastMove;
  if (!move || move.action !== game.actionCount) return 0;
  return move.from === YARD ? 2 : move.to - move.from;
}

export function currentPlayer(game: LudoGame): LudoPlayer {
  return game.players[game.turn];
}

/** Shared-track cell (0–51) for a position on the track, or null in the yard, home column or home. */
export function trackCell(color: PlayerColor, position: number): number | null {
  if (position < 0 || position > LAST_TRACK_POSITION) return null;
  return (START_OFFSET[color] + position) % TRACK_LENGTH;
}

export function isSafeCell(cell: number): boolean {
  return SAFE_TRACK_CELLS.has(cell);
}

function canMove(position: number, dice: DiceValue): boolean {
  if (position === YARD) return dice === 6;
  return position + dice <= HOME;
}

/** The colours whose tokens may move this turn: the current one, or in Multi-Color Mode both of the side's. */
function turnPlayers(game: LudoGame): LudoPlayer[] {
  const current = currentPlayer(game);
  return sharesTurns(game) ? game.players.filter((player) => sameSide(player, current)) : [current];
}

export function legalMoves(game: LudoGame): TokenRef[] {
  if (game.phase !== 'move' || game.dice === null) return [];
  const dice = game.dice;
  return turnPlayers(game).flatMap(({ color, tokens }) =>
    tokens.flatMap((position, tokenIndex) => (canMove(position, dice) ? [{ color, tokenIndex }] : [])),
  );
}

export function isLegalMove(game: LudoGame, move: TokenRef): boolean {
  return legalMoves(game).some((legal) => legal.color === move.color && legal.tokenIndex === move.tokenIndex);
}

/**
 * The next player clockwise, skipping colours that already have every token home (only possible with
 * partners, where a finished colour waits for its partner). In Multi-Color Mode the turn goes to the
 * other side, never to the same person's second colour.
 */
function nextTurn(game: LudoGame, players: readonly LudoPlayer[] = game.players): number {
  const shared = sharesTurns(game);
  const current = game.players[game.turn];
  for (let step = 1; step <= players.length; step++) {
    const index = (game.turn + step) % players.length;
    if (isFinished(players[index])) continue;
    if (shared && sameSide(players[index], current)) continue;
    return index;
  }
  return (game.turn + 1) % players.length;
}

export function rollDice(game: LudoGame, value: DiceValue): LudoGame {
  if (game.phase !== 'roll') throw new IllegalActionError('It is not time to roll.');
  const color = currentPlayer(game).color;
  const sixesInRow = value === 6 ? game.sixesInRow + 1 : 0;
  const players = game.players.map((player, index) =>
    index === game.turn && value === 6
      ? {
          ...player,
          sixes: (player.sixes ?? 0) + 1,
          tripleSixes: (player.tripleSixes ?? 0) + (sixesInRow === MAX_SIXES_IN_ROW ? 1 : 0),
        }
      : player,
  );
  const rolled: LudoGame = { ...game, players, lastRoll: { color, value }, actionCount: game.actionCount + 1, event: null };

  if (sixesInRow === MAX_SIXES_IN_ROW) {
    return { ...rolled, turn: nextTurn(game), sixesInRow: 0, dice: null, event: { type: 'three-sixes', color } };
  }
  const withRoll: LudoGame = { ...rolled, phase: 'move', dice: value, sixesInRow };
  if (legalMoves(withRoll).length === 0) {
    return { ...rolled, phase: 'roll', turn: nextTurn(game), sixesInRow: 0, dice: null, event: { type: 'no-moves', color } };
  }
  return withRoll;
}

export function targetPosition(position: number, dice: DiceValue): number {
  return position === YARD ? 0 : position + dice;
}

export function moveToken(game: LudoGame, move: TokenRef): LudoGame {
  if (!isLegalMove(game, move) || game.dice === null) throw new IllegalActionError('That token cannot move.');
  const { tokenIndex } = move;
  const dice = game.dice;
  const moverIndex = game.players.findIndex((player) => player.color === move.color);
  const mover = game.players[moverIndex];
  const target = targetPosition(mover.tokens[tokenIndex], dice);
  const landingCell = trackCell(mover.color, target);
  const canCapture = landingCell !== null && !isSafeCell(landingCell);
  const isHit = (player: LudoPlayer) =>
    canCapture && !sameSide(player, mover) && player.tokens.some((position) => trackCell(player.color, position) === landingCell);
  const victim = game.players.find(isHit)?.color ?? null;
  const players: LudoPlayer[] = [];

  for (const player of game.players) {
    if (player.color === mover.color) {
      const tokens = player.tokens.map((position, index) => (index === tokenIndex ? target : position));
      players.push({ ...player, tokens, captures: (player.captures ?? 0) + (victim ? 1 : 0) });
    } else if (isHit(player)) {
      players.push({
        ...player,
        tokens: player.tokens.map((position) => (trackCell(player.color, position) === landingCell ? YARD : position)),
        timesCaptured: (player.timesCaptured ?? 0) + 1,
      });
    } else {
      players.push(player);
    }
  }

  const reachedHome = target === HOME;
  const event: GameEvent | null = victim
    ? { type: 'capture', by: mover.color, victim }
    : reachedHome
      ? { type: 'home', color: mover.color }
      : null;
  const actionCount = game.actionCount + 1;
  const lastMove: LudoMove = { color: mover.color, tokenIndex, from: mover.tokens[tokenIndex], to: target, action: actionCount };
  const moved: LudoGame = { ...game, players, dice: null, event, actionCount, lastMove };

  const extraTurn = dice === 6 || reachedHome || victim !== null;
  if (isFinished(players[moverIndex])) {
    // With a partner, the side wins only once the partner colour is home too.
    const sideDone = players.every((player) => !sameSide(player, mover) || isFinished(player));
    if (sideDone) return { ...moved, phase: 'finished', winner: mover.color };
    if (sharesTurns(game)) {
      // Multi-Color: the same person still has their other colour, so a bonus roll is kept; the turn now
      // points at that colour so it is never left on a finished one.
      const partner = players.findIndex((player) => sameSide(player, mover) && !isFinished(player));
      return extraTurn ? { ...moved, phase: 'roll', turn: partner } : { ...moved, phase: 'roll', turn: nextTurn(game, players), sixesInRow: 0 };
    }
    // Team Up: this colour has nothing left to move, so any bonus roll passes on instead of being wasted.
    return { ...moved, phase: 'roll', turn: nextTurn(game, players), sixesInRow: 0 };
  }
  return extraTurn
    ? { ...moved, phase: 'roll' }
    : { ...moved, phase: 'roll', turn: nextTurn(game, players), sixesInRow: 0 };
}

export function homeCount(player: LudoPlayer): number {
  return player.tokens.filter((position) => position === HOME).length;
}

/** Points: one per cell travelled, plus bonuses for tokens home, captures and winning. */
const HOME_BONUS = 20;
const CAPTURE_BONUS = 15;
const WIN_BONUS = 50;
/** Cells a token travels from leaving the yard to reaching home. */
const STEPS_TO_HOME = HOME + 1;

function stepsTravelled(player: LudoPlayer): number {
  return player.tokens.reduce((sum, position) => sum + (position === YARD ? 0 : position + 1), 0);
}

/** How far a player is towards winning, from 0 (all in the yard) to 1 (all home). */
export function playerProgress(player: LudoPlayer): number {
  return stepsTravelled(player) / (TOKENS_PER_PLAYER * STEPS_TO_HOME);
}

/** The winning colour, or its partner in Multi-Color Mode. */
function isOnWinningSide(game: LudoGame, player: LudoPlayer): boolean {
  const winner = game.players.find((candidate) => candidate.color === game.winner);
  return winner !== undefined && sameSide(player, winner);
}

export function playerScore(player: LudoPlayer, winner: PlayerColor | null, wonWithPartner = false): number {
  return (
    stepsTravelled(player) +
    homeCount(player) * HOME_BONUS +
    (player.captures ?? 0) * CAPTURE_BONUS +
    (player.color === winner || wonWithPartner ? WIN_BONUS : 0)
  );
}

export interface PlayerStanding {
  player: LudoPlayer;
  score: number;
  rank: number;
}

/**
 * Final (or current) table: the winner first, then everyone else by score. In Multi-Color Mode the
 * winner's partner follows them and both share 1st place, and the other side shares 2nd.
 */
export function rankPlayers(game: LudoGame): PlayerStanding[] {
  const teams = game.players.some((player) => player.team !== undefined);
  const winning = (player: LudoPlayer) => (teams ? isOnWinningSide(game, player) : player.color === game.winner);
  return game.players
    .map((player) => ({ player, score: playerScore(player, game.winner, teams && isOnWinningSide(game, player)) }))
    .sort(
      (a, b) =>
        Number(b.player.color === game.winner) - Number(a.player.color === game.winner) ||
        Number(winning(b.player)) - Number(winning(a.player)) ||
        b.score - a.score,
    )
    .map((standing, index) => ({
      ...standing,
      rank: teams && game.winner !== null ? (winning(standing.player) ? 1 : 2) : index + 1,
    }));
}

export function randomDiceValue(): DiceValue {
  return (Math.floor(Math.random() * 6) + 1) as DiceValue;
}

export function isDiceValue(value: unknown): value is DiceValue {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 6;
}

/** Colours to use for a game of `count` players: opposite corners for two, then clockwise. */
export function defaultColors(count: number): PlayerColor[] {
  if (count === 2) return ['red', 'yellow'];
  return PLAYER_COLORS.slice(0, count);
}

/** Checks that a value read from outside (e.g. the database) really is a game state. */
export function parseGame(value: unknown): LudoGame | null {
  if (typeof value !== 'object' || value === null) return null;
  const game = value as Partial<LudoGame>;
  const validPlayers =
    Array.isArray(game.players) &&
    game.players.length >= 2 &&
    game.players.every(
      (player: unknown) =>
        typeof player === 'object' &&
        player !== null &&
        PLAYER_COLORS.includes((player as LudoPlayer).color) &&
        typeof (player as LudoPlayer).name === 'string' &&
        Array.isArray((player as LudoPlayer).tokens) &&
        (player as LudoPlayer).tokens.length === TOKENS_PER_PLAYER,
    );
  const validPhase = game.phase === 'roll' || game.phase === 'move' || game.phase === 'finished';
  if (!validPlayers || !validPhase || typeof game.turn !== 'number' || typeof game.actionCount !== 'number') return null;
  return value as LudoGame;
}

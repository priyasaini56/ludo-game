// The computer player. Every legal move is played out and the resulting board is scored: progress, tokens
// out of the yard, safety from capture, threats on the opponents, captures and extra turns. A move is then
// drawn at random, weighted towards the better scores, so the play varies from game to game: Easy wanders a
// lot, Medium mostly plays well, Hard nearly always picks one of its best moves after also looking at every
// roll the opponent could make next and their best reply.
import {
  HOME,
  LAST_TRACK_POSITION,
  YARD,
  currentPlayer,
  isSafeCell,
  legalMoves,
  moveToken,
  rollDice,
  sameSide,
  trackCell,
  type BotDifficulty,
  type LudoGame,
  type LudoPlayer,
  type TokenRef,
} from '@/game/ludo-rules';
import type { DiceValue } from '@/types/game';

interface Style {
  /** How far from the best score the choice may stray: higher is more random. */
  temperature: number;
  /** How much the danger to its own tokens counts (0 ignores it). */
  caution: number;
  /** How much its threats on opponent tokens count. */
  aggression: number;
  /** Also look at every roll the opponent could make next and their best reply to it. */
  lookahead: boolean;
}

const STYLES: Record<BotDifficulty, Style> = {
  easy: { temperature: 10, caution: 0.2, aggression: 0, lookahead: false },
  medium: { temperature: 2, caution: 0.8, aggression: 0.5, lookahead: false },
  hard: { temperature: 0.5, caution: 1, aggression: 1, lookahead: true },
};

/** Extra worth of a token that is home, or safe in its home column. */
const HOME_WORTH = 24;
const LANE_WORTH = 8;
/** A captured token loses its progress and must wait for another 6. */
const RESTART_COST = 25;
/** Tokens out of the yard give choices: the first two of a colour matter most. */
const OUT_WORTH = [30, 26, 22, 20];
/** Having at least one token of a colour moving (Multi-Color: keeps both colours in play). */
const COLOUR_ACTIVE_WORTH = 6;
const EXTRA_TURN_WORTH = 9;
const WIN_WORTH = 1000;

/** Chance that one of `attackers`' tokens lands on `cell` on its next roll (6 then 1–6 counted roughly). */
function hitChance(cell: number, attackers: readonly LudoPlayer[]): number {
  let safe = 1;
  for (const attacker of attackers) {
    for (const position of attacker.tokens) {
      if (position < 0 || position > LAST_TRACK_POSITION) continue;
      for (let distance = 1; distance <= 12 && position + distance <= LAST_TRACK_POSITION; distance++) {
        if (trackCell(attacker.color, position + distance) === cell) safe *= 1 - (distance <= 6 ? 1 / 6 : 1 / 36);
      }
    }
  }
  return 1 - safe;
}

/** How good `game` is for `me`'s side: its tokens' worth and safety minus the opponents'. */
function evaluate(game: LudoGame, me: LudoPlayer, style: Style): number {
  const ours = game.players.filter((player) => sameSide(player, me));
  const theirs = game.players.filter((player) => !sameSide(player, me));
  let score = 0;
  for (const player of game.players) {
    const mine = sameSide(player, me);
    // My tokens are at risk from every opponent; theirs only from me (that is my threat on them).
    const attackers = mine ? theirs : ours;
    const weight = mine ? style.caution : style.aggression;
    let out = 0;
    let worth = 0;
    for (const position of player.tokens) {
      if (position === YARD) continue;
      worth += OUT_WORTH[out] ?? 0;
      out++;
      worth += position + 1;
      if (position === HOME) worth += HOME_WORTH;
      else if (position > LAST_TRACK_POSITION) worth += LANE_WORTH;
      else if (weight > 0) {
        const cell = trackCell(player.color, position);
        if (cell !== null && !isSafeCell(cell)) worth -= weight * hitChance(cell, attackers) * (position + 1 + RESTART_COST);
      }
    }
    if (out > 0 && player.tokens.some((position) => position !== HOME)) worth += COLOUR_ACTIVE_WORTH;
    score += mine ? worth : -worth;
  }
  return score;
}

/**
 * The board after the opponent's next turn, averaged over their six possible rolls, each answered with
 * the move that is worst for `me`.
 */
function afterReply(game: LudoGame, me: LudoPlayer, style: Style): number {
  let total = 0;
  for (let value = 1; value <= 6; value++) {
    const rolled = rollDice(game, value as DiceValue);
    const replies = legalMoves(rolled);
    if (replies.length === 0) {
      total += evaluate(rolled, me, style);
      continue;
    }
    let worst = Infinity;
    for (const reply of replies) {
      const next = moveToken(rolled, reply);
      worst = Math.min(worst, next.phase === 'finished' ? -WIN_WORTH : evaluate(next, me, style));
    }
    total += worst;
  }
  return total / 6;
}

function scoreMove(game: LudoGame, move: TokenRef, style: Style): number {
  const me = currentPlayer(game);
  const after = moveToken(game, move);
  // Only the side that just moved can win on its move.
  if (after.phase === 'finished') return WIN_WORTH;
  if (sameSide(currentPlayer(after), me)) return evaluate(after, me, style) + EXTRA_TURN_WORTH;
  return style.lookahead ? afterReply(after, me, style) : evaluate(after, me, style);
}

/**
 * Picks a move: each is scored, then one is drawn at random with better moves far likelier (a softmax at
 * the difficulty's temperature), so equal or near-equal moves are varied rather than always the first.
 * In Multi-Color Mode the moves cover both of the computer's colours.
 */
export function chooseBotMove(game: LudoGame, difficulty: BotDifficulty, random = Math.random): TokenRef | null {
  const moves = legalMoves(game);
  if (moves.length === 0) return null;
  if (moves.length === 1) return moves[0];
  const style = STYLES[difficulty];
  const scores = moves.map((move) => scoreMove(game, move, style));
  const best = Math.max(...scores);
  const weights = scores.map((score) => Math.exp((score - best) / style.temperature));
  let pick = random() * weights.reduce((sum, weight) => sum + weight, 0);
  for (let index = 0; index < moves.length; index++) {
    pick -= weights[index];
    if (pick <= 0) return moves[index];
  }
  return moves[moves.length - 1];
}

/** Why the hinted move is the best one, so the hint can say it in words. */
export type HintReason =
  | { kind: 'win' }
  | { kind: 'capture'; victim: TokenRef['color'] }
  | { kind: 'home' }
  | { kind: 'release' }
  | { kind: 'lane' }
  | { kind: 'escape' }
  | { kind: 'safe' }
  | { kind: 'progress' };

export interface MoveHint {
  move: TokenRef;
  reason: HintReason;
}

/** The paid hint plays stronger than any computer: full caution, full aggression, a look at every reply, no randomness. */
const EXPERT: Style = { temperature: 0, caution: 1.2, aggression: 1, lookahead: true };
/** A token counts as "in danger" when an opponent is about this likely to land on it next turn. */
const DANGER_CHANCE = 0.15;

function dangerAt(game: LudoGame, color: TokenRef['color'], position: number): number {
  if (position < 0 || position > LAST_TRACK_POSITION) return 0;
  const cell = trackCell(color, position);
  if (cell === null || isSafeCell(cell)) return 0;
  const me = game.players.find((player) => player.color === color);
  if (!me) return 0;
  return hitChance(cell, game.players.filter((player) => !sameSide(player, me)));
}

function hintReason(game: LudoGame, move: TokenRef): HintReason {
  const after = moveToken(game, move);
  if (after.phase === 'finished') return { kind: 'win' };
  if (after.event?.type === 'capture') return { kind: 'capture', victim: after.event.victim };
  const from = game.players.find((player) => player.color === move.color)?.tokens[move.tokenIndex] ?? YARD;
  const to = after.players.find((player) => player.color === move.color)?.tokens[move.tokenIndex] ?? from;
  if (to === HOME) return { kind: 'home' };
  if (from === YARD) return { kind: 'release' };
  if (from <= LAST_TRACK_POSITION && to > LAST_TRACK_POSITION) return { kind: 'lane' };
  if (dangerAt(game, move.color, from) >= DANGER_CHANCE && dangerAt(after, move.color, to) < DANGER_CHANCE) return { kind: 'escape' };
  const cell = trackCell(move.color, to);
  if (cell !== null && isSafeCell(cell)) return { kind: 'safe' };
  return { kind: 'progress' };
}

/** The single best move for the player to move now (null when nothing can move), and why. */
export function bestMove(game: LudoGame): MoveHint | null {
  const moves = legalMoves(game);
  if (moves.length === 0) return null;
  let best = moves[0];
  let bestScore = -Infinity;
  for (const move of moves) {
    const score = scoreMove(game, move, EXPERT);
    if (score > bestScore) {
      best = move;
      bestScore = score;
    }
  }
  return { move: best, reason: hintReason(game, best) };
}

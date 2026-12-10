// Rule-based bot: easy moves at random, medium favours captures/home/leaving yard, hard also avoids danger.
import {
  HOME,
  LAST_TRACK_POSITION,
  TRACK_LENGTH,
  YARD,
  currentPlayer,
  isSafeCell,
  legalMoves,
  targetPosition,
  trackCell,
  type BotDifficulty,
  type LudoGame,
} from '@/game/ludo-rules';

function opponentCells(game: LudoGame): number[] {
  const me = currentPlayer(game).color;
  return game.players
    .filter((player) => player.color !== me)
    .flatMap((player) => player.tokens.map((position) => trackCell(player.color, position)))
    .filter((cell): cell is number => cell !== null);
}

function isThreatened(cell: number, opponents: readonly number[]): boolean {
  if (isSafeCell(cell)) return false;
  return opponents.some((from) => {
    const distance = (cell - from + TRACK_LENGTH) % TRACK_LENGTH;
    return distance >= 1 && distance <= 6;
  });
}

function scoreMove(game: LudoGame, tokenIndex: number, difficulty: BotDifficulty): number {
  if (game.dice === null) return 0;
  const me = currentPlayer(game);
  const from = me.tokens[tokenIndex];
  const to = targetPosition(from, game.dice);
  const toCell = trackCell(me.color, to);
  const opponents = opponentCells(game);
  let score = to / 10; // Small preference for progress.

  if (toCell !== null && !isSafeCell(toCell) && opponents.includes(toCell)) score += 60;
  if (to === HOME) score += 50;
  if (from === YARD) score += 35;
  if (to > LAST_TRACK_POSITION && from <= LAST_TRACK_POSITION) score += 25; // Into the home column: safe for good.

  if (difficulty === 'hard') {
    const fromCell = trackCell(me.color, from);
    if (toCell !== null && isThreatened(toCell, opponents)) score -= 30;
    if (toCell !== null && isSafeCell(toCell)) score += 12;
    if (fromCell !== null && isThreatened(fromCell, opponents)) score += 20; // Run away from danger.
  }
  return score;
}

export function chooseBotMove(game: LudoGame, difficulty: BotDifficulty, random = Math.random): number | null {
  const moves = legalMoves(game);
  if (moves.length === 0) return null;
  if (difficulty === 'easy') return moves[Math.floor(random() * moves.length)];

  let best = moves[0];
  let bestScore = -Infinity;
  for (const tokenIndex of moves) {
    const score = scoreMove(game, tokenIndex, difficulty);
    if (score > bestScore) {
      best = tokenIndex;
      bestScore = score;
    }
  }
  return best;
}

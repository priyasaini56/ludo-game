/**
 * Where things sit on the classic 15×15 Ludo board, as [row, column] grid cells (fractions allowed for centres).
 * Corners: red top-left, green top-right, yellow bottom-right, blue bottom-left; play runs clockwise.
 */
import { HOME, LAST_TRACK_POSITION, START_OFFSET, YARD, trackCell } from '@/game/ludo-rules';
import type { PlayerColor } from '@/types/game';

export const GRID_SIZE = 15;

export type GridCell = readonly [row: number, col: number];

/** The 52 shared track cells, clockwise from red's start cell. */
export const TRACK: readonly GridCell[] = [
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7],
  [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14],
  [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7],
  [14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0],
  [6, 0],
];

/** The five home-column cells of each colour, from the track towards the centre. */
export const HOME_COLUMNS: Record<PlayerColor, readonly GridCell[]> = {
  red: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  green: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  yellow: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
  blue: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
};

/** Top-left cell of each colour's 6×6 yard. */
export const YARD_ORIGINS: Record<PlayerColor, GridCell> = {
  red: [0, 0],
  green: [0, 9],
  yellow: [9, 9],
  blue: [9, 0],
};

/** Centres of the four resting spots inside a yard, relative to the yard's top-left cell. */
const YARD_SPOTS: readonly GridCell[] = [[2, 2], [2, 4], [4, 2], [4, 4]];

/** Where finished tokens gather: in their colour's triangle at the centre. */
const HOME_SPOTS: Record<PlayerColor, GridCell> = {
  red: [7.5, 6.85],
  green: [6.85, 7.5],
  yellow: [7.5, 8.15],
  blue: [8.15, 7.5],
};

export function startCell(color: PlayerColor): GridCell {
  return TRACK[START_OFFSET[color]];
}

/** Centre of the cell a token is drawn on, in grid units (add 0.5 to a cell index for its centre). */
export function tokenCenter(color: PlayerColor, position: number, tokenIndex: number): GridCell {
  if (position === YARD) {
    const [row, col] = YARD_ORIGINS[color];
    const [spotRow, spotCol] = YARD_SPOTS[tokenIndex];
    return [row + spotRow, col + spotCol];
  }
  if (position === HOME) return HOME_SPOTS[color];
  const cell = position <= LAST_TRACK_POSITION ? TRACK[trackCell(color, position) ?? 0] : HOME_COLUMNS[color][position - LAST_TRACK_POSITION - 1];
  return [cell[0] + 0.5, cell[1] + 0.5];
}

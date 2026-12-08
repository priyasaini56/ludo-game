export const PLAYER_COLORS = ['red', 'green', 'yellow', 'blue'] as const;

export type PlayerColor = (typeof PLAYER_COLORS)[number];

export type DiceValue = 1 | 2 | 3 | 4 | 5 | 6;

export const PLAYER_COLORS = ['red', 'green', 'yellow', 'blue'] as const;

export type PlayerColor = (typeof PLAYER_COLORS)[number];

export type DiceValue = 1 | 2 | 3 | 4 | 5 | 6;

/** Emoji players can send during a match; only these are accepted from other phones. */
export const REACTION_EMOJIS = ['😂', '😎', '🔥', '👏', '😡', '😭', '🥳', '👋'] as const;

export type ReactionEmoji = (typeof REACTION_EMOJIS)[number];

export interface Reaction {
  /** The colour of the player who sent it; the emoji shows over their corner of the board. */
  color: PlayerColor;
  emoji: ReactionEmoji;
}

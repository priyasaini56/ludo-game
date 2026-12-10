import { useCallback, useEffect, useRef, useState } from 'react';

import { chooseBotMove } from '@/game/ludo-bot';
import {
  createGame,
  currentPlayer,
  moveToken,
  randomDiceValue,
  rollDice,
  stepsJustWalked,
  type BotDifficulty,
  type LudoGame,
  type PlayerSetup,
} from '@/game/ludo-rules';
import { duration } from '@/theme/motion';
import { PLAYER_COLORS, type DiceValue, type PlayerColor } from '@/types/game';

/** Pause before the computer rolls, and before it moves, so players can follow what it does. */
const BOT_ROLL_DELAY_MS = 750;
const BOT_MOVE_DELAY_MS = 650;
/** Dice sound settles at ~0.6 s and the animation starts SOUND_LEAD_MS after it, so bounces match the knocks. */
export const ROLL_ANIMATION_MS = 750;

export interface LudoGameController {
  game: LudoGame;
  /** True while the die tumbles, before the roll is applied. */
  rolling: boolean;
  /** The number being rolled, picked at the tap so the die shows only the final number. */
  pendingRoll: DiceValue | null;
  /** Whether the person holding this phone may act right now. */
  canAct: boolean;
  roll: () => void;
  move: (tokenIndex: number) => void;
}

/** Passed from the setup screens to the game screen as a JSON route param. */
export interface LocalMatchConfig {
  players: PlayerSetup[];
  difficulty: BotDifficulty;
}

const DIFFICULTIES: readonly BotDifficulty[] = ['easy', 'medium', 'hard'];

export function encodeLocalMatch(config: LocalMatchConfig): string {
  return JSON.stringify(config);
}

export function parseLocalMatch(raw: unknown): LocalMatchConfig | null {
  if (typeof raw !== 'string') return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null) return null;
  const { players, difficulty } = value as Partial<Record<keyof LocalMatchConfig, unknown>>;
  if (!DIFFICULTIES.includes(difficulty as BotDifficulty) || !Array.isArray(players)) return null;
  if (players.length < 2 || players.length > PLAYER_COLORS.length) return null;
  const parsed: PlayerSetup[] = [];
  for (const player of players as unknown[]) {
    if (typeof player !== 'object' || player === null) return null;
    const { color, name, kind } = player as Record<string, unknown>;
    if (!(PLAYER_COLORS as readonly unknown[]).includes(color) || typeof name !== 'string') return null;
    if (kind !== 'human' && kind !== 'bot') return null;
    if (parsed.some((seat) => seat.color === color)) return null;
    parsed.push({ color: color as PlayerColor, name, kind });
  }
  return { players: parsed, difficulty: difficulty as BotDifficulty };
}

export function useLocalLudoGame(setups: readonly PlayerSetup[], difficulty: BotDifficulty): LudoGameController & { restart: () => void } {
  const [game, setGame] = useState(() => createGame(setups));
  const [pendingRoll, setPendingRoll] = useState<DiceValue | null>(null);
  const rolling = pendingRoll !== null;
  const rollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const player = currentPlayer(game);
  const isBotTurn = player.kind === 'bot' && game.phase !== 'finished';

  const startRoll = useCallback(() => {
    const value = randomDiceValue();
    setPendingRoll(value);
    rollTimer.current = setTimeout(() => {
      setPendingRoll(null);
      setGame((current) => (current.phase === 'roll' ? rollDice(current, value) : current));
    }, ROLL_ANIMATION_MS);
  }, []);

  useEffect(() => () => {
    if (rollTimer.current) clearTimeout(rollTimer.current);
  }, []);

  useEffect(() => {
    if (!isBotTurn || rolling) return;
    if (game.phase === 'roll') {
      // Let a walking token land before the computer rolls again.
      const timer = setTimeout(startRoll, BOT_ROLL_DELAY_MS + stepsJustWalked(game) * duration.tokenStep);
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(() => {
      setGame((current) => {
        const tokenIndex = chooseBotMove(current, difficulty);
        return tokenIndex === null ? current : moveToken(current, tokenIndex);
      });
    }, BOT_MOVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [isBotTurn, rolling, game, difficulty, startRoll]);

  const canAct = !isBotTurn && !rolling && game.phase !== 'finished';

  return {
    game,
    rolling,
    pendingRoll,
    canAct,
    roll: () => {
      if (canAct && game.phase === 'roll') startRoll();
    },
    move: (tokenIndex) => {
      if (canAct && game.phase === 'move') setGame((current) => moveToken(current, tokenIndex));
    },
    restart: () => {
      if (rollTimer.current) clearTimeout(rollTimer.current);
      setPendingRoll(null);
      setGame(createGame(setups));
    },
  };
}

import { useCallback, useEffect, useRef, useState } from 'react';

import { currentPlayer, isLegalMove, moveToken, randomDiceValue, rollDice, type LudoGame } from '@/game/ludo-rules';
import { ROLL_ANIMATION_MS, type LudoGameController } from '@/hooks/use-local-ludo-game';
import { getCachedUser } from '@/services/auth-service';
import {
  fetchRoom,
  joinReactions,
  joinRollSignals,
  joinRoomPresence,
  saveGameState,
  subscribeToRoom,
  type ReactionChannel,
  type Room,
  type RollChannel,
} from '@/services/room-service';
import type { DiceValue, PlayerColor, Reaction, ReactionEmoji } from '@/types/game';

export type OnlineGameState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'closed' }
  | { status: 'ready'; room: Room; controller: LudoGameController };

/** An opponent's roll seen here; it is saved the moment they tap, so this die tumbles alongside theirs before the result shows. */
function opponentRoll(before: LudoGame | null | undefined, after: LudoGame | null | undefined, myId: string | undefined): DiceValue | null {
  if (!before || !after || before.startedAt !== after.startedAt) return null;
  // In the roll phase the only possible action is a roll, so one step on from it is exactly that roll.
  if (before.phase !== 'roll' || after.actionCount !== before.actionCount + 1 || !after.lastRoll) return null;
  return currentPlayer(before).userId === myId ? null : after.lastRoll.value;
}

export function useOnlineLudoGame(roomId: string): OnlineGameState {
  const [room, setRoomState] = useState<Room | null>(null);
  const roomRef = useRef<Room | null>(null);
  // While set, the board keeps showing `game` and the die tumbles to `value`, then the latest room state shows (any player's roll).
  const [replay, setReplay] = useState<{ game: LudoGame; value: DiceValue } | null>(null);
  const replayTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const replayedRoll = useRef<{ gameKey: number; actionCount: number } | null>(null);
  const rollChannel = useRef<RollChannel | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);
  const [saving, setSaving] = useState(false);
  const myId = getCachedUser()?.id;

  const startReplay = useCallback((before: LudoGame, value: DiceValue) => {
    replayedRoll.current = { gameKey: before.startedAt, actionCount: before.actionCount + 1 };
    setReplay({ game: before, value });
    replayTimer.current = setTimeout(() => {
      replayTimer.current = null;
      setReplay(null);
    }, ROLL_ANIMATION_MS);
  }, []);

  const setRoom = useCallback(
    (next: Room) => {
      const current = roomRef.current;
      // Never step backwards: realtime events and our own saves can arrive in any order.
      if (current && current.version > next.version) return;
      const seen = replayedRoll.current;
      const alreadyTumbled = seen !== null && seen.gameKey === next.game?.startedAt && seen.actionCount === next.game.actionCount;
      const value = replayTimer.current || alreadyTumbled ? null : opponentRoll(current?.game, next.game, myId);
      if (value !== null && current?.game) startReplay(current.game, value);
      roomRef.current = next;
      setRoomState(next);
    },
    [myId, startReplay],
  );

  useEffect(() => {
    let active = true;
    fetchRoom(roomId).then(
      (loaded) => {
        if (!active) return;
        if (loaded) setRoom(loaded);
        else setClosed(true);
      },
      (loadError: unknown) => active && setError(loadError instanceof Error ? loadError.message : 'Could not load the game.'),
    );
    const unsubscribe = subscribeToRoom(roomId, { onRoom: setRoom, onClosed: () => setClosed(true) });
    rollChannel.current = joinRollSignals(roomId, (signal) => {
      const current = roomRef.current?.game;
      if (replayTimer.current || !current || current.phase !== 'roll') return;
      if (current.startedAt !== signal.gameKey || current.actionCount !== signal.actionCount) return;
      if (currentPlayer(current).userId === myId) return;
      startReplay(current, signal.value);
    });
    return () => {
      active = false;
      unsubscribe();
      rollChannel.current?.leave();
      rollChannel.current = null;
      if (replayTimer.current) clearTimeout(replayTimer.current);
      replayTimer.current = null;
    };
  }, [roomId, setRoom, startReplay, myId]);

  if (error) return { status: 'error', message: error };
  if (closed) return { status: 'closed' };
  if (!room?.game) return { status: 'loading' };

  const liveGame = room.game;
  const game = replay?.game ?? liveGame;
  const tumbling = replay !== null;
  const canAct = currentPlayer(game).userId === myId && !tumbling && !saving && game.phase !== 'finished';

  const save = async (next: LudoGame) => {
    setSaving(true);
    try {
      const version = await saveGameState(room.id, room.version, next);
      if (version !== null) setRoom({ ...room, game: next, version });
      else {
        // Another phone saved first: reload the latest state instead of overwriting it.
        const latest = await fetchRoom(room.id);
        if (latest) setRoom(latest);
      }
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save your move.');
    } finally {
      setSaving(false);
    }
  };

  return {
    status: 'ready',
    room,
    controller: {
      game,
      rolling: tumbling,
      pendingRoll: replay?.value ?? null,
      canAct,
      roll: () => {
        if (!canAct || game.phase !== 'roll') return;
        const value = randomDiceValue();
        startReplay(game, value);
        rollChannel.current?.send({ gameKey: game.startedAt, actionCount: game.actionCount, value });
        void save(rollDice(game, value));
      },
      move: (token) => {
        if (canAct && isLegalMove(game, token)) void save(moveToken(game, token));
      },
    },
  };
}

/** Null until the first update arrives, so nobody is wrongly shown as away while connecting. */
export function useRoomPresence(roomId: string | undefined): ReadonlySet<string> | null {
  const [present, setPresent] = useState<ReadonlySet<string> | null>(null);
  useEffect(() => {
    const userId = getCachedUser()?.id;
    if (!roomId || !userId) return;
    return joinRoomPresence(roomId, userId, setPresent);
  }, [roomId]);
  return present;
}

export const REACTION_SHOW_MS = 2200;
/** Stops one player flooding the screen with emoji. */
const REACTION_COOLDOWN_MS = 1200;

export interface ShownReaction extends Reaction {
  /** Changes for every reaction, so a repeat of the same emoji animates again. */
  id: number;
}

/** With a room id reactions go to the other phones; in local games they only show on this screen. */
export function useEmojiReactions(roomId: string | undefined): {
  shown: Partial<Record<PlayerColor, ShownReaction>>;
  react: (color: PlayerColor, emoji: ReactionEmoji) => void;
} {
  const [shown, setShown] = useState<Partial<Record<PlayerColor, ShownReaction>>>({});
  const channel = useRef<ReactionChannel | null>(null);
  const timers = useRef(new Map<PlayerColor, ReturnType<typeof setTimeout>>());
  const lastSentAt = useRef(0);
  const nextId = useRef(1);

  const show = useCallback((reaction: Reaction) => {
    const id = nextId.current++;
    setShown((current) => ({ ...current, [reaction.color]: { ...reaction, id } }));
    const previous = timers.current.get(reaction.color);
    if (previous) clearTimeout(previous);
    timers.current.set(
      reaction.color,
      setTimeout(() => {
        setShown((current) => (current[reaction.color]?.id === id ? { ...current, [reaction.color]: undefined } : current));
      }, REACTION_SHOW_MS),
    );
  }, []);

  useEffect(() => {
    const pending = timers.current;
    if (roomId) channel.current = joinReactions(roomId, show);
    return () => {
      channel.current?.leave();
      channel.current = null;
      pending.forEach(clearTimeout);
    };
  }, [roomId, show]);

  const react = (color: PlayerColor, emoji: ReactionEmoji) => {
    const now = Date.now();
    if (now - lastSentAt.current < REACTION_COOLDOWN_MS) return;
    lastSentAt.current = now;
    show({ color, emoji });
    channel.current?.send({ color, emoji });
  };

  return { shown, react };
}

import { useCallback, useEffect, useRef, useState } from 'react';

import { currentPlayer, moveToken, randomDiceValue, rollDice, type LudoGame } from '@/game/ludo-rules';
import { ROLL_ANIMATION_MS, type LudoGameController } from '@/hooks/use-local-ludo-game';
import { getCachedUser } from '@/services/auth-service';
import { fetchRoom, joinReactions, joinRoomPresence, saveGameState, subscribeToRoom, type ReactionChannel, type Room } from '@/services/room-service';
import type { PlayerColor, Reaction, ReactionEmoji } from '@/types/game';

export type OnlineGameState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'closed' }
  | { status: 'ready'; room: Room; controller: LudoGameController };

/** Follows an online room's game and lets this phone act on its own turns. */
export function useOnlineLudoGame(roomId: string): OnlineGameState {
  const [room, setRoom] = useState<Room | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [saving, setSaving] = useState(false);
  const rollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const myId = getCachedUser()?.id;

  useEffect(() => {
    let active = true;
    // Never step backwards: realtime events and our own saves can arrive in any order.
    const accept = (next: Room) => setRoom((current) => (current && current.version > next.version ? current : next));
    fetchRoom(roomId).then(
      (loaded) => {
        if (!active) return;
        if (loaded) accept(loaded);
        else setClosed(true);
      },
      (loadError: unknown) => active && setError(loadError instanceof Error ? loadError.message : 'Could not load the game.'),
    );
    const unsubscribe = subscribeToRoom(roomId, { onRoom: accept, onClosed: () => setClosed(true) });
    return () => {
      active = false;
      unsubscribe();
      if (rollTimer.current) clearTimeout(rollTimer.current);
    };
  }, [roomId]);

  if (error) return { status: 'error', message: error };
  if (closed) return { status: 'closed' };
  if (!room?.game) return { status: 'loading' };

  const game = room.game;
  const canAct = currentPlayer(game).userId === myId && !rolling && !saving && game.phase !== 'finished';

  const save = async (next: LudoGame) => {
    setSaving(true);
    try {
      const version = await saveGameState(room.id, room.version, next);
      if (version !== null) setRoom((current) => (current ? { ...current, game: next, version } : current));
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
      rolling,
      canAct,
      roll: () => {
        if (!canAct || game.phase !== 'roll') return;
        setRolling(true);
        rollTimer.current = setTimeout(() => {
          setRolling(false);
          void save(rollDice(game, randomDiceValue()));
        }, ROLL_ANIMATION_MS);
      },
      move: (tokenIndex) => {
        if (canAct && game.phase === 'move') void save(moveToken(game, tokenIndex));
      },
    },
  };
}

/**
 * Ids of the room's players who are on its screens right now (this player included), or null until the first
 * update arrives, so nobody is wrongly shown as away while it connects.
 */
export function useRoomPresence(roomId: string | undefined): ReadonlySet<string> | null {
  const [present, setPresent] = useState<ReadonlySet<string> | null>(null);
  useEffect(() => {
    const userId = getCachedUser()?.id;
    if (!roomId || !userId) return;
    return joinRoomPresence(roomId, userId, setPresent);
  }, [roomId]);
  return present;
}

/** How long a reaction stays over its player's corner. */
export const REACTION_SHOW_MS = 2200;
/** Stops one player flooding the screen with emoji. */
const REACTION_COOLDOWN_MS = 1200;

export interface ShownReaction extends Reaction {
  /** Changes for every reaction, so a repeat of the same emoji animates again. */
  id: number;
}

/**
 * Emoji reactions for a match. Online (with a room id) they are sent to the other phones in the room;
 * in local games they just show on this screen. At most one is shown per player at a time.
 */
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

import { useEffect, useRef, useState } from 'react';

import { currentPlayer, moveToken, randomDiceValue, rollDice, type LudoGame } from '@/game/ludo-rules';
import { ROLL_ANIMATION_MS, type LudoGameController } from '@/hooks/use-local-ludo-game';
import { getCachedUser } from '@/services/auth-service';
import { fetchRoom, saveGameState, subscribeToRoom, type Room } from '@/services/room-service';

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

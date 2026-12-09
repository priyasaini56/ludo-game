/**
 * App audio: button taps, plus short game effects for rolls, steps, tokens leaving the yard, captures,
 * tokens reaching home and the win.
 * There is deliberately no background music. The sound files live in assets/sounds; the dice is a real
 * recording trimmed to start on the throw, and the step is one knock cut from it.
 * Players are created up front and take turns, so a sound starts the moment it's asked for.
 * A mute switch is saved on the device. Audio problems never stop the game: every call fails silently.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useEffect, useRef, useSyncExternalStore } from 'react';

import buttonTap from '@/assets/sounds/button-tap.wav';
import capture from '@/assets/sounds/capture.wav';
import diceRoll from '@/assets/sounds/dice-roll.wav';
import rolledSix from '@/assets/sounds/rolled-six.wav';
import tokenHome from '@/assets/sounds/token-home.wav';
import tokenMove from '@/assets/sounds/token-move.wav';
import tokenOut from '@/assets/sounds/token-out.wav';
import victory from '@/assets/sounds/victory.wav';
import { stepsJustWalked, type LudoGame } from '@/game/ludo-rules';
import { duration } from '@/theme/motion';
import { successFeedback, tapFeedback } from '@/utils/vibration-feedback';

export type SoundEffect = 'tap' | 'roll' | 'six' | 'move' | 'out' | 'capture' | 'home' | 'victory';

const EFFECT_SOURCES: Record<SoundEffect, number> = {
  tap: buttonTap,
  roll: diceRoll,
  six: rolledSix,
  move: tokenMove,
  out: tokenOut,
  capture,
  home: tokenHome,
  victory,
};
const EFFECT_VOLUME: Record<SoundEffect, number> = { tap: 0.5, roll: 0.8, six: 0.8, move: 0.8, out: 1, capture: 0.8, home: 0.8, victory: 0.8 };
/** Players per sound, used in turn, so a quick repeat (token steps, fast taps) never waits on one still finishing. */
const PLAYERS_PER_EFFECT: Record<SoundEffect, number> = { tap: 2, roll: 1, six: 1, move: 3, out: 1, capture: 1, home: 1, victory: 1 };
/**
 * Phones take a moment to get a sound out of the speaker (around 100 ms on Android). Sounds tied to a
 * visual beat start this much earlier than it, or the visual waits this long after the sound.
 */
export const SOUND_LEAD_MS = 100;
/** Extra wait after a sound's length before rewinding it, so it is never cut short. */
const REWIND_MARGIN_MS = 120;
/** Used until a player knows its own length. */
const FALLBACK_LENGTH_MS: Record<SoundEffect, number> = { tap: 70, roll: 820, six: 800, move: 80, out: 250, capture: 900, home: 1200, victory: 3000 };
const MUTED_KEY = 'ludo-arena:sound-muted';
/** A roll seen within this long after our own die started tumbling is ours (its sound already played). */
const OWN_ROLL_WINDOW_MS = 2000;

let muted = false;
let audioModeSet = false;
const pools = new Map<SoundEffect, { players: AudioPlayer[]; next: number }>();
const rewindTimers = new Map<AudioPlayer, ReturnType<typeof setTimeout>>();
const listeners = new Set<() => void>();

void AsyncStorage.getItem(MUTED_KEY).then(
  (saved) => saved === '1' && applyMuted(true),
  () => undefined,
);

function prepareAudio(): void {
  if (audioModeSet) return;
  audioModeSet = true;
  // Respect the silent switch and let the player's own music keep going.
  void setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => undefined);
}

function safely(action: () => void): void {
  try {
    action();
  } catch {
    // Audio is a nice-to-have; a failure here must never break the game.
  }
}

function createEffectPlayer(effect: SoundEffect): AudioPlayer {
  const player = createAudioPlayer(EFFECT_SOURCES[effect]);
  player.volume = EFFECT_VOLUME[effect];
  // Android reports a sound's end late, and reacting to that report replayed sounds forever or cut off the
  // next one, so players are rewound on our own timer instead (see playSound).
  player.loop = false;
  return player;
}

function poolFor(effect: SoundEffect) {
  let pool = pools.get(effect);
  if (!pool) {
    pool = { players: Array.from({ length: PLAYERS_PER_EFFECT[effect] }, () => createEffectPlayer(effect)), next: 0 };
    pools.set(effect, pool);
  }
  return pool;
}

/** Loads every sound ahead of time; the first play of each would otherwise lag while it loads. */
export function preloadSounds(): void {
  prepareAudio();
  safely(() => (Object.keys(EFFECT_SOURCES) as SoundEffect[]).forEach(poolFor));
}

/** Silences game sounds still playing when leaving the match (a button's own click is left to finish). */
export function stopGameSounds(): void {
  for (const [effect, pool] of pools) {
    if (effect === 'tap') continue;
    for (const player of pool.players) {
      safely(() => {
        player.pause();
        void player.seekTo(0).catch(() => undefined);
      });
    }
  }
}

export function playSound(effect: SoundEffect): void {
  if (muted) return;
  prepareAudio();
  safely(() => {
    const pool = poolFor(effect);
    const player = pool.players[pool.next];
    pool.next = (pool.next + 1) % pool.players.length;
    const pending = rewindTimers.get(player);
    if (pending) clearTimeout(pending);
    // Normally already rewound by its timer; only seek now if it wasn't (that costs a little time).
    if (player.currentTime > 0.01) void player.seekTo(0).catch(() => undefined);
    player.play();
    // Pause and rewind just after it ends, so the next play starts instantly.
    const lengthMs = player.duration > 0 ? player.duration * 1000 : FALLBACK_LENGTH_MS[effect];
    rewindTimers.set(
      player,
      setTimeout(() => {
        rewindTimers.delete(player);
        safely(() => player.pause());
        void player.seekTo(0).catch(() => undefined);
      }, lengthMs + REWIND_MARGIN_MS),
    );
  });
}

function applyMuted(next: boolean): void {
  muted = next;
  listeners.forEach((listener) => listener());
}

export function setSoundMuted(next: boolean): void {
  applyMuted(next);
  void AsyncStorage.setItem(MUTED_KEY, next ? '1' : '0').catch(() => undefined);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Whether sound is switched off; re-renders when it changes. */
export function useSoundMuted(): boolean {
  return useSyncExternalStore(subscribe, () => muted);
}

function tokensChanged(before: LudoGame, after: LudoGame): boolean {
  return after.players.some((player, p) => player.tokens.some((position, t) => before.players[p]?.tokens[t] !== position));
}

/**
 * Plays the right effect (plus a vibration) for each action in a match. Steps and leaving the yard are
 * played by the board's tokens as they move; captures, tokens home and the win wait until the walking token has landed.
 */
export function useGameSounds(game: LudoGame, rolling: boolean): void {
  const previous = useRef(game);
  const ownRollAt = useRef(0);
  const landingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    preloadSounds();
    return () => {
      if (landingTimer.current) clearTimeout(landingTimer.current);
      stopGameSounds();
    };
  }, []);

  useEffect(() => {
    if (!rolling) return;
    ownRollAt.current = Date.now();
    playSound('roll');
  }, [rolling]);

  useEffect(() => {
    const before = previous.current;
    previous.current = game;
    if (before.actionCount === game.actionCount && before.startedAt === game.startedAt) return;

    if (!tokensChanged(before, game)) {
      if (game.lastRoll === before.lastRoll) return;
      // Someone else's roll in an online game (our own already rattled while the die tumbled).
      if (Date.now() - ownRollAt.current > OWN_ROLL_WINDOW_MS) playSound('roll');
      // The die has landed on a 6 (not the third one in a row, which loses the turn).
      if (game.lastRoll?.value === 6 && game.event?.type !== 'three-sixes') playSound('six');
      return;
    }

    const onLanding = () => {
      if (game.phase === 'finished') {
        playSound('victory');
        successFeedback();
      } else if (game.event?.type === 'capture') {
        playSound('capture');
        tapFeedback();
      } else if (game.event?.type === 'home') {
        playSound('home');
        successFeedback();
      }
    };
    if (landingTimer.current) clearTimeout(landingTimer.current);
    landingTimer.current = setTimeout(onLanding, stepsJustWalked(game) * duration.tokenStep);
  }, [game]);
}

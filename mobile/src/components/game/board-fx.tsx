import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { AppText } from '@/components/ui/app-text';
import { currentPlayer, type LudoGame } from '@/game/ludo-rules';
import type { ShownReaction } from '@/hooks/use-online-ludo-game';
import type { PlayerColor } from '@/types/game';
import { cn } from '@/utils/class-names';

// --- emoji reactions ---------------------------------------------------------------------

/** Reactions show over the middle of the sender's yard: 3 cells in from that corner of the 15-cell board. */
const YARD_CENTRE = 3 / 15;
const REACTION_CORNER: Record<PlayerColor, readonly [x: number, y: number]> = {
  red: [YARD_CENTRE, YARD_CENTRE],
  green: [1 - YARD_CENTRE, YARD_CENTRE],
  yellow: [1 - YARD_CENTRE, 1 - YARD_CENTRE],
  blue: [YARD_CENTRE, 1 - YARD_CENTRE],
};
const REACTION_BUBBLE_SIZE = 58;
const REACTION_BORDER: Record<PlayerColor, string> = {
  red: 'border-player-red',
  green: 'border-player-green',
  yellow: 'border-player-yellow',
  blue: 'border-player-blue',
};
/** Little copies of the emoji that float up out of the bubble: sideways drift, delay. */
const FLOATERS = [
  [-26, 0],
  [22, 180],
  [-6, 360],
] as const;

/** A copy of the emoji drifting up and fading, like a live-stream reaction. */
function Floater({ emoji, drift, delayMs }: { emoji: string; drift: number; delayMs: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(delayMs, withTiming(1, { duration: 1300, easing: Easing.out(Easing.quad) })));
  }, [t, delayMs]);
  const style = useAnimatedStyle(() => {
    const v = t.get();
    return {
      opacity: v === 0 ? 0 : v < 0.2 ? v * 5 : 1 - (v - 0.2) / 0.8,
      transform: [
        { translateX: drift * v + Math.sin(v * Math.PI * 3) * 6 },
        { translateY: -70 * v },
        { scale: 0.5 + v * 0.3 },
        { rotate: `${drift * v}deg` },
      ],
    };
  });
  return (
    <Animated.View pointerEvents="none" className="absolute self-center" style={[{ top: 8 }, style]}>
      <AppText style={{ fontSize: 20, lineHeight: 26 }}>{emoji}</AppText>
    </Animated.View>
  );
}

/** The sender's emoji: pops in with a wobble, pulses a ring, bobs, and sends little copies floating up. */
export function ReactionBubble({ reaction, boardSize, showMs }: { reaction: ShownReaction; boardSize: number; showMs: number }) {
  const pop = useSharedValue(0);
  const wobble = useSharedValue(0);
  const bob = useSharedValue(0);
  const ring = useSharedValue(0);
  useEffect(() => {
    pop.set(withSequence(withSpring(1, { damping: 7, stiffness: 260 }), withDelay(showMs - 700, withTiming(0, { duration: 300 }))));
    wobble.set(withSequence(withTiming(-14, { duration: 90 }), withTiming(12, { duration: 110 }), withTiming(-8, { duration: 110 }), withTiming(0, { duration: 140 })));
    bob.set(withRepeat(withTiming(1, { duration: 520, easing: Easing.inOut(Easing.sin) }), -1, true));
    ring.set(withRepeat(withTiming(1, { duration: 900, easing: Easing.out(Easing.quad) }), 3, false));
  }, [pop, wobble, bob, ring, showMs]);

  const bubbleStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, pop.get() * 1.5),
    transform: [{ translateY: -4 * bob.get() }, { scale: pop.get() }, { rotate: `${wobble.get()}deg` }],
  }));
  const ringStyle = useAnimatedStyle(() => ({ opacity: pop.get() > 0.5 ? 0.7 * (1 - ring.get()) : 0, transform: [{ scale: 1 + ring.get() * 0.7 }] }));
  const [x, y] = REACTION_CORNER[reaction.color];
  return (
    <View
      pointerEvents="none"
      className="absolute z-10 items-center justify-center"
      style={{
        width: REACTION_BUBBLE_SIZE,
        height: REACTION_BUBBLE_SIZE,
        left: x * boardSize - REACTION_BUBBLE_SIZE / 2,
        top: y * boardSize - REACTION_BUBBLE_SIZE / 2,
      }}>
      <Animated.View className={cn('absolute inset-0 rounded-full border-2', REACTION_BORDER[reaction.color])} style={ringStyle} />
      {FLOATERS.map(([drift, delayMs]) => (
        <Floater key={delayMs} emoji={reaction.emoji} drift={drift} delayMs={delayMs + 150} />
      ))}
      <Animated.View
        className={cn('h-full w-full items-center justify-center rounded-full border-2 bg-glass shadow-glow-gold', REACTION_BORDER[reaction.color])}
        style={bubbleStyle}>
        <AppText style={{ fontSize: 30, lineHeight: 38 }}>{reaction.emoji}</AppText>
      </Animated.View>
    </View>
  );
}

// --- Gen Z stickers ----------------------------------------------------------------------

type StickerMood = 'capture' | 'six' | 'home' | 'oops' | 'bot' | 'idle';
type Entrance = 'pop' | 'slide' | 'drop' | 'spin' | 'stretch';

const LINES: Record<StickerMood, readonly string[]> = {
  capture: ['bro got cooked 💀', "it's so over 😭", 'skill issue 🤭', 'caught in 4K 📸', 'emotional damage 💔', 'sent to the shadow realm 👻', 'no mercy fr 😤'],
  six: ['no cap 🧢', 'SHEESH 🔥', 'we ball 🏀', "it's giving luck 🍀", 'built different 😤', 'cheat code? 👀', 'aura +1000 ✨'],
  home: ['slay 💅', 'W move 🏆', 'main character ✨', 'ate & left no crumbs 🍽️', 'certified legend 👑', 'GG EZ 😎'],
  oops: ['bruh 💀', 'not the dice 😭', 'the dice said no 🙅', 'touch grass 🌱', 'pain. 🥲'],
  bot: ['beep boop 🤖', 'npc move 🤖', 'calculated 🧠', 'AI be wildin 🤪', 'robot rizz 🤖✨'],
  idle: ['roll it bestie 🎲', 'the suspense 😩', 'waiting era ⏳', 'hello?? 👀', 'any day now 🐢', 'thinking hard 🤔'],
};
/** Bright sticker faces, picked at random. */
const FACES = [
  'bg-gradient-gold border-gold-pale',
  'bg-burgundy border-player-red-light',
  'bg-emerald border-player-green-light',
  'bg-mode-blue-face border-mode-blue',
  'bg-night-deep border-gold-light',
] as const;
const TEXT_TONE: Record<(typeof FACES)[number], 'onGold' | 'default'> = {
  'bg-gradient-gold border-gold-pale': 'onGold',
  'bg-burgundy border-player-red-light': 'default',
  'bg-emerald border-player-green-light': 'default',
  'bg-mode-blue-face border-mode-blue': 'default',
  'bg-night-deep border-gold-light': 'default',
};
const ENTRANCES: readonly Entrance[] = ['pop', 'slide', 'drop', 'spin', 'stretch'];
/** Where stickers may land (share of board size): around the edges, clear of the centre popup. */
const SPOTS = [
  [0.27, 0.1],
  [0.73, 0.1],
  [0.27, 0.9],
  [0.73, 0.9],
  [0.12, 0.5],
  [0.88, 0.5],
  [0.5, 0.06],
  [0.5, 0.94],
] as const;
/** How likely each kind of moment is to get a sticker, so they stay a surprise. */
const CHANCE: Record<StickerMood, number> = { capture: 0.8, six: 0.45, home: 0.85, oops: 0.9, bot: 0.25, idle: 1 };
const STICKER_MS = 2300;
const IDLE_MS = 14000;
const MAX_STICKERS = 2;

interface Sticker {
  id: number;
  text: string;
  spot: readonly [number, number];
  tilt: number;
  face: (typeof FACES)[number];
  entrance: Entrance;
}

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function StickerView({ sticker, boardSize }: { sticker: Sticker; boardSize: number }) {
  const enter = useSharedValue(0);
  const leave = useSharedValue(0);
  const jiggle = useSharedValue(0);
  useEffect(() => {
    enter.set(withSpring(1, { damping: 8, stiffness: 180 }));
    jiggle.set(withDelay(400, withRepeat(withSequence(withTiming(1, { duration: 140 }), withTiming(-1, { duration: 140 }), withTiming(0, { duration: 140 })), 2)));
    leave.set(withDelay(STICKER_MS - 350, withTiming(1, { duration: 320, easing: Easing.in(Easing.quad) })));
  }, [enter, leave, jiggle]);

  const from = sticker.spot[0] < 0.5 ? -1 : 1;
  const entrance = sticker.entrance;
  const style = useAnimatedStyle(() => {
    const v = enter.get();
    const l = leave.get();
    const gone = 1 - v;
    // Each entrance moves, spins or squashes the sticker into place; then it jiggles and floats away.
    const slideX = entrance === 'slide' ? gone * from * 120 : 0;
    const dropY = entrance === 'drop' ? gone * -90 : 0;
    const spin = entrance === 'spin' ? gone * 360 : entrance === 'slide' ? gone * from * 40 : 0;
    const scale = entrance === 'pop' || entrance === 'spin' ? v : 1;
    const scaleX = entrance === 'stretch' ? 0.3 + v * 0.7 : 1;
    const scaleY = entrance === 'stretch' ? 1.6 - v * 0.6 : 1;
    return {
      opacity: Math.min(1, v * 2) * (1 - l),
      transform: [
        { translateX: slideX },
        { translateY: dropY - l * 24 },
        { rotate: `${spin + sticker.tilt + jiggle.get() * 5}deg` },
        { scale: scale * (1 - l * 0.3) },
        { scaleX },
        { scaleY },
      ],
    };
  });
  return (
    <View
      pointerEvents="none"
      className="absolute items-center"
      style={{ left: sticker.spot[0] * boardSize - 80, top: sticker.spot[1] * boardSize - 16, width: 160 }}>
      <Animated.View className={cn('rounded-full border-2 px-3 py-1 shadow-soft', sticker.face)} style={style}>
        <AppText variant="label" tone={TEXT_TONE[sticker.face]} numberOfLines={1}>
          {sticker.text}
        </AppText>
      </Animated.View>
    </View>
  );
}

/** What just happened, as a sticker mood, or null for nothing worth a sticker. */
function moodOf(game: LudoGame): StickerMood | null {
  const event = game.event;
  if (event?.type === 'capture') return 'capture';
  if (event?.type === 'home') return 'home';
  if (event?.type === 'three-sixes') return 'oops';
  if (game.phase === 'move' && game.dice === 6) return 'six';
  const move = game.lastMove;
  if (move && move.action === game.actionCount && game.players.find((player) => player.color === move.color)?.kind === 'bot') return 'bot';
  return null;
}

/** Fun Gen Z stickers that pop up around the board at random. `delayMs` waits for a walking token to land. */
export function VibeStickers({ game, boardSize, delayMs }: { game: LudoGame; boardSize: number; delayMs: number }) {
  const [stickers, setStickers] = useState<Sticker[]>([]);
  const nextId = useRef(1);
  const lastLine = useRef('');
  const delayRef = useRef(delayMs);
  useEffect(() => {
    delayRef.current = delayMs;
  });

  const spawnRef = useRef<(mood: StickerMood) => void>(() => undefined);
  useEffect(() => {
    spawnRef.current = (mood) => {
      let text = pick(LINES[mood]);
      if (text === lastLine.current) text = pick(LINES[mood]);
      lastLine.current = text;
      const sticker: Sticker = {
        id: nextId.current++,
        text,
        spot: pick(SPOTS),
        tilt: Math.round(Math.random() * 20 - 10),
        face: pick(FACES),
        entrance: pick(ENTRANCES),
      };
      setStickers((current) => [...current.slice(-(MAX_STICKERS - 1)), sticker]);
      setTimeout(() => setStickers((current) => current.filter((item) => item.id !== sticker.id)), STICKER_MS);
    };
  });

  // Big moments (and some computer moves) may get a sticker once the token has landed.
  const mood = moodOf(game);
  useEffect(() => {
    if (!mood || game.phase === 'finished' || Math.random() > CHANCE[mood]) return;
    const timer = setTimeout(() => spawnRef.current(mood), delayRef.current + 250);
    return () => clearTimeout(timer);
  }, [mood, game.actionCount, game.phase]);

  // A human taking ages to roll gets a gentle nudge (once per turn).
  const waitingOnHuman = game.phase === 'roll' && currentPlayer(game).kind === 'human';
  useEffect(() => {
    if (!waitingOnHuman) return;
    const timer = setTimeout(() => spawnRef.current('idle'), IDLE_MS);
    return () => clearTimeout(timer);
  }, [waitingOnHuman, game.actionCount]);

  return (
    <>
      {stickers.map((sticker) => (
        <StickerView key={sticker.id} sticker={sticker} boardSize={boardSize} />
      ))}
    </>
  );
}


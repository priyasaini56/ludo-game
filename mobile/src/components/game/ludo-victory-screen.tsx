/**
 * End-of-match screen in a gold-framed panel: confetti, a laurelled trophy on a glowing ray burst, the red
 * "You Win!" ribbon, the final table with scores, and the rewards earned. Every animation plays once.
 */
import { Crown, House, RotateCcw } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';

import { LudoArenaLogo } from '@/components/common/ludo-arena-logo';
import { PawnIcon, usePlayerShades } from '@/components/game/ludo-board';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { rankPlayers, type LudoGame, type PlayerStanding } from '@/game/ludo-rules';
import { useThemeColor, useThemeColors, type ColorToken } from '@/hooks/use-theme-color';
import { rewardsForPlace } from '@/services/player-service';
import { duration, enter } from '@/theme/motion';
import type { PlayerColor } from '@/types/game';
import { cn } from '@/utils/class-names';

/** Wait for the winning token to land (and its celebration) before the screen comes in. */
const SHOW_DELAY_MS = 900;
const COUNT_UP_MS = 1100;
const CONFETTI_PIECES = 36;
const TROPHY_SIZE = 150;
const RAYS = 14;

const PLAYER_RING: Record<PlayerColor, string> = {
  red: 'border-player-red bg-player-red-dark',
  green: 'border-player-green bg-player-green-dark',
  yellow: 'border-player-yellow bg-player-yellow-dark',
  blue: 'border-player-blue bg-player-blue-dark',
};

const CONFETTI_TOKENS: readonly ColorToken[] = [
  '--color-gold-light',
  '--color-gold',
  '--color-burgundy-light',
  '--color-player-red',
  '--color-player-green',
  '--color-player-yellow',
  '--color-player-blue',
  '--color-gold-pale',
];

/** Counts from 0 up to `target` once, easing out, after `delayMs`. */
function useCountUp(target: number, delayMs: number): number {
  const [value, setValue] = useState(0);
  useEffect(() => {
    const startAt = Date.now() + delayMs;
    let frame = 0;
    const tick = () => {
      const t = Math.min(1, Math.max(0, (Date.now() - startAt) / COUNT_UP_MS));
      setValue(Math.round(target * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, delayMs]);
  return value;
}

interface ConfettiSpec {
  x: number;
  drift: number;
  spin: number;
  delay: number;
  fall: number;
  width: number;
  height: number;
  colorIndex: number;
}

function makeConfetti(screenWidth: number): ConfettiSpec[] {
  return Array.from({ length: CONFETTI_PIECES }, () => ({
    x: Math.random() * screenWidth,
    drift: (Math.random() - 0.5) * 90,
    spin: 360 + Math.random() * 720,
    delay: SHOW_DELAY_MS + Math.random() * 700,
    fall: 2300 + Math.random() * 1200,
    width: Math.random() > 0.5 ? 6 : 9,
    height: Math.random() > 0.5 ? 10 : 6,
    colorIndex: Math.floor(Math.random() * CONFETTI_TOKENS.length),
  }));
}

function ConfettiPiece({ spec, color, fallHeight }: { spec: ConfettiSpec; color: string; fallHeight: number }) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withDelay(spec.delay, withTiming(1, { duration: spec.fall, easing: Easing.in(Easing.quad) })));
  }, [progress, spec]);
  const style = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: p > 0 && p < 1 ? 1 : 0,
      transform: [
        { translateX: spec.x + Math.sin(p * Math.PI * 2) * spec.drift },
        { translateY: -20 + p * (fallHeight + 40) },
        { rotate: `${p * spec.spin}deg` },
        { rotateX: `${p * spec.spin * 0.7}deg` },
      ],
    };
  });
  return <Animated.View className="absolute top-0 left-0 rounded-[1px]" style={[{ width: spec.width, height: spec.height, backgroundColor: color }, style]} />;
}

/** One shower of confetti over the whole screen. */
function Confetti() {
  const { width, height } = useWindowDimensions();
  const [pieces] = useState(() => makeConfetti(width));
  const colors = useThemeColors(CONFETTI_TOKENS);
  return (
    <View pointerEvents="none" className="absolute inset-0 z-10">
      {pieces.map((spec, index) => (
        <ConfettiPiece key={index} spec={spec} color={colors[spec.colorIndex]} fallHeight={height} />
      ))}
    </View>
  );
}

/** Soft rays behind the trophy; they turn a little once as the screen opens. */
function RayBurst({ size }: { size: number }) {
  const [glow, gold] = useThemeColors(['--color-gold-glow', '--color-gold-light']);
  const turn = useSharedValue(0);
  useEffect(() => {
    turn.set(withDelay(SHOW_DELAY_MS, withTiming(1, { duration: 2600, easing: Easing.out(Easing.cubic) })));
  }, [turn]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, turn.get() * 3), transform: [{ rotate: `${turn.get() * 40}deg` }] }));
  const half = size / 2;
  const rays = Array.from({ length: RAYS }, (_, index) => {
    const angle = (index / RAYS) * Math.PI * 2;
    const spread = Math.PI / RAYS / 2.4;
    const point = (a: number) => `${half + Math.cos(a) * half},${half + Math.sin(a) * half}`;
    return `${half},${half} ${point(angle - spread)} ${point(angle + spread)}`;
  });
  return (
    <Animated.View pointerEvents="none" className="absolute" style={[{ width: size, height: size }, style]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id="victory-glow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={glow} stopOpacity={1} />
            <Stop offset="0.45" stopColor={glow} stopOpacity={0.45} />
            <Stop offset="1" stopColor={glow} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={half} cy={half} r={half} fill="url(#victory-glow)" />
        {rays.map((points) => (
          <Polygon key={points} points={points} fill={gold} opacity={0.18} />
        ))}
      </Svg>
    </Animated.View>
  );
}

/** Where the little four-point sparkles sit around the trophy, as fractions of the stage. */
const SPARKLES = [
  { x: 0.12, y: 0.18, size: 10 },
  { x: 0.86, y: 0.12, size: 12 },
  { x: 0.2, y: 0.62, size: 7 },
  { x: 0.8, y: 0.58, size: 9 },
  { x: 0.05, y: 0.42, size: 6 },
  { x: 0.94, y: 0.38, size: 7 },
  { x: 0.32, y: 0.08, size: 6 },
  { x: 0.7, y: 0.86, size: 6 },
] as const;

/** Gold glints scattered around the trophy. */
function Sparkles({ width, height }: { width: number; height: number }) {
  const pale = useThemeColor('--color-gold-pale');
  return (
    <Animated.View entering={enter.fade().delay(SHOW_DELAY_MS + 300)} pointerEvents="none" className="absolute inset-0">
      <Svg width={width} height={height}>
        {SPARKLES.map(({ x, y, size }) => {
          const cx = x * width;
          const cy = y * height;
          const r = size / 2;
          const w = r * 0.28;
          return (
            <Path
              key={`${x}-${y}`}
              d={`M${cx} ${cy - r} L${cx + w} ${cy - w} L${cx + r} ${cy} L${cx + w} ${cy + w} L${cx} ${cy + r} L${cx - w} ${cy + w} L${cx - r} ${cy} L${cx - w} ${cy - w} Z`}
              fill={pale}
            />
          );
        })}
      </Svg>
    </Animated.View>
  );
}

/** Gold cup with a star inside a full laurel wreath. Drawn in a 160×140 box. */
function TrophyArt({ size }: { size: number }) {
  const [pale, light, gold, dark, deep, shine] = useThemeColors([
    '--color-gold-pale',
    '--color-gold-light',
    '--color-gold',
    '--color-gold-dark',
    '--color-gold-deep',
    '--color-white',
  ]);
  // Leaves climb each branch from the bottom of the wreath up to beside the cup's rim.
  const leaves = Array.from({ length: 9 }, (_, index) => {
    const degrees = 100 + index * 17;
    const angle = (degrees * Math.PI) / 180;
    return { x: 80 + Math.cos(angle) * 64, y: 74 + Math.sin(angle) * 58, rotate: degrees + 62, scale: 1 - index * 0.04 };
  });
  return (
    <Svg width={size} height={(size * 140) / 160} viewBox="0 0 160 140">
      <Defs>
        <LinearGradient id="cup" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={dark} />
          <Stop offset="0.3" stopColor={pale} />
          <Stop offset="0.55" stopColor={light} />
          <Stop offset="1" stopColor={dark} />
        </LinearGradient>
        <LinearGradient id="leaf" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={light} />
          <Stop offset="1" stopColor={dark} />
        </LinearGradient>
        <LinearGradient id="base" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={gold} />
          <Stop offset="1" stopColor={deep} />
        </LinearGradient>
      </Defs>

      {[1, -1].map((side) => (
        <G key={side} transform={side === -1 ? 'translate(160 0) scale(-1 1)' : undefined}>
          <Path d="M72 132 C30 124 12 92 20 46" stroke={dark} strokeWidth={2.2} fill="none" strokeLinecap="round" />
          {leaves.map((leaf) => (
            <Ellipse
              key={leaf.rotate}
              cx={leaf.x}
              cy={leaf.y}
              rx={11 * leaf.scale}
              ry={4.6 * leaf.scale}
              fill="url(#leaf)"
              stroke={pale}
              strokeWidth={0.5}
              transform={`rotate(${leaf.rotate} ${leaf.x} ${leaf.y})`}
            />
          ))}
        </G>
      ))}

      <Path d="M53 32 C35 30 33 58 57 64" stroke={gold} strokeWidth={5.5} fill="none" strokeLinecap="round" />
      <Path d="M107 32 C125 30 127 58 103 64" stroke={gold} strokeWidth={5.5} fill="none" strokeLinecap="round" />
      <Path d="M50 22 H110 V45 C110 70 96 83 80 83 C64 83 50 70 50 45 Z" fill="url(#cup)" stroke={dark} strokeWidth={1} />
      <Ellipse cx={80} cy={22} rx={30} ry={5} fill={pale} stroke={gold} strokeWidth={1} />
      <Path d="M58 29 C57 49 61 65 70 74" stroke={shine} strokeWidth={3.2} fill="none" opacity={0.4} strokeLinecap="round" />
      <Polygon
        points="80,35 84,44.5 94,45.2 86.3,51.6 88.8,61.4 80,56 71.2,61.4 73.7,51.6 66,45.2 76,44.5"
        fill={pale}
        stroke={dark}
        strokeWidth={1}
      />
      <Rect x={73} y={83} width={14} height={11} fill="url(#base)" />
      <Ellipse cx={80} cy={94} rx={12} ry={3.2} fill={gold} />
      <Path d="M61 112 H99 L94 97 H66 Z" fill="url(#base)" stroke={dark} strokeWidth={0.8} />
      <Rect x={55} y={112} width={50} height={11} rx={2.5} fill="url(#base)" stroke={light} strokeWidth={0.8} />
      <Rect x={60} y={115} width={40} height={2} rx={1} fill={pale} opacity={0.45} />
    </Svg>
  );
}

/** Bright red ribbon with folded tails and a gold edge, carrying the headline. */
function Ribbon({ title, width }: { title: string; width: number }) {
  const [light, base, darkRed, gold, pale] = useThemeColors([
    '--color-player-red',
    '--color-burgundy',
    '--color-burgundy-dark',
    '--color-gold',
    '--color-gold-pale',
  ]);
  const height = 78;
  return (
    <Animated.View entering={enter.pop(3).delay(SHOW_DELAY_MS + 250)} className="-mt-9 items-center justify-center" style={{ width, height }}>
      <Svg width={width} height={height} viewBox="0 0 320 78" preserveAspectRatio="none" style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id="ribbon" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={light} />
            <Stop offset="1" stopColor={base} />
          </LinearGradient>
          <LinearGradient id="ribbon-tail" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={base} />
            <Stop offset="1" stopColor={darkRed} />
          </LinearGradient>
        </Defs>
        {/* Tails, then the little folds that tuck them behind the band. */}
        <Path d="M2 30 H52 V74 H2 L18 52 Z" fill="url(#ribbon-tail)" stroke={gold} strokeWidth={1.2} />
        <Path d="M318 30 H268 V74 H318 L302 52 Z" fill="url(#ribbon-tail)" stroke={gold} strokeWidth={1.2} />
        <Path d="M36 62 L52 74 V62 Z" fill={darkRed} />
        <Path d="M284 62 L268 74 V62 Z" fill={darkRed} />
        <Path d="M36 10 Q160 -4 284 10 V62 Q160 48 36 62 Z" fill="url(#ribbon)" stroke={gold} strokeWidth={2.4} />
        <Path d="M44 16 Q160 4 276 16" stroke={pale} strokeWidth={1.2} fill="none" opacity={0.35} />
      </Svg>
      <AppText variant="fancyHero" tone="heading" align="center" raised numberOfLines={1} adjustsFontSizeToFit className="-mt-7 px-14">
        {title}
      </AppText>
    </Animated.View>
  );
}

/** Gold, silver, bronze, then steel: the rank coin on each row. */
const MEDAL_CLASSES = [
  'border-gold-pale bg-gradient-gold',
  'border-text-soft bg-text-muted',
  'border-gold-light bg-gold-dark',
  'border-pillar-light bg-pillar',
];

function StandingRow({ standing, isYou, index }: { standing: PlayerStanding; isYou: boolean; index: number }) {
  const shades = usePlayerShades();
  const onGold = useThemeColor('--color-text-on-gold');
  const { player, rank, score } = standing;
  const shown = useCountUp(score, SHOW_DELAY_MS + 500 + index * 120);
  const first = rank === 1;
  return (
    <Animated.View
      entering={enter.fadeUp(4 + index).delay(SHOW_DELAY_MS + 400 + index * 90)}
      accessible
      accessibilityLabel={`Place ${rank}, ${player.name}${isYou ? ', you' : ''}, score ${score}`}
      className={cn(
        'flex-row items-center gap-2.5 overflow-hidden rounded-input border px-2.5 py-2',
        first ? 'border-gold-light bg-gradient-winner shadow-glow-gold' : 'border-gold-faint bg-gradient-tile',
      )}>
      {first && <View pointerEvents="none" className="absolute inset-x-0 top-0 h-1/2 bg-gradient-gloss opacity-20" />}
      <View className={cn('h-9 w-9 items-center justify-center rounded-full border-2 shadow-soft', MEDAL_CLASSES[rank - 1] ?? MEDAL_CLASSES[3])}>
        <AppText variant="h3" tone={first ? 'onGold' : 'default'}>
          {rank}
        </AppText>
      </View>
      <View className="h-11 w-11 rounded-full bg-gradient-gold-rim p-0.5">
        <View className={cn('flex-1 items-center justify-center rounded-full border', PLAYER_RING[player.color])}>
          <PawnIcon color={player.color} shades={shades} width={19} />
        </View>
      </View>
      <View className="flex-1 gap-0.5">
        <AppText variant="bodyLarge" numberOfLines={1}>
          {player.name}
          {isYou ? ' (You)' : ''}
        </AppText>
        {first && (
          <View className="flex-row items-center gap-1 self-start rounded-full bg-gradient-gold px-2">
            <Crown size={11} color={onGold} fill={onGold} />
            <AppText variant="micro" tone="onGold">
              Winner
            </AppText>
          </View>
        )}
      </View>
      <View className="items-end border-l border-gold-faint pl-3">
        <AppText variant="micro" tone={first ? 'gold' : 'muted'}>
          Score
        </AppText>
        <AppText variant="h3" tone={first ? 'heading' : 'default'}>
          {shown}
        </AppText>
      </View>
    </Animated.View>
  );
}

export type RewardArtKind = 'coin' | 'coins' | 'gems' | 'score' | 'chest';

/** Small illustrated reward icons: a single coin, a coin stack, a cut diamond, a gold star and a treasure chest. Drawn in 48×48. */
export function RewardArt({ kind, size = 44 }: { kind: RewardArtKind; size?: number }) {
  const [pale, light, gold, dark, deep, blueLight, blue, blueDark, wine] = useThemeColors([
    '--color-gold-pale',
    '--color-gold-light',
    '--color-gold',
    '--color-gold-dark',
    '--color-gold-deep',
    '--color-player-blue-light',
    '--color-mode-blue',
    '--color-player-blue-dark',
    '--color-burgundy-dark',
  ]);
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Defs>
        <LinearGradient id={`reward-gold-${kind}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={pale} />
          <Stop offset="0.5" stopColor={light} />
          <Stop offset="1" stopColor={dark} />
        </LinearGradient>
      </Defs>
      {kind === 'coins' &&
        [
          { x: 15, base: 40, count: 4 },
          { x: 31, base: 42, count: 3 },
        ].map((stack) => (
          <G key={stack.x}>
            {Array.from({ length: stack.count }, (_, index) => {
              const cy = stack.base - index * 5;
              return (
                <G key={index}>
                  <Path d={`M${stack.x - 11} ${cy} V${cy + 3} A11 4 0 0 0 ${stack.x + 11} ${cy + 3} V${cy} Z`} fill={dark} />
                  <Ellipse cx={stack.x} cy={cy} rx={11} ry={4} fill={`url(#reward-gold-${kind})`} stroke={deep} strokeWidth={0.6} />
                </G>
              );
            })}
          </G>
        ))}
      {kind === 'coins' && <Circle cx={24} cy={14} r={9} fill={`url(#reward-gold-${kind})`} stroke={deep} strokeWidth={0.8} />}
      {kind === 'coins' && <Circle cx={24} cy={14} r={6} fill="none" stroke={dark} strokeWidth={1} />}

      {kind === 'coin' && (
        <G>
          <Circle cx={24} cy={24} r={20} fill={`url(#reward-gold-${kind})`} stroke={deep} strokeWidth={1.6} />
          <Circle cx={24} cy={24} r={14} fill="none" stroke={dark} strokeWidth={2} />
          <Polygon points="24,15 26.6,21 33,21.4 28,25.6 29.6,32 24,28.6 18.4,32 20,25.6 15,21.4 21.4,21" fill={dark} />
        </G>
      )}

      {kind === 'gems' && (
        <G>
          <Polygon points="12,17 18,9 30,9 36,17 24,40" fill={blue} />
          <Polygon points="12,17 36,17 24,40" fill={blueDark} />
          <Polygon points="18,17 30,17 24,40" fill={blue} />
          <Polygon points="18,9 24,17 30,9" fill={blueLight} />
          <Polygon points="12,17 18,9 18,17" fill={blueLight} opacity={0.7} />
          <Polygon points="12,17 18,9 30,9 36,17 24,40" fill="none" stroke={blueLight} strokeWidth={1} />
        </G>
      )}

      {kind === 'score' && (
        <Polygon
          points="24,5 29.5,17.5 43,18.6 32.8,27.6 35.9,41 24,34 12.1,41 15.2,27.6 5,18.6 18.5,17.5"
          fill={`url(#reward-gold-${kind})`}
          stroke={dark}
          strokeWidth={1.2}
          strokeLinejoin="round"
        />
      )}

      {kind === 'chest' && (
        <G>
          <Path d="M7 22 Q7 9 24 9 Q41 9 41 22 Z" fill={wine} stroke={gold} strokeWidth={1.4} />
          <Rect x={7} y={22} width={34} height={18} rx={2} fill={deep} stroke={gold} strokeWidth={1.4} />
          <Rect x={7} y={22} width={34} height={4} fill={gold} />
          <Rect x={13} y={10} width={4} height={30} fill={gold} opacity={0.85} />
          <Rect x={31} y={10} width={4} height={30} fill={gold} opacity={0.85} />
          <Rect x={20} y={21} width={8} height={10} rx={1.5} fill={`url(#reward-gold-${kind})`} stroke={deep} strokeWidth={0.8} />
          <Circle cx={24} cy={26} r={1.4} fill={deep} />
        </G>
      )}
    </Svg>
  );
}

function RewardTile({ kind, amount, label, index }: { kind: RewardArtKind; amount: number | null; label: string; index: number }) {
  const shown = useCountUp(amount ?? 0, SHOW_DELAY_MS + 1100 + index * 150);
  return (
    <Animated.View
      entering={enter.pop(index).delay(SHOW_DELAY_MS + 1000 + index * 120)}
      accessible
      accessibilityLabel={amount === null ? label : `${amount} ${label}`}
      className="flex-1 items-center gap-1 rounded-input border border-gold-line bg-gradient-tile px-1 pt-2 pb-2.5">
      <RewardArt kind={kind} />
      {amount !== null && (
        <AppText variant="title" tone="heading">
          +{shown}
        </AppText>
      )}
      <AppText variant="micro" tone="soft" align="center" numberOfLines={2}>
        {label}
      </AppText>
    </Animated.View>
  );
}

/** Serif heading between two thin gold rules with diamonds at their inner ends. */
function PanelTitle({ children }: { children: string }) {
  return (
    <View className="flex-row items-center gap-2">
      <View className="h-px flex-1 bg-gold-line" />
      <View className="h-1.5 w-1.5 rotate-45 bg-gold" />
      <AppText variant="h3" tone="heading" align="center">
        {children}
      </AppText>
      <View className="h-1.5 w-1.5 rotate-45 bg-gold" />
      <View className="h-px flex-1 bg-gold-line" />
    </View>
  );
}

export interface LudoVictoryScreenProps {
  game: LudoGame;
  /** The colour played from this phone; undefined in Pass & Play, where the winner's rewards are shown. */
  myColor?: PlayerColor;
  clock: string;
  onExit: () => void;
  onRestart?: () => void;
}

export function LudoVictoryScreen({ game, myColor, clock, onExit, onRestart }: LudoVictoryScreenProps) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [gold, onGold] = useThemeColors(['--color-gold-light', '--color-text-on-gold']);
  const standings = rankPlayers(game);
  const winner = standings[0].player;
  const viewer = standings.find((standing) => standing.player.color === (myColor ?? game.winner)) ?? standings[0];
  const rewards = rewardsForPlace(viewer.rank);
  const youWon = myColor !== undefined && winner.color === myColor;
  const title = youWon ? 'You Win!' : `${winner.name} Wins!`;
  const frameWidth = Math.min(width - 16, 440);
  const contentWidth = frameWidth - 28;
  const stageHeight = TROPHY_SIZE + 24;

  return (
    <Animated.View
      entering={FadeIn.delay(SHOW_DELAY_MS).duration(duration.slow)}
      className="absolute inset-0 z-40 items-center bg-night-deep"
      style={{ paddingTop: insets.top + 6, paddingBottom: insets.bottom + 8 }}>
      {/* The whole screen sits in one gold-framed panel, like a trophy case. */}
      <View className="flex-1 overflow-hidden rounded-card border-2 border-gold-line bg-gradient-night" style={{ width: frameWidth }}>
        <View pointerEvents="none" className="absolute inset-1 rounded-card-inner border border-gold-faint" />
        <ScrollView contentContainerClassName="items-center gap-2.5 pt-3 pb-4" showsVerticalScrollIndicator={false}>
          <Animated.View entering={enter.fade().delay(SHOW_DELAY_MS)}>
            <LudoArenaLogo width={118} />
          </Animated.View>

          <View className="items-center justify-center" style={{ width: contentWidth, height: stageHeight }}>
            <RayBurst size={TROPHY_SIZE * 2.4} />
            <Sparkles width={contentWidth} height={stageHeight} />
            <Animated.View entering={enter.pop(2).delay(SHOW_DELAY_MS + 100)}>
              <TrophyArt size={TROPHY_SIZE * 1.2} />
            </Animated.View>
          </View>

          <Ribbon title={title} width={Math.min(contentWidth + 8, 360)} />
          <Animated.View entering={enter.fade().delay(SHOW_DELAY_MS + 450)}>
            <AppText variant="caption" tone="gold" align="center">
              {youWon ? `All four tokens home in ${clock}` : `Match time ${clock}`}
            </AppText>
          </Animated.View>

          <View className="gap-2" style={{ width: contentWidth }}>
            {standings.map((standing, index) => (
              <StandingRow key={standing.player.color} standing={standing} index={index} isYou={standing.player.color === myColor} />
            ))}
          </View>

          <Animated.View
            entering={enter.fadeUp(8).delay(SHOW_DELAY_MS + 900)}
            className="gap-2.5 rounded-card border border-gold-line bg-gradient-glass p-3"
            style={{ width: contentWidth }}>
            <PanelTitle>{myColor === undefined ? `${winner.name}'s Rewards` : 'Rewards Earned'}</PanelTitle>
            <View className="flex-row gap-2">
              <RewardTile kind="coins" amount={rewards.coins} label="Coins" index={0} />
              <RewardTile kind="gems" amount={rewards.gems} label="Gems" index={1} />
              <RewardTile kind="score" amount={viewer.score} label="Score" index={2} />
              {rewards.chest && <RewardTile kind="chest" amount={null} label="Victory Chest" index={3} />}
            </View>
          </Animated.View>

          {/* Stacked full width so both labels fit on one line, even on narrow phones. */}
          <Animated.View entering={enter.fadeUp(9).delay(SHOW_DELAY_MS + 1200)} className="gap-2.5" style={{ width: contentWidth }}>
            {onRestart && <Button label="Play Again" icon={<RotateCcw size={18} color={onGold} />} onPress={onRestart} />}
            <Button label="Back to Home" variant="outline" icon={<House size={18} color={gold} />} onPress={onExit} />
          </Animated.View>
        </ScrollView>
      </View>
      <Confetti />
    </Animated.View>
  );
}

import { Crown, Gift, House, RotateCcw, Share2, Timer } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { Share, useWindowDimensions, View } from 'react-native';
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

import { LudoQuestLogo } from '@/components/common/ludo-quest-logo';
import { PawnIcon, usePlayerShades } from '@/components/game/ludo-board';
import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { rankPlayers, sharesTurns, type LudoGame, type PlayerStanding } from '@/game/ludo-rules';
import { useThemeColor, useThemeColors, type ColorToken } from '@/hooks/use-theme-color';
import { rewardsForPlace, type MatchInfo } from '@/services/player-service';
import { BANNER_FONT_FAMILY } from '@/theme/fonts';
import { duration, enter } from '@/theme/motion';
import type { PlayerColor } from '@/types/game';
import { cn } from '@/utils/class-names';

/** Wait for the winning token to land (and its celebration) before the screen comes in. */
const SHOW_DELAY_MS = 900;
const COUNT_UP_MS = 1100;
const CONFETTI_PIECES = 36;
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

export function RayBurst({ size }: { size: number }) {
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

export function Sparkles({ width, height }: { width: number; height: number }) {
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

export const MASCOT_ASPECT = 200 / 240;
/** Trophy height limits on the win screen, the column's top and bottom padding, and how far the trophy tucks under the logo and ribbon. */
const MIN_TROPHY_HEIGHT = 130;
const MAX_TROPHY_HEIGHT = 250;
const TROPHY_PADDING = 22;
const TROPHY_OVERLAP = 44;
/** The circle the trophy's laurel branches follow, in its 240×200 box. */
const LAUREL_CX = 120;
const LAUREL_CY = 110;
const LAUREL_R = 86;

/** Dice pips on a 30×30 face. */
const PIPS: Record<number, readonly (readonly [number, number])[]> = {
  2: [[9, 9], [21, 21]],
  3: [[8, 8], [15, 15], [22, 22]],
  5: [[8, 8], [22, 8], [15, 15], [8, 22], [22, 22]],
};

function MascotDie({ x, y, angle, face, fill, shade, pip }: { x: number; y: number; angle: number; face: number; fill: string; shade: string; pip: string }) {
  return (
    <G transform={`translate(${x} ${y}) rotate(${angle} 15 15)`}>
      <Rect x={0} y={2} width={30} height={30} rx={7} fill={shade} />
      <Rect x={0} y={0} width={30} height={30} rx={7} fill={fill} stroke={shade} strokeWidth={1} />
      {PIPS[face].map(([cx, cy]) => (
        <Circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={3} fill={pip} />
      ))}
    </G>
  );
}

/** The winner's trophy: a warm gold cup with a star, crowned, wrapped in red ribbon between laurels and dice. Drawn in a 240×200 box. */
function VictoryTrophy({ width }: { width: number }) {
  const [pale, light, gold, dark, deep, capeLight, cape, capeDark, white, dieShade, red, blue, glow] = useThemeColors([
    '--color-gold-pale',
    '--color-gold-light',
    '--color-gold',
    '--color-gold-dark',
    '--color-gold-deep',
    '--color-burgundy-light',
    '--color-burgundy',
    '--color-burgundy-dark',
    '--color-dice-face',
    '--color-dice-face-shade',
    '--color-player-red',
    '--color-player-blue',
    '--color-gold-glow',
  ]);
  // Pairs of pointed leaves along each branch, one leaning out and one in, getting smaller towards the tip.
  const branchStart = polar(LAUREL_CX, LAUREL_CY, LAUREL_R, 100);
  const branchEnd = polar(LAUREL_CX, LAUREL_CY, LAUREL_R, 212);
  const leaves = Array.from({ length: 7 }, (_, index) => {
    const degrees = 108 + index * 15;
    const [x, y] = polar(LAUREL_CX, LAUREL_CY, LAUREL_R, degrees);
    const scale = 1.05 - index * 0.06;
    return [
      { key: `o${degrees}`, x, y, rotate: degrees + 45, scale },
      { key: `i${degrees}`, x, y, rotate: degrees + 135, scale: scale * 0.85 },
    ];
  }).flat();
  const [tipX, tipY] = branchEnd;
  leaves.push({ key: 'tip', x: tipX, y: tipY, rotate: 212 + 90, scale: 0.7 });
  return (
    <Svg width={width} height={width * MASCOT_ASPECT} viewBox="0 0 240 200">
      <Defs>
        <RadialGradient id="trophy-halo" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={glow} stopOpacity={0.55} />
          <Stop offset="1" stopColor={glow} stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id="trophy-body" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={dark} />
          <Stop offset="0.3" stopColor={light} />
          <Stop offset="0.5" stopColor={gold} />
          <Stop offset="1" stopColor={deep} />
        </LinearGradient>
        <LinearGradient id="trophy-foot" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={gold} />
          <Stop offset="1" stopColor={deep} />
        </LinearGradient>
        <LinearGradient id="trophy-crown" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={light} />
          <Stop offset="0.6" stopColor={gold} />
          <Stop offset="1" stopColor={dark} />
        </LinearGradient>
        <LinearGradient id="trophy-drape" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={capeLight} />
          <Stop offset="0.6" stopColor={cape} />
          <Stop offset="1" stopColor={capeDark} />
        </LinearGradient>
        <LinearGradient id="trophy-leaf" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={light} />
          <Stop offset="1" stopColor={dark} />
        </LinearGradient>
      </Defs>

      <Circle cx={120} cy={104} r={96} fill="url(#trophy-halo)" />

      {/* Laurels curling up both sides. */}
      {[1, -1].map((side) => (
        <G key={side} transform={side === -1 ? 'translate(240 0) scale(-1 1)' : undefined}>
          <Path
            d={`M${branchStart.join(' ')} A${LAUREL_R} ${LAUREL_R} 0 0 1 ${branchEnd.join(' ')}`}
            stroke={dark}
            strokeWidth={2.6}
            fill="none"
            strokeLinecap="round"
          />
          {leaves.map((leaf) => (
            <G key={leaf.key} transform={`translate(${leaf.x} ${leaf.y}) rotate(${leaf.rotate}) scale(${leaf.scale})`}>
              <Path d="M0 0 C5 -7 14 -7 20 0 C14 7 5 7 0 0 Z" fill="url(#trophy-leaf)" stroke={deep} strokeWidth={0.7} />
              <Path d="M2 0 H16" stroke={dark} strokeWidth={0.8} opacity={0.7} />
            </G>
          ))}
        </G>
      ))}

      {/* Red ribbon draped from the handles down both sides. */}
      <Path d="M80 78 C60 96 58 132 66 168 L78 160 L84 172 C80 138 82 108 92 90 Z" fill="url(#trophy-drape)" stroke={capeDark} strokeWidth={1} />
      <Path d="M160 78 C180 96 182 132 174 168 L162 160 L156 172 C160 138 158 108 148 90 Z" fill="url(#trophy-drape)" stroke={capeDark} strokeWidth={1} />

      {/* Handles. */}
      <Path d="M82 80 C52 78 52 122 88 124" stroke={dark} strokeWidth={9} fill="none" strokeLinecap="round" />
      <Path d="M82 80 C52 78 52 122 88 124" stroke={gold} strokeWidth={5} fill="none" strokeLinecap="round" />
      <Path d="M158 80 C188 78 188 122 152 124" stroke={dark} strokeWidth={9} fill="none" strokeLinecap="round" />
      <Path d="M158 80 C188 78 188 122 152 124" stroke={gold} strokeWidth={5} fill="none" strokeLinecap="round" />

      {/* Cup. */}
      <Path d="M76 72 H164 V96 C164 132 144 150 120 152 C96 150 76 132 76 96 Z" fill="url(#trophy-body)" stroke={deep} strokeWidth={1.4} />
      <Ellipse cx={120} cy={72} rx={44} ry={7} fill={gold} stroke={deep} strokeWidth={1.2} />
      <Ellipse cx={120} cy={72} rx={37} ry={4} fill={dark} />
      <Path d="M88 82 C87 104 92 124 102 138" stroke={pale} strokeWidth={4} fill="none" opacity={0.3} strokeLinecap="round" />
      <Polygon points={starPoints(120, 106, 20, 8.5)} fill={dark} />
      <Polygon points={starPoints(120, 104, 18, 7.6)} fill={light} stroke={deep} strokeWidth={1} strokeLinejoin="round" />

      {/* Stem and stepped base. */}
      <Rect x={112} y={150} width={16} height={12} fill="url(#trophy-foot)" />
      <Ellipse cx={120} cy={162} rx={14} ry={4} fill={gold} stroke={deep} strokeWidth={0.8} />
      <Path d="M98 178 H142 L136 164 H104 Z" fill="url(#trophy-foot)" stroke={deep} strokeWidth={1} />
      <Rect x={90} y={177} width={60} height={14} rx={3} fill="url(#trophy-foot)" stroke={light} strokeWidth={1} />
      <Rect x={96} y={181} width={48} height={2} rx={1} fill={light} opacity={0.5} />

      {/* Crown sitting on the rim. */}
      <Path d="M94 66 L90 36 L107 50 L120 28 L133 50 L150 36 L146 66 Z" fill="url(#trophy-crown)" stroke={deep} strokeWidth={1.2} strokeLinejoin="round" />
      <Rect x={93} y={60} width={54} height={9} rx={3} fill="url(#trophy-crown)" stroke={deep} strokeWidth={1.2} />
      <Circle cx={90} cy={35} r={3} fill={light} stroke={deep} strokeWidth={0.8} />
      <Circle cx={120} cy={27} r={3.4} fill={light} stroke={deep} strokeWidth={0.8} />
      <Circle cx={150} cy={35} r={3} fill={light} stroke={deep} strokeWidth={0.8} />
      <Ellipse cx={120} cy={51} rx={5} ry={6} fill={red} stroke={light} strokeWidth={1} />
      <Circle cx={105} cy={64.5} r={2.4} fill={blue} stroke={light} strokeWidth={0.6} />
      <Circle cx={135} cy={64.5} r={2.4} fill={blue} stroke={light} strokeWidth={0.6} />

      <MascotDie x={8} y={142} angle={-16} face={3} fill={white} shade={dieShade} pip={red} />
      <MascotDie x={202} y={140} angle={14} face={5} fill={white} shade={dieShade} pip={red} />
    </Svg>
  );
}

/** An arched red banner with the result in gold, and a gold tag under it for the tagline. */
function VictoryRibbon({ title, tagline, width }: { title: string; tagline: string; width: number }) {
  const [light, base, darkRed, gold, pale] = useThemeColors([
    '--color-player-red',
    '--color-burgundy',
    '--color-burgundy-dark',
    '--color-gold',
    '--color-gold-pale',
  ]);
  const [goldDark, ink, titleGold] = useThemeColors(['--color-gold-dark', '--color-gold-deep', '--color-player-yellow']);
  const height = width * (100 / 340);
  // Sized from the text length, so the whole title (emoji included) always fits on the band.
  const fontSize = Math.min(width * 0.1, (width * 0.7) / (Array.from(title).length * 0.58));
  return (
    <Animated.View entering={enter.pop(3).delay(SHOW_DELAY_MS + 250)} className="items-center">
      <View className="items-center justify-center" style={{ width, height }}>
        <Svg width={width} height={height} viewBox="0 0 340 100" style={{ position: 'absolute' }}>
          <Defs>
            <LinearGradient id="victory-band" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={light} />
              <Stop offset="0.55" stopColor={base} />
              <Stop offset="1" stopColor={darkRed} />
            </LinearGradient>
            <LinearGradient id="victory-tail" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={base} />
              <Stop offset="1" stopColor={darkRed} />
            </LinearGradient>
          </Defs>
          {/* Tails tucked behind each end of a gently arched band. */}
          <Path d="M2 34 H50 V88 H2 L20 61 Z" fill="url(#victory-tail)" stroke={gold} strokeWidth={2} strokeLinejoin="round" />
          <Path d="M338 34 H290 V88 H338 L320 61 Z" fill="url(#victory-tail)" stroke={gold} strokeWidth={2} strokeLinejoin="round" />
          <Path d="M32 78 L50 88 V74 Z" fill={darkRed} />
          <Path d="M308 78 L290 88 V74 Z" fill={darkRed} />
          <Path d="M32 24 Q170 4 308 24 L308 78 Q170 58 32 78 Z" fill="url(#victory-band)" stroke={goldDark} strokeWidth={6} strokeLinejoin="round" />
          <Path d="M32 24 Q170 4 308 24 L308 78 Q170 58 32 78 Z" fill="none" stroke={gold} strokeWidth={3} strokeLinejoin="round" />
          <Path d="M40 31 Q170 12 300 31" stroke={pale} strokeWidth={1.4} fill="none" opacity={0.4} />
        </Svg>
        <AppText
          variant="h1"
          tone="default"
          align="center"
          numberOfLines={1}
          style={{
            color: titleGold,
            fontFamily: BANNER_FONT_FAMILY,
            fontSize,
            lineHeight: fontSize * 1.3,
            marginTop: -height * 0.12,
            textShadowColor: ink,
            textShadowOffset: { width: 0, height: 2 },
            textShadowRadius: 2,
          }}>
          {title}
        </AppText>
      </View>
      {/* The tagline plate sits on the lower edge of the band. */}
      <View className="flex-row items-center overflow-hidden rounded-full border-2 border-gold-dark bg-gradient-gold-rim px-4" style={{ marginTop: -height * 0.3 }}>
        <AppText variant="title" tone="onGold" numberOfLines={1} style={{ fontFamily: BANNER_FONT_FAMILY }}>
          {tagline}
        </AppText>
      </View>
    </Animated.View>
  );
}

/** A tilted corner of a Ludo board, peeking in at the foot of the screen. Drawn in a 120×120 box. */
function BoardCorner({ side, size }: { side: 'left' | 'right'; size: number }) {
  const [red, yellow, blue, green, white, line] = useThemeColors([
    '--color-player-red',
    '--color-player-yellow',
    '--color-player-blue',
    '--color-player-green',
    '--color-dice-face',
    '--color-silver',
  ]);
  const [home, lane] = side === 'left' ? [red, yellow] : [blue, green];
  const cells: { x: number; y: number; filled: boolean }[] = [];
  for (let row = 0; row < 5; row++) for (let col = 0; col < 3; col++) cells.push({ x: 72 + col * 16, y: row * 16 - 8, filled: col === 1 && row > 0 });
  for (let row = 0; row < 3; row++) for (let col = 0; col < 5; col++) cells.push({ x: col * 16 - 8, y: 72 + row * 16, filled: row === 1 && col > 0 });
  return (
    <View
      pointerEvents="none"
      className="absolute -bottom-6 opacity-50"
      style={[
        side === 'left' ? { left: -size * 0.28 } : { right: -size * 0.28 },
        { transform: [{ perspective: 500 }, { rotateX: '52deg' }, { rotateZ: side === 'left' ? '28deg' : '-28deg' }] },
      ]}>
      <Svg width={size} height={size} viewBox="0 0 120 120">
        <Rect x={0} y={0} width={120} height={120} rx={4} fill={white} />
        <Rect x={0} y={0} width={72} height={72} fill={home} />
        <Rect x={12} y={12} width={48} height={48} rx={6} fill={white} />
        {[
          [26, 26],
          [46, 26],
          [26, 46],
          [46, 46],
        ].map(([cx, cy]) => (
          <Circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={6} fill={home} />
        ))}
        {cells.map((cell) => (
          <Rect key={`${cell.x}-${cell.y}`} x={cell.x} y={cell.y} width={16} height={16} fill={cell.filled ? lane : white} stroke={line} strokeWidth={0.8} />
        ))}
      </Svg>
    </View>
  );
}

export function Ribbon({ title, width, variant = 'fancyHero', delayMs = SHOW_DELAY_MS + 250, calm = false }: {
  title: string;
  width: number;
  variant?: 'fancyHero' | 'fancyTitle' | 'fancy';
  delayMs?: number;
  /** Fades in instead of springing in. */
  calm?: boolean;
}) {
  const [light, base, darkRed, gold, pale] = useThemeColors([
    '--color-player-red',
    '--color-burgundy',
    '--color-burgundy-dark',
    '--color-gold',
    '--color-gold-pale',
  ]);
  const height = 78;
  return (
    <Animated.View entering={(calm ? enter.fade() : enter.pop(3)).delay(delayMs)} className="-mt-9 items-center justify-center" style={{ width, height }}>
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
      <AppText variant={variant} tone="heading" align="center" raised numberOfLines={1} adjustsFontSizeToFit className={variant === 'fancyHero' ? '-mt-7 px-14' : '-mt-5 px-8'}>
        {title}
      </AppText>
    </Animated.View>
  );
}

/** Gold, silver, bronze, then steel: the rank coin on each row. */
const MEDAL_CLASSES = [
  'border-gold-light bg-gradient-gold-rim',
  'border-silver-light bg-gradient-silver',
  'border-bronze-light bg-gradient-bronze',
  'border-pillar-light bg-pillar',
];

/** One row of the final table; in Multi-Color Mode a row is a whole side, so it also names the partner colour. */
interface StandingEntry extends PlayerStanding {
  partner?: PlayerColor;
}

/** One row per player: Multi-Color sides (two colours, one person) are merged and their scores added up. */
function standingEntries(game: LudoGame, standings: readonly PlayerStanding[]): StandingEntry[] {
  if (!sharesTurns(game)) return [...standings];
  const entries: StandingEntry[] = [];
  for (const standing of standings) {
    const side = entries.find((entry) => entry.player.team === standing.player.team);
    if (!side) entries.push({ ...standing });
    else {
      side.partner = standing.player.color;
      side.score += standing.score;
    }
  }
  return entries;
}

function StandingRow({ standing, isYou, index, compact }: { standing: StandingEntry; isYou: boolean; index: number; compact: boolean }) {
  const shades = usePlayerShades();
  const gold = useThemeColor('--color-gold-light');
  const { player, rank, score, partner } = standing;
  const shown = useCountUp(score, SHOW_DELAY_MS + 500 + index * 120);
  const first = rank === 1;
  return (
    <Animated.View
      entering={enter.fadeUp(4 + index).delay(SHOW_DELAY_MS + 400 + index * 90)}
      accessible
      accessibilityLabel={`Place ${rank}, ${player.name}${isYou ? ', you' : ''}, score ${score}`}
      className={cn(
        'flex-row items-center gap-2.5 overflow-hidden rounded-input border-2 px-2.5',
        compact ? 'py-1' : 'py-1.5',
        first ? 'border-gold-light bg-gradient-victory-first shadow-glow-gold' : 'border-silver-dark bg-gradient-victory-second',
      )}>
      <View pointerEvents="none" className="absolute inset-x-0 top-0 h-1/2 bg-gradient-gloss opacity-10" />
      <View className={cn('h-9 w-9 items-center justify-center rounded-full border-2 shadow-soft', MEDAL_CLASSES[rank - 1] ?? MEDAL_CLASSES[3])}>
        <AppText variant="h3" tone={rank <= 3 ? 'onGold' : 'default'}>
          {rank}
        </AppText>
      </View>
      <View className={cn('items-center justify-center rounded-full border-2', compact ? 'h-9 w-9' : 'h-11 w-11', PLAYER_RING[player.color])}>
        <PawnIcon color={player.color} shades={shades} width={compact ? 16 : 19} />
        {partner && (
          <View className={cn('absolute -right-1.5 -bottom-1 h-5 w-5 items-center justify-center rounded-full border', PLAYER_RING[partner])}>
            <PawnIcon color={partner} shades={shades} width={10} />
          </View>
        )}
      </View>
      <View className="flex-1 gap-0.5">
        <AppText variant="bodyLarge" numberOfLines={1} adjustsFontSizeToFit>
          {player.name}
          {isYou ? ' (You)' : ''}
        </AppText>
        {first && (
          <View className="flex-row items-center gap-1 self-start rounded-full border border-gold-light bg-gold-deep px-2">
            <Crown size={11} color={gold} fill={gold} />
            <AppText variant="micro" tone="gold">
              Winner
            </AppText>
          </View>
        )}
      </View>
      <View className={cn('items-end border-l pl-3', first ? 'border-gold-light' : 'border-silver-dark')}>
        <AppText variant="micro" tone={first ? 'heading' : 'muted'}>
          Score
        </AppText>
        <AppText variant="h2" tone="default">
          {shown}
        </AppText>
      </View>
    </Animated.View>
  );
}

export type RewardArtKind = 'coin' | 'coins' | 'gems' | 'score' | 'chest';

/** Reward icons, drawn in a 48×48 box. */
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
      className="flex-1 items-center rounded-input border border-gold-line bg-gradient-tile px-1 pt-1.5 pb-2">
      <RewardArt kind={kind} size={38} />
      {amount !== null && (
        <AppText variant="h3" tone="default">
          +{shown}
        </AppText>
      )}
      <AppText variant="micro" tone="soft" align="center" numberOfLines={1}>
        {label}
      </AppText>
    </Animated.View>
  );
}

/** The rewards title, sitting in a gap cut into the panel's top border. */
function PanelTitle({ children }: { children: string }) {
  const gold = useThemeColor('--color-gold-light');
  return (
    <View className="absolute inset-x-0 -top-3 items-center">
      <View className="flex-row items-center gap-1.5 bg-navy-deep px-2.5">
        <Gift size={16} color={gold} />
        <AppText variant="title" tone="heading">
          {children}
        </AppText>
      </View>
    </View>
  );
}

function RoundButton({ label, icon, onPress }: { label: string; icon: ReactNode; onPress: () => void }) {
  return (
    <BouncyPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-13 w-13 items-center justify-center rounded-full border-2 border-gold bg-navy-deep shadow-glow-gold">
      {icon}
    </BouncyPressable>
  );
}

function PlayAgainButton({ label, icon, onPress }: { label: string; icon: ReactNode; onPress: () => void }) {
  return (
    <BouncyPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-13 flex-1 flex-row items-center justify-center gap-2 overflow-hidden rounded-full border-2 border-gold-light bg-gradient-gold-rim shadow-glow-gold">
      <View pointerEvents="none" className="absolute inset-x-0 top-0 h-1/2 bg-gradient-gloss opacity-30" />
      {icon}
      <AppText variant="fancy" tone="onGold" numberOfLines={1}>
        {label}
      </AppText>
    </BouncyPressable>
  );
}

export const LAUREL_TROPHY_WIDTH = 170;
export const LAUREL_TROPHY_ASPECT = 138 / 170;

function polar(cx: number, cy: number, radius: number, degrees: number): [number, number] {
  const radians = (degrees * Math.PI) / 180;
  return [cx + Math.cos(radians) * radius, cy + Math.sin(radians) * radius];
}

function starPoints(cx: number, cy: number, outer: number, inner: number): string {
  return Array.from({ length: 10 }, (_, i) => polar(cx, cy, i % 2 === 0 ? outer : inner, -90 + i * 36).join(',')).join(' ');
}

const LAUREL_CENTER: [number, number] = [85, 66];
const LAUREL_RADIUS = 60;
const LAUREL_LEAVES = [118, 136, 154, 172, 190, 208];

/** One laurel branch, curving up the left side of the cup. */
function Laurel({ fill, stroke }: { fill: string; stroke: string }) {
  const [cx, cy] = LAUREL_CENTER;
  const [startX, startY] = polar(cx, cy, LAUREL_RADIUS, 110);
  const [endX, endY] = polar(cx, cy, LAUREL_RADIUS, 218);
  return (
    <G>
      <Path d={`M${startX} ${startY} A${LAUREL_RADIUS} ${LAUREL_RADIUS} 0 0 1 ${endX} ${endY}`} stroke={stroke} strokeWidth={2.2} fill="none" />
      {LAUREL_LEAVES.map((angle) => {
        const [outX, outY] = polar(cx, cy, LAUREL_RADIUS + 6, angle);
        const [inX, inY] = polar(cx, cy, LAUREL_RADIUS - 6, angle + 6);
        return (
          <G key={angle}>
            <Ellipse cx={outX} cy={outY} rx={9} ry={4} fill={fill} stroke={stroke} strokeWidth={0.8} transform={`rotate(${angle + 60} ${outX} ${outY})`} />
            <Ellipse cx={inX} cy={inY} rx={8} ry={3.5} fill={fill} stroke={stroke} strokeWidth={0.8} transform={`rotate(${angle + 120} ${inX} ${inY})`} />
          </G>
        );
      })}
    </G>
  );
}

/** A shining gold cup with a star, framed by laurels. */
export function LaurelTrophy({ width = LAUREL_TROPHY_WIDTH }: { width?: number }) {
  const [pale, light, gold, dark, deep, white] = useThemeColors([
    '--color-gold-pale',
    '--color-gold-light',
    '--color-gold',
    '--color-gold-dark',
    '--color-gold-deep',
    '--color-white',
  ]);
  return (
    <Svg width={width} height={width * LAUREL_TROPHY_ASPECT} viewBox="0 0 170 138">
      <Defs>
        <LinearGradient id="trophy-cup" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={dark} />
          <Stop offset="0.35" stopColor={light} />
          <Stop offset="0.55" stopColor={pale} />
          <Stop offset="1" stopColor={gold} />
        </LinearGradient>
        <LinearGradient id="trophy-base" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={gold} />
          <Stop offset="1" stopColor={deep} />
        </LinearGradient>
        <LinearGradient id="trophy-leaf" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={pale} />
          <Stop offset="1" stopColor={gold} />
        </LinearGradient>
      </Defs>
      <Laurel fill="url(#trophy-leaf)" stroke={dark} />
      <G transform="translate(170 0) scale(-1 1)">
        <Laurel fill="url(#trophy-leaf)" stroke={dark} />
      </G>
      <Path d="M57 30 C36 30 36 62 62 66" stroke="url(#trophy-cup)" strokeWidth={6} fill="none" strokeLinecap="round" />
      <Path d="M113 30 C134 30 134 62 108 66" stroke="url(#trophy-cup)" strokeWidth={6} fill="none" strokeLinecap="round" />
      <Path d="M55 22 H115 V44 C115 72 100 86 85 88 C70 86 55 72 55 44 Z" fill="url(#trophy-cup)" stroke={dark} strokeWidth={1.5} />
      <Ellipse cx={85} cy={22} rx={30} ry={4.5} fill={pale} stroke={dark} strokeWidth={1.2} />
      <Rect x={61} y={28} width={6} height={34} rx={3} fill={white} opacity={0.35} />
      <Polygon points={starPoints(85, 52, 13, 5.5)} fill={dark} stroke={deep} strokeWidth={0.8} />
      <Polygon points={starPoints(85, 51, 11, 4.6)} fill={pale} />
      <Rect x={79} y={86} width={12} height={14} fill="url(#trophy-base)" />
      <Rect x={64} y={99} width={42} height={8} rx={2} fill="url(#trophy-cup)" stroke={dark} strokeWidth={1} />
      <Rect x={57} y={106} width={56} height={14} rx={3} fill="url(#trophy-base)" stroke={dark} strokeWidth={1} />
      <Rect x={62} y={109} width={46} height={2} rx={1} fill={pale} opacity={0.5} />
    </Svg>
  );
}

/** A soft golden glow to sit behind the laurel trophy. */
export function TrophyGlow({ width, height }: { width: number; height: number }) {
  const [gold, pale] = useThemeColors(['--color-gold-light', '--color-gold-pale']);
  const reach = Math.max(width, height) * 0.45;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <RadialGradient id="trophy-glow" cx={width / 2} cy={height * 0.5} r={reach} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={pale} stopOpacity={0.7} />
          <Stop offset="0.4" stopColor={gold} stopOpacity={0.25} />
          <Stop offset="1" stopColor={gold} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={width / 2} cy={height * 0.5} r={reach} fill="url(#trophy-glow)" />
    </Svg>
  );
}

export interface LudoVictoryScreenProps {
  game: LudoGame;
  /** The colour played from this phone; undefined in Pass & Play, where the winner's rewards are shown. */
  myColor?: PlayerColor;
  /** Decides the rewards; without it no rewards are shown. */
  match?: MatchInfo;
  clock: string;
  onExit: () => void;
  onRestart?: () => void;
}

/** Party pieces that stay scattered in the background: x and y as fractions of the frame, kind, colour and tilt. */
const BACKDROP_CONFETTI: readonly { x: number; y: number; kind: 'chip' | 'curl' | 'spark'; color: number; angle: number }[] = [
  { x: 0.08, y: 0.1, kind: 'curl', color: 0, angle: -20 },
  { x: 0.2, y: 0.05, kind: 'chip', color: 1, angle: 30 },
  { x: 0.06, y: 0.24, kind: 'chip', color: 2, angle: -15 },
  { x: 0.16, y: 0.32, kind: 'spark', color: 5, angle: 0 },
  { x: 0.04, y: 0.4, kind: 'chip', color: 3, angle: 45 },
  { x: 0.13, y: 0.18, kind: 'spark', color: 5, angle: 0 },
  { x: 0.82, y: 0.06, kind: 'chip', color: 3, angle: -35 },
  { x: 0.9, y: 0.15, kind: 'curl', color: 4, angle: 25 },
  { x: 0.94, y: 0.27, kind: 'chip', color: 0, angle: 15 },
  { x: 0.84, y: 0.33, kind: 'spark', color: 5, angle: 0 },
  { x: 0.96, y: 0.42, kind: 'chip', color: 1, angle: -50 },
  { x: 0.87, y: 0.22, kind: 'spark', color: 5, angle: 0 },
  { x: 0.7, y: 0.03, kind: 'chip', color: 2, angle: 60 },
  { x: 0.3, y: 0.13, kind: 'chip', color: 4, angle: -40 },
];

/** A soft warm glow behind the trophy fading into the navy, with confetti and streamers scattered around. */
function VictoryBackdrop({ width, height }: { width: number; height: number }) {
  const [glow, ...colors] = useThemeColors([
    '--color-gold',
    '--color-burgundy-light',
    '--color-player-blue-light',
    '--color-player-green',
    '--color-player-yellow',
    '--color-royal-light',
    '--color-gold-light',
  ]);
  return (
    <Svg pointerEvents="none" width={width} height={height} style={{ position: 'absolute' }}>
      <Defs>
        <RadialGradient id="victory-backdrop" cx={width / 2} cy={height * 0.24} r={width * 0.9} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={glow} stopOpacity={0.26} />
          <Stop offset="0.4" stopColor={glow} stopOpacity={0.07} />
          <Stop offset="1" stopColor={glow} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={height} fill="url(#victory-backdrop)" />
      {BACKDROP_CONFETTI.map(({ x, y, kind, color, angle }) => {
        const fill = colors[color];
        return (
          <G key={`${x}-${y}`} transform={`translate(${x * width} ${y * height}) rotate(${angle})`} opacity={0.85}>
            {kind === 'chip' && <Rect x={-4} y={-2.5} width={8} height={5} rx={1} fill={fill} />}
            {kind === 'curl' && <Path d="M-10 -4 C-6 -10 -2 2 2 -4 C6 -10 10 2 14 -4" stroke={fill} strokeWidth={3} fill="none" strokeLinecap="round" />}
            {kind === 'spark' && <Path d="M0 -6 L1.4 -1.4 L6 0 L1.4 1.4 L0 6 L-1.4 1.4 L-6 0 L-1.4 -1.4 Z" fill={fill} />}
          </G>
        );
      })}
    </Svg>
  );
}

export function LudoVictoryScreen({ game, myColor, match, clock, onExit, onRestart }: LudoVictoryScreenProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [gold, onGold] = useThemeColors(['--color-gold-light', '--color-text-on-gold']);
  const standings = rankPlayers(game);
  const entries = standingEntries(game, standings);
  const winner = standings[0].player;
  const earnerColor = myColor ?? match?.rewardColor;
  const viewer = standings.find((standing) => standing.player.color === (earnerColor ?? game.winner)) ?? standings[0];
  const rewards = match ? rewardsForPlace(match.mode, viewer.rank) : null;
  // Your colour finished first, or (Multi-Color Mode) your partner colour did and you share 1st place.
  const youWon = myColor !== undefined && viewer.player.color === myColor && viewer.rank === 1;
  const lost = myColor !== undefined && !youWon;
  const title = youWon ? 'GG! You Won! 🔥' : `${winner.name} Wins!`;
  const tagline = lost ? 'Good game! Go again? 🎲' : "That's a W! 👑";
  const frameWidth = Math.min(width - 16, 440);
  const contentWidth = frameWidth - 28;
  const frameHeight = height - insets.top - insets.bottom - 14;

  // Everything fits on one screen: the trophy takes whatever height the rest leaves over, and on a
  // phone too short even for the smallest trophy the whole column shrinks to fit (no scrolling).
  const compact = entries.length > 2;
  const ribbonWidth = Math.min(contentWidth + 8, 370);
  const [area, setArea] = useState(0);
  const [logoHeight, setLogoHeight] = useState(0);
  const [restHeight, setRestHeight] = useState(0);
  const measured = area > 0 && logoHeight > 0 && restHeight > 0;
  const natural = logoHeight + restHeight + TROPHY_PADDING - TROPHY_OVERLAP;
  const trophyHeight = Math.max(MIN_TROPHY_HEIGHT, Math.min(MAX_TROPHY_HEIGHT, area - natural));
  const fit = measured ? Math.min(1, area / (natural + trophyHeight)) : 1;

  const share = () => {
    const message = youWon ? `GG! I just won a game of LudoQuest in ${clock}. Think you can beat me?` : `${winner.name} won our LudoQuest game in ${clock}!`;
    Share.share({ message }).catch(() => undefined);
  };

  return (
    <Animated.View
      entering={FadeIn.delay(SHOW_DELAY_MS).duration(duration.slow)}
      className="absolute inset-0 z-40 items-center bg-night-deep"
      style={{ paddingTop: insets.top + 6, paddingBottom: insets.bottom + 8 }}>
      <View className="flex-1 overflow-hidden rounded-card border-2 border-gold-line bg-gradient-victory" style={{ width: frameWidth }}>
        <VictoryBackdrop width={frameWidth} height={frameHeight} />
        <BoardCorner side="left" size={frameWidth * 0.42} />
        <BoardCorner side="right" size={frameWidth * 0.42} />
        <View pointerEvents="none" className="absolute inset-1 rounded-card-inner border border-gold-faint" />

        <View className="flex-1" onLayout={(event) => setArea(event.nativeEvent.layout.height)}>
        <View className="items-center pt-2.5 pb-3" style={{ opacity: measured ? 1 : 0, transform: [{ scale: fit }], transformOrigin: 'top' }}>
          <Animated.View
            entering={enter.fade().delay(SHOW_DELAY_MS)}
            className="z-10"
            onLayout={(event) => setLogoHeight(event.nativeEvent.layout.height)}>
            <LudoQuestLogo width={128} />
          </Animated.View>

          {/* The trophy sits on the ribbon, with rays and sparkles behind it. */}
          <View className="w-full items-center" style={{ height: trophyHeight, marginTop: -12, marginBottom: -(TROPHY_OVERLAP - 12) }}>
            {measured && (
              <>
                <View pointerEvents="none" className="absolute items-center justify-center" style={{ width: contentWidth, height: trophyHeight }}>
                  <View className="absolute items-center justify-center opacity-50" style={{ width: trophyHeight * 1.7, height: trophyHeight * 1.7 }}>
                    <RayBurst size={trophyHeight * 1.7} />
                  </View>
                  <Sparkles width={contentWidth} height={trophyHeight} />
                </View>
                <Animated.View entering={enter.pop(2).delay(SHOW_DELAY_MS + 100)}>
                  <VictoryTrophy width={trophyHeight / MASCOT_ASPECT} />
                </Animated.View>
              </>
            )}
          </View>

          <View className="items-center gap-2.5" onLayout={(event) => setRestHeight(event.nativeEvent.layout.height)}>
          <VictoryRibbon title={title} tagline={tagline} width={ribbonWidth} />

          <Animated.View
            entering={enter.fade().delay(SHOW_DELAY_MS + 450)}
            className="flex-row items-center gap-1.5 rounded-full border border-gold-line bg-navy-deep px-3.5 py-1">
            <Timer size={14} color={gold} />
            <AppText variant="caption" tone="heading">
              Match Time: {clock}
            </AppText>
          </Animated.View>

          <View className="gap-1.5" style={{ width: contentWidth }}>
            {entries.map((entry, index) => (
              <StandingRow
                key={entry.player.color}
                standing={entry}
                index={index}
                compact={compact}
                isYou={myColor !== undefined && (entry.player.color === myColor || entry.partner === myColor)}
              />
            ))}
          </View>

          {rewards && (
            <Animated.View
              entering={enter.fadeUp(8).delay(SHOW_DELAY_MS + 900)}
              className="rounded-card border border-gold-line bg-navy-deep px-3 pt-4 pb-3"
              style={{ width: contentWidth }}>
              <PanelTitle>{earnerColor === undefined ? `${winner.name}'s Rewards` : 'Rewards Earned'}</PanelTitle>
              <View className="flex-row gap-2.5">
                <RewardTile kind="coins" amount={rewards.coins} label="Coins" index={0} />
                {rewards.gems > 0 && <RewardTile kind="gems" amount={rewards.gems} label={rewards.gems === 1 ? 'Diamond' : 'Diamonds'} index={1} />}
                <RewardTile kind="score" amount={rewards.score} label="Score Points" index={2} />
              </View>
            </Animated.View>
          )}

          <Animated.View entering={enter.fadeUp(9).delay(SHOW_DELAY_MS + 1200)} className="flex-row items-center gap-2.5" style={{ width: contentWidth }}>
            {onRestart ? (
              <PlayAgainButton label="Play Again 🚀" icon={<RotateCcw size={20} color={onGold} strokeWidth={2.6} />} onPress={onRestart} />
            ) : (
              <PlayAgainButton label="Back to Home" icon={<House size={20} color={onGold} strokeWidth={2.6} />} onPress={onExit} />
            )}
            {onRestart && <RoundButton label="Back to Home" icon={<House size={22} color={gold} />} onPress={onExit} />}
            <RoundButton label="Share result" icon={<Share2 size={22} color={gold} />} onPress={share} />
          </Animated.View>
          </View>
        </View>
        </View>
      </View>
      <Confetti />
    </Animated.View>
  );
}

/**
 * End-of-match screen: confetti, a trophy on a ray burst, the "You Win!" ribbon, the final table with
 * scores, and the rewards earned. Every animation plays once.
 */
import { Coins, Crown, Gem, Gift, House, RotateCcw, Star, Trophy, type LucideIcon } from 'lucide-react-native';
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
import { duration, enter } from '@/theme/motion';
import type { PlayerColor } from '@/types/game';
import { cn } from '@/utils/class-names';

/** Wait for the winning token to land (and its celebration) before the screen comes in. */
const SHOW_DELAY_MS = 900;
const COUNT_UP_MS = 1100;
const CONFETTI_PIECES = 36;
const TROPHY_SIZE = 150;
const RAYS = 14;

interface Rewards {
  coins: number;
  gems: number;
  xp: number;
  chest: boolean;
}

/** What each finishing place earns. Shown only for now: there is no wallet to add it to yet. */
const REWARDS_BY_RANK: readonly Rewards[] = [
  { coins: 500, gems: 10, xp: 150, chest: true },
  { coins: 200, gems: 3, xp: 90, chest: false },
  { coins: 100, gems: 0, xp: 60, chest: false },
  { coins: 50, gems: 0, xp: 30, chest: false },
];

const PLAYER_RING: Record<PlayerColor, string> = {
  red: 'border-player-red bg-player-red-dark',
  green: 'border-player-green bg-player-green-dark',
  yellow: 'border-player-yellow bg-player-yellow-dark',
  blue: 'border-player-blue bg-player-blue-dark',
};

/** Gold, silver, bronze, then steel. */
const MEDAL_CLASSES = ['bg-gradient-gold border-gold-pale', 'bg-text-muted border-text-soft', 'bg-gold-dark border-gold', 'bg-pillar-light border-pillar'];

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
            <Stop offset="0" stopColor={glow} stopOpacity={0.9} />
            <Stop offset="1" stopColor={glow} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={half} cy={half} r={half} fill="url(#victory-glow)" />
        {rays.map((points) => (
          <Polygon key={points} points={points} fill={gold} opacity={0.14} />
        ))}
      </Svg>
    </Animated.View>
  );
}

/** Gold cup with a star, framed by laurels. Drawn in a 120×120 box. */
function TrophyArt({ size }: { size: number }) {
  const [pale, light, gold, dark, deep, shine] = useThemeColors([
    '--color-gold-pale',
    '--color-gold-light',
    '--color-gold',
    '--color-gold-dark',
    '--color-gold-deep',
    '--color-white',
  ]);
  const leaves = Array.from({ length: 6 }, (_, index) => {
    const angle = ((112 + index * 22) * Math.PI) / 180;
    return { x: 60 + Math.cos(angle) * 50, y: 58 + Math.sin(angle) * 46, rotate: 112 + index * 22 + 70 };
  });
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <Defs>
        <LinearGradient id="cup" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={dark} />
          <Stop offset="0.35" stopColor={pale} />
          <Stop offset="0.6" stopColor={light} />
          <Stop offset="1" stopColor={dark} />
        </LinearGradient>
        <LinearGradient id="base" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={gold} />
          <Stop offset="1" stopColor={deep} />
        </LinearGradient>
      </Defs>
      {[1, -1].map((side) => (
        <G key={side} transform={side === -1 ? 'translate(120 0) scale(-1 1)' : undefined}>
          {leaves.map((leaf) => (
            <Ellipse
              key={leaf.rotate}
              cx={leaf.x}
              cy={leaf.y}
              rx={7.5}
              ry={3.2}
              fill="url(#base)"
              stroke={light}
              strokeWidth={0.6}
              transform={`rotate(${leaf.rotate} ${leaf.x} ${leaf.y})`}
            />
          ))}
        </G>
      ))}
      <Path d="M33 28 C17 26 15 50 37 56" stroke={gold} strokeWidth={5} fill="none" strokeLinecap="round" />
      <Path d="M87 28 C103 26 105 50 83 56" stroke={gold} strokeWidth={5} fill="none" strokeLinecap="round" />
      <Path d="M31 20 H89 V40 C89 62 76 74 60 74 C44 74 31 62 31 40 Z" fill="url(#cup)" stroke={dark} strokeWidth={1} />
      <Ellipse cx={60} cy={20} rx={29} ry={4.5} fill={pale} stroke={gold} strokeWidth={1} />
      <Path d="M38 26 C37 44 41 58 50 66" stroke={shine} strokeWidth={3} fill="none" opacity={0.35} strokeLinecap="round" />
      <Polygon
        points="60,32 63.5,40.5 72.5,41 65.5,46.8 67.8,55.5 60,50.6 52.2,55.5 54.5,46.8 47.5,41 56.5,40.5"
        fill={pale}
        stroke={dark}
        strokeWidth={1}
      />
      <Rect x={54} y={74} width={12} height={10} fill="url(#base)" />
      <Ellipse cx={60} cy={84} rx={10} ry={3} fill={gold} />
      <Path d="M43 98 H77 L73 86 H47 Z" fill="url(#base)" stroke={dark} strokeWidth={0.8} />
      <Rect x={38} y={98} width={44} height={9} rx={2} fill="url(#base)" stroke={light} strokeWidth={0.8} />
    </Svg>
  );
}

/** Burgundy ribbon with folded tails, carrying the headline. */
function Ribbon({ title, width }: { title: string; width: number }) {
  const [light, base, darkRed, gold] = useThemeColors(['--color-burgundy-light', '--color-burgundy', '--color-burgundy-dark', '--color-gold']);
  const height = 62;
  return (
    <Animated.View entering={enter.pop(3).delay(SHOW_DELAY_MS + 250)} className="-mt-8 items-center justify-center" style={{ width, height }}>
      <Svg width={width} height={height} viewBox="0 0 300 62" preserveAspectRatio="none" style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id="ribbon" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={light} />
            <Stop offset="1" stopColor={base} />
          </LinearGradient>
        </Defs>
        <Path d="M4 22 H44 V58 H4 L16 40 Z" fill={darkRed} />
        <Path d="M296 22 H256 V58 H296 L284 40 Z" fill={darkRed} />
        <Path d="M30 8 Q150 -2 270 8 V48 Q150 38 30 48 Z" fill="url(#ribbon)" stroke={gold} strokeWidth={2} />
      </Svg>
      <AppText variant="h1" tone="heading" align="center" raised numberOfLines={1} adjustsFontSizeToFit className="-mt-2 px-12">
        {title}
      </AppText>
    </Animated.View>
  );
}

function StandingRow({ standing, isYou, index }: { standing: PlayerStanding; isYou: boolean; index: number }) {
  const shades = usePlayerShades();
  const gold = useThemeColor('--color-gold-light');
  const { player, rank, score } = standing;
  const shown = useCountUp(score, SHOW_DELAY_MS + 500 + index * 120);
  const first = rank === 1;
  return (
    <Animated.View
      entering={enter.fadeUp(4 + index).delay(SHOW_DELAY_MS + 400 + index * 90)}
      className={cn(
        'flex-row items-center gap-2.5 rounded-input border px-2.5 py-1.5',
        first ? 'border-gold-light bg-gold-faint shadow-glow-gold' : 'border-gold-faint bg-glass',
      )}>
      <View className={cn('h-8 w-8 items-center justify-center rounded-full border-2', MEDAL_CLASSES[rank - 1] ?? MEDAL_CLASSES[3])}>
        <AppText variant="title" tone={first ? 'onGold' : 'default'}>
          {rank}
        </AppText>
      </View>
      <View className={cn('h-9 w-9 items-center justify-center rounded-full border-2', PLAYER_RING[player.color])}>
        <PawnIcon color={player.color} shades={shades} width={17} />
      </View>
      <View className="flex-1">
        <AppText variant="bodyStrong" numberOfLines={1}>
          {player.name}
          {isYou ? ' (You)' : ''}
        </AppText>
        {first && (
          <View className="flex-row items-center gap-1">
            <Crown size={11} color={gold} fill={gold} />
            <AppText variant="micro" tone="gold">
              Winner
            </AppText>
          </View>
        )}
      </View>
      <View className="flex-row items-baseline gap-1.5 rounded-sm border border-gold-faint bg-input px-2 py-1">
        <AppText variant="micro" tone="muted">
          Score
        </AppText>
        <AppText variant="title" tone={first ? 'gold' : 'default'}>
          {shown}
        </AppText>
      </View>
    </Animated.View>
  );
}

function RewardTile({ icon: Icon, iconColor, amount, label, index }: {
  icon: LucideIcon;
  iconColor: ColorToken;
  amount: number | null;
  label: string;
  index: number;
}) {
  const color = useThemeColor(iconColor);
  const shown = useCountUp(amount ?? 0, SHOW_DELAY_MS + 1100 + index * 150);
  return (
    <Animated.View
      entering={enter.pop(index).delay(SHOW_DELAY_MS + 1000 + index * 120)}
      className="flex-1 items-center gap-1 rounded-input border border-gold-line bg-input px-1 py-2.5">
      <Icon size={28} color={color} fill={color} fillOpacity={0.25} strokeWidth={1.8} />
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
  const rewards = REWARDS_BY_RANK[viewer.rank - 1] ?? REWARDS_BY_RANK[REWARDS_BY_RANK.length - 1];
  const youWon = myColor !== undefined && winner.color === myColor;
  const title = youWon ? 'You Win!' : `${winner.name} Wins!`;
  const tagline = youWon
    ? `Legendary run! All four tokens home in ${clock}.`
    : myColor !== undefined
      ? `So close! Finished #${viewer.rank}. Your comeback starts now.`
      : `Champion of the board in ${clock}!`;
  const contentWidth = Math.min(width - 32, 420);

  return (
    <Animated.View entering={FadeIn.delay(SHOW_DELAY_MS).duration(duration.slow)} className="absolute inset-0 z-40 bg-gradient-night">
      <View className="absolute inset-0 bg-shadow" />
      <ScrollView
        contentContainerClassName="items-center gap-3 px-4"
        contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }}
        showsVerticalScrollIndicator={false}>
        <Animated.View entering={enter.fade().delay(SHOW_DELAY_MS)}>
          <LudoArenaLogo width={110} />
        </Animated.View>

        <View className="items-center justify-center" style={{ width: contentWidth, height: TROPHY_SIZE + 30 }}>
          <RayBurst size={TROPHY_SIZE * 2} />
          <Animated.View entering={enter.pop(2).delay(SHOW_DELAY_MS + 100)}>
            <TrophyArt size={TROPHY_SIZE} />
          </Animated.View>
        </View>

        <Ribbon title={title} width={Math.min(contentWidth, 330)} />
        <Animated.View entering={enter.fade().delay(SHOW_DELAY_MS + 450)}>
          <AppText variant="fancySmall" tone="gold" align="center">
            {tagline}
          </AppText>
        </Animated.View>

        <View className="gap-2" style={{ width: contentWidth }}>
          {standings.map((standing, index) => (
            <StandingRow key={standing.player.color} standing={standing} index={index} isYou={standing.player.color === myColor} />
          ))}
        </View>

        <Animated.View
          entering={enter.fadeUp(8).delay(SHOW_DELAY_MS + 900)}
          className="gap-2 rounded-card border border-gold-line bg-glass p-3"
          style={{ width: contentWidth }}>
          <AppText variant="h3" tone="heading" align="center">
            {myColor === undefined ? `${winner.name}'s Rewards` : 'Rewards Earned'}
          </AppText>
          <View className="flex-row gap-2">
            <RewardTile icon={Coins} iconColor="--color-gold-light" amount={rewards.coins} label="Coins" index={0} />
            <RewardTile icon={Gem} iconColor="--color-mode-blue" amount={rewards.gems} label="Gems" index={1} />
            <RewardTile icon={Star} iconColor="--color-gold" amount={rewards.xp} label="XP" index={2} />
            {rewards.chest ? (
              <RewardTile icon={Gift} iconColor="--color-burgundy-light" amount={null} label="Victory Chest" index={3} />
            ) : (
              <RewardTile icon={Trophy} iconColor="--color-gold-light" amount={viewer.score} label="Match Score" index={3} />
            )}
          </View>
        </Animated.View>

        <Animated.View entering={enter.fadeUp(9).delay(SHOW_DELAY_MS + 1200)} className="flex-row gap-3" style={{ width: contentWidth }}>
          <Button label={onRestart ? 'Home' : 'Back to Home'} variant="outline" icon={<House size={18} color={gold} />} onPress={onExit} className="flex-1" />
          {onRestart && <Button label="Play Again" icon={<RotateCcw size={18} color={onGold} />} onPress={onRestart} className="flex-1" />}
        </Animated.View>
      </ScrollView>
      <Confetti />
    </Animated.View>
  );
}

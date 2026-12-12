import { router } from 'expo-router';
import {
  Award,
  ChartNoAxesColumnIncreasing,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Coins,
  Crown,
  Flame,
  Gem,
  Pencil,
  Settings,
  Swords,
  Target,
  Trophy,
  type LucideIcon,
} from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';

import { BOARD_STAGE_ASPECT, BoardStage } from '@/components/game/board-stage';
import { Dice } from '@/components/game/dice';
import { LoadGate, MenuRow, Panel, PlayerAvatar, PlayerPage } from '@/components/player/player-ui';
import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { useThemeColor, useThemeColors, type ColorToken } from '@/hooks/use-theme-color';
import { getCachedUser } from '@/services/auth-service';
import { fetchAchievements, fetchMyRecord, fetchWinStreak, formatCount, useLoadable, winRate, type PlayerRecord } from '@/services/player-service';
import { duration, enter, pressScale } from '@/theme/motion';
import { cn } from '@/utils/class-names';

const AVATAR_SIZE = 112;
/** The avatar plus its gold ring. */
const RING_SIZE = AVATAR_SIZE + 12;

interface ProfileData {
  record: PlayerRecord;
  /** Achievements completed out of all of them; null if they could not be loaded. */
  achievements: { done: number; total: number } | null;
  winStreak: number;
}

/** The record is required; achievements and the streak are extras that must not block the page. */
async function loadProfile(): Promise<ProfileData> {
  const [record, achievements, winStreak] = await Promise.all([
    fetchMyRecord(),
    fetchAchievements().then(
      (list) => ({ done: list.filter((item) => item.progress >= item.target).length, total: list.length }),
      () => null,
    ),
    fetchWinStreak().catch(() => 0),
  ]);
  return { record, achievements, winStreak };
}

function EditButton() {
  const gold = useThemeColor('--color-gold-light');
  return (
    <BouncyPressable
      onPress={() => router.push('/settings')}
      accessibilityRole="button"
      accessibilityLabel="Edit account"
      className="h-10 w-10 items-center justify-center rounded-input border-2 border-gold-light bg-glass">
      <Pencil size={17} color={gold} strokeWidth={2.6} />
    </BouncyPressable>
  );
}

/** The avatar in a glowing, crowned gold ring on a gold pedestal, over a board with the four pawns and two dice. */
function ProfileHero({ id, name, width }: { id: string; name: string; width: number }) {
  const [onGold, pale, light, gold, dark, deep] = useThemeColors([
    '--color-text-on-gold',
    '--color-gold-pale',
    '--color-gold-light',
    '--color-gold',
    '--color-gold-dark',
    '--color-gold-deep',
  ]);
  const boardHeight = width * BOARD_STAGE_ASPECT;
  const height = RING_SIZE + 30 + boardHeight * 0.42;
  const glow = RING_SIZE * 1.9;
  return (
    <Animated.View entering={enter.fade()} style={{ width, height }} className="items-center">
      <View pointerEvents="none" className="absolute bottom-0">
        <BoardStage width={width} showDice={false} />
      </View>
      <View className="absolute rotate-[-14deg]" style={{ left: width * 0.07, top: RING_SIZE * 0.32 }}>
        <Dice value={3} size={30} />
      </View>
      <View className="absolute rotate-[16deg]" style={{ right: width * 0.07, top: RING_SIZE * 0.42 }}>
        <Dice value={5} size={28} />
      </View>

      {/* Glow, then the pedestal the ring stands on. */}
      <Svg pointerEvents="none" width={glow} height={glow} style={{ position: 'absolute', top: 30 + RING_SIZE / 2 - glow / 2 }}>
        <Defs>
          <RadialGradient id="profile-glow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={light} stopOpacity={0.55} />
            <Stop offset="0.5" stopColor={gold} stopOpacity={0.15} />
            <Stop offset="1" stopColor={gold} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={glow / 2} cy={glow / 2} r={glow / 2} fill="url(#profile-glow)" />
      </Svg>
      <Svg pointerEvents="none" width={RING_SIZE * 1.3} height={34} viewBox="0 0 160 34" style={{ position: 'absolute', top: 30 + RING_SIZE - 16 }}>
        <Defs>
          <LinearGradient id="profile-pedestal" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={light} />
            <Stop offset="0.5" stopColor={gold} />
            <Stop offset="1" stopColor={deep} />
          </LinearGradient>
        </Defs>
        <Path d="M6 12 V22 A74 10 0 0 0 154 22 V12 Z" fill="url(#profile-pedestal)" />
        <Ellipse cx={80} cy={12} rx={74} ry={10} fill={dark} stroke={pale} strokeWidth={1.2} />
      </Svg>

      <View className="mt-7.5 rounded-full bg-gradient-gold-rim p-1.5 shadow-glow-gold" style={{ width: RING_SIZE, height: RING_SIZE }}>
        <PlayerAvatar id={id} name={name} size={AVATAR_SIZE} />
        <View pointerEvents="none" className="absolute -top-8 self-center">
          <Crown size={40} color={light} fill={gold} strokeWidth={1.6} />
        </View>
        <BouncyPressable
          onPress={() => router.push('/settings')}
          accessibilityRole="button"
          accessibilityLabel="Edit account"
          className="absolute right-0 bottom-2 h-9 w-9 items-center justify-center rounded-full border-2 border-night-deep bg-gradient-gold-rim">
          <Pencil size={15} color={onGold} strokeWidth={2.6} />
        </BouncyPressable>
      </View>
    </Animated.View>
  );
}

/**
 * See-through coloured glass: a faint dark wash and the card's colour at low strength, behind the content,
 * so the arena shows through the tile.
 */
function GlassTint({ face }: { face: string }) {
  return (
    <>
      <View pointerEvents="none" className="absolute inset-0 bg-night-deep opacity-35" />
      <View pointerEvents="none" className={cn('absolute inset-0 opacity-40', face)} />
      <View pointerEvents="none" className="absolute inset-x-0 top-0 h-1/2 bg-gradient-gloss opacity-10" />
    </>
  );
}

function StatCard({ icon: Icon, tint, value, label, face, rim, index }: {
  icon: LucideIcon;
  tint: ColorToken;
  value: string;
  label: string;
  face: string;
  rim: string;
  index: number;
}) {
  const color = useThemeColor(tint);
  return (
    <Animated.View
      entering={enter.fadeUp(index)}
      accessible
      accessibilityLabel={`${label}: ${value}`}
      className={cn('flex-1 items-center overflow-hidden rounded-input border-2 px-1 pt-2 pb-2.5', rim)}>
      <GlassTint face={face} />
      <Icon size={26} color={color} fill={color} fillOpacity={0.35} strokeWidth={1.9} />
      <AppText variant="h2" tone="default" numberOfLines={1} className="mt-0.5">
        {value}
      </AppText>
      <AppText variant="micro" tone="soft" numberOfLines={1}>
        {label}
      </AppText>
    </Animated.View>
  );
}

/** Rising bars and a trend line, drawn in a 76×40 box. */
function ChartArt() {
  const [cyan, glow] = useThemeColors(['--color-robot-glow', '--color-robot-glow-light']);
  return (
    <Svg width={76} height={40} viewBox="0 0 76 40">
      {[8, 14, 11, 20, 17, 27].map((bar, index) => (
        <Rect key={index} x={4 + index * 11} y={38 - bar} width={7} height={bar} rx={1.5} fill={cyan} opacity={0.25 + index * 0.08} />
      ))}
      <Path d="M4 30 L18 24 L30 27 L44 16 L56 19 L70 6" stroke={glow} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <Path d="M64 6 H70 V12" stroke={glow} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** A gold medal on a red ribbon, drawn in a 76×40 box. */
function MedalArt() {
  const [pale, light, gold, dark, red, redDark] = useThemeColors([
    '--color-gold-pale',
    '--color-gold-light',
    '--color-gold',
    '--color-gold-dark',
    '--color-player-red',
    '--color-burgundy-dark',
  ]);
  return (
    <Svg width={76} height={40} viewBox="0 0 76 40">
      <Defs>
        <RadialGradient id="profile-medal" cx="40%" cy="35%" r="65%">
          <Stop offset="0" stopColor={pale} />
          <Stop offset="0.5" stopColor={light} />
          <Stop offset="1" stopColor={dark} />
        </RadialGradient>
      </Defs>
      <Polygon points="40,0 48,0 44,14" fill={redDark} />
      <Polygon points="48,0 56,0 50,14" fill={red} />
      <Circle cx={48} cy={24} r={14} fill="url(#profile-medal)" stroke={dark} strokeWidth={1.2} />
      <Circle cx={48} cy={24} r={10} fill="none" stroke={gold} strokeWidth={1.2} />
      <Polygon points="48,17 50,22 55,22.4 51.2,25.6 52.4,30.6 48,27.8 43.6,30.6 44.8,25.6 41,22.4 46,22" fill={dark} />
    </Svg>
  );
}

/** A three-step podium with a crown over first place, drawn in a 76×40 box. */
function PodiumArt() {
  const [light, gold, dark, silver, bronze] = useThemeColors([
    '--color-gold-light',
    '--color-gold',
    '--color-gold-dark',
    '--color-silver',
    '--color-bronze',
  ]);
  return (
    <Svg width={76} height={40} viewBox="0 0 76 40">
      <Rect x={18} y={22} width={14} height={18} rx={1.5} fill={silver} opacity={0.8} />
      <Rect x={32} y={14} width={14} height={26} rx={1.5} fill={gold} />
      <Rect x={46} y={26} width={14} height={14} rx={1.5} fill={bronze} opacity={0.85} />
      <Path d="M33 10 L32 2 L36 6 L39 0 L42 6 L46 2 L45 10 Z" fill={light} stroke={dark} strokeWidth={0.8} strokeLinejoin="round" />
    </Svg>
  );
}

/** Two interlocking gears, drawn in a 76×40 box. */
function GearsArt() {
  const [blue, light] = useThemeColors(['--color-player-blue-light', '--color-mode-blue']);
  const gear = (cx: number, cy: number, r: number, teeth: number, color: string) => (
    <G>
      {Array.from({ length: teeth }, (_, index) => (
        <Rect
          key={index}
          x={cx - r * 0.18}
          y={cy - r - r * 0.28}
          width={r * 0.36}
          height={r * 0.5}
          rx={1}
          fill={color}
          transform={`rotate(${(360 / teeth) * index} ${cx} ${cy})`}
        />
      ))}
      <Circle cx={cx} cy={cy} r={r} fill={color} />
      <Circle cx={cx} cy={cy} r={r * 0.42} fill="none" stroke={blue} strokeWidth={2} opacity={0.6} />
    </G>
  );
  return (
    <Svg width={76} height={40} viewBox="0 0 76 40" opacity={0.8}>
      {gear(34, 22, 11, 8, light)}
      {gear(56, 14, 7, 7, blue)}
    </Svg>
  );
}

/** A coloured menu card: icon, label (and anything under it), artwork on the right, then a chevron. */
function ProfileCard({ icon: Icon, label, face, rim, art, onPress, expanded, index, children }: {
  icon: LucideIcon;
  label: string;
  face: string;
  rim: string;
  art: ReactNode;
  onPress: () => void;
  /** For a card that opens a section below it. */
  expanded?: boolean;
  index: number;
  children?: ReactNode;
}) {
  const gold = useThemeColor('--color-gold-light');
  const Chevron = expanded === undefined ? ChevronRight : expanded ? ChevronUp : ChevronDown;
  return (
    <Animated.View entering={enter.fadeUp(index)}>
      <BouncyPressable
        onPress={onPress}
        scaleTo={pressScale.subtle}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={expanded === undefined ? undefined : { expanded }}
        className={cn('min-h-14 flex-row items-center gap-3 overflow-hidden rounded-input border py-2 pr-3 pl-3.5', rim)}>
        <GlassTint face={face} />
        <Icon size={24} color={gold} fill={gold} fillOpacity={0.3} strokeWidth={2} />
        <View className="min-w-0 flex-1 gap-1">
          <AppText variant="title" tone="default" numberOfLines={1}>
            {label}
          </AppText>
          {children}
        </View>
        <View pointerEvents="none" className="opacity-70">{art}</View>
        <Chevron size={20} color={gold} strokeWidth={2.6} />
      </BouncyPressable>
    </Animated.View>
  );
}

/** "7/12" and a gold bar, under the Achievements label. */
function AchievementProgress({ done, total }: { done: number; total: number }) {
  const share = total > 0 ? done / total : 0;
  return (
    <View className="flex-row items-center gap-2">
      <View className="h-2 flex-1 overflow-hidden rounded-full border border-gold-faint bg-track">
        <View className="h-full rounded-full bg-gradient-progress" style={{ width: `${share * 100}%` }} />
      </View>
      <View className="rounded-full border border-gold-line bg-night-deep px-2">
        <AppText variant="micro" tone="gold">
          {done}/{total}
        </AppText>
      </View>
    </View>
  );
}

function ProfileBody({ data }: { data: ProfileData }) {
  const { record, achievements, winStreak } = data;
  const { width } = useWindowDimensions();
  const [statsOpen, setStatsOpen] = useState(false);
  const name = getCachedUser()?.name ?? record.name;
  return (
    <>
      <View className="-mt-1 items-center">
        <ProfileHero id={record.userId} name={name} width={Math.min(width - 32, 420)} />
        <AppText variant="pageTitle" tone="heading" align="center" numberOfLines={1} raised className="mt-1">
          {name}
        </AppText>
      </View>

      <View className="flex-row gap-2.5">
        <StatCard icon={Trophy} tint="--color-gold-light" value={formatCount(record.matches)} label="Matches" face="bg-gradient-profile-teal" rim="border-robot-glow" index={1} />
        <StatCard
          icon={Target}
          tint="--color-player-red-light"
          value={`${Math.round(winRate(record) * 100)}%`}
          label="Win Rate"
          face="bg-gradient-profile-purple"
          rim="border-royal-light"
          index={2}
        />
        <StatCard icon={Flame} tint="--color-bronze-light" value={formatCount(winStreak)} label="Win Streak" face="bg-gradient-profile-crimson" rim="border-player-red-light" index={3} />
      </View>

      <View className="gap-2.5">
        <ProfileCard
          icon={ChartNoAxesColumnIncreasing}
          label="Statistics"
          face="bg-gradient-profile-teal"
          rim="border-night-glow"
          art={<ChartArt />}
          onPress={() => setStatsOpen((open) => !open)}
          expanded={statsOpen}
          index={4}
        />
        {statsOpen && (
          <Animated.View entering={FadeIn.duration(duration.fast)}>
            <Panel>
              <MenuRow icon={Coins} label="Coins" value={formatCount(record.coins)} />
              <MenuRow icon={Gem} label="Diamonds" value={formatCount(record.gems)} />
              <MenuRow icon={Crown} label="Wins" value={formatCount(record.wins)} />
              <MenuRow icon={Swords} label="Tokens Captured" value={formatCount(record.captures)} />
              <MenuRow icon={Target} label="Total Score" value={formatCount(record.score)} last />
            </Panel>
          </Animated.View>
        )}
        <ProfileCard
          icon={Award}
          label="Achievements"
          face="bg-gradient-profile-purple"
          rim="border-royal-light"
          art={<MedalArt />}
          onPress={() => router.push('/achievements')}
          index={5}>
          {achievements && <AchievementProgress done={achievements.done} total={achievements.total} />}
        </ProfileCard>
        <ProfileCard icon={Trophy} label="Leaderboard" face="bg-gradient-profile-teal" rim="border-night-glow" art={<PodiumArt />} onPress={() => router.push('/leaderboard')} index={6} />
        <ProfileCard icon={Settings} label="Settings" face="bg-gradient-profile-blue" rim="border-mode-blue" art={<GearsArt />} onPress={() => router.push('/settings')} index={7} />
      </View>
    </>
  );
}

export default function ProfileScreen() {
  const data = useLoadable(loadProfile);
  return (
    <PlayerPage title="My Profile" tab="profile" logo ornate headerRight={<EditButton />}>
      <LoadGate state={data}>{(loaded) => <ProfileBody data={loaded} />}</LoadGate>
    </PlayerPage>
  );
}

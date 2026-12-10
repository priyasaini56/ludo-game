import {
  Award,
  Blend,
  Bot,
  CalendarCheck,
  CalendarDays,
  CalendarHeart,
  Check,
  Crosshair,
  Crown,
  Dice6,
  Dices,
  Flame,
  Gamepad2,
  Globe,
  HeartHandshake,
  House,
  LayoutGrid,
  Lock,
  Medal,
  RefreshCcw,
  Rocket,
  Shield,
  ShieldCheck,
  Smartphone,
  Star,
  Swords,
  Target,
  TrendingUp,
  Trophy,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';

import { RewardArt, Ribbon, Sparkles } from '@/components/game/ludo-victory-screen';
import { LoadGate, Panel, PillTabs, WalletHeader, type PillOption } from '@/components/player/player-ui';
import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { FormMessage } from '@/components/ui/form-message';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Screen } from '@/components/ui/screen';
import { useThemeColors, type ColorToken } from '@/hooks/use-theme-color';
import {
  ACHIEVEMENT_COUNT,
  claimAchievement,
  fetchAchievements,
  fetchMyRecord,
  formatCount,
  formatReward,
  useLoadable,
  type Achievement,
  type AchievementCategory,
  type PlayerRecord,
} from '@/services/player-service';
import { duration, enter } from '@/theme/motion';
import { cn } from '@/utils/class-names';

const NOTICE_MS = 2500;
const CARD_STAGGER_MS = 40;
const TROPHY_WIDTH = 170;
const TROPHY_HEIGHT = 138;
const BADGE_SIZE = 50;
const RING_SIZE = 62;
const RING_STROKE = 7;

interface AchievementsData {
  achievements: Achievement[];
  record: PlayerRecord;
}

const loadAchievements = async (): Promise<AchievementsData> => {
  const [achievements, record] = await Promise.all([fetchAchievements(), fetchMyRecord()]);
  return { achievements, record };
};

type Filter = 'all' | AchievementCategory;

const FILTERS: readonly PillOption<Filter>[] = [
  { value: 'all', label: 'All', icon: LayoutGrid },
  { value: 'gameplay', label: 'Gameplay', icon: Gamepad2 },
  { value: 'streak', label: 'Win Streak', icon: Flame },
  { value: 'special', label: 'Special', icon: Star },
];

type BadgeTint = 'gold' | 'silver' | 'bronze' | 'emerald' | 'royal' | 'ruby' | 'sapphire';

/** Light, base and dark shade of each badge colour. */
const TINTS: Record<BadgeTint, readonly [ColorToken, ColorToken, ColorToken]> = {
  gold: ['--color-gold-light', '--color-gold', '--color-gold-deep'],
  silver: ['--color-silver-light', '--color-silver', '--color-silver-dark'],
  bronze: ['--color-bronze-light', '--color-bronze', '--color-bronze-dark'],
  emerald: ['--color-player-green-light', '--color-emerald-light', '--color-emerald-dark'],
  royal: ['--color-royal-light', '--color-royal', '--color-royal-dark'],
  ruby: ['--color-player-red-light', '--color-burgundy-light', '--color-burgundy-dark'],
  sapphire: ['--color-player-blue-light', '--color-player-blue', '--color-navy-deep'],
};

const BADGES: Record<string, { icon: LucideIcon; tint: BadgeTint }> = {
  'first-victory': { icon: Crown, tint: 'gold' },
  'rolling-master': { icon: Dices, tint: 'silver' },
  'dice-expert': { icon: Dice6, tint: 'gold' },
  'lucky-dice': { icon: Zap, tint: 'emerald' },
  'first-capture': { icon: Swords, tint: 'bronze' },
  'token-hunter': { icon: Crosshair, tint: 'ruby' },
  predator: { icon: Target, tint: 'royal' },
  'home-runner': { icon: House, tint: 'sapphire' },
  'safe-master': { icon: ShieldCheck, tint: 'emerald' },
  'match-player': { icon: Gamepad2, tint: 'silver' },
  'match-veteran': { icon: Medal, tint: 'bronze' },
  'ludo-legend': { icon: Award, tint: 'royal' },
  'winning-start': { icon: TrendingUp, tint: 'emerald' },
  'win-streak-3': { icon: Flame, tint: 'bronze' },
  'hot-streak': { icon: Flame, tint: 'ruby' },
  unstoppable: { icon: Rocket, tint: 'sapphire' },
  dominator: { icon: Shield, tint: 'royal' },
  'perfect-champion': { icon: Crown, tint: 'gold' },
  'social-player': { icon: Users, tint: 'emerald' },
  'friendly-champion': { icon: HeartHandshake, tint: 'ruby' },
  'home-champion': { icon: Smartphone, tint: 'bronze' },
  'ai-slayer': { icon: Bot, tint: 'silver' },
  'online-warrior': { icon: Globe, tint: 'sapphire' },
  'online-champion': { icon: Trophy, tint: 'sapphire' },
  'all-rounder': { icon: Blend, tint: 'royal' },
  'regular-player': { icon: CalendarDays, tint: 'silver' },
  'dedicated-player': { icon: CalendarCheck, tint: 'emerald' },
  'loyal-player': { icon: CalendarHeart, tint: 'ruby' },
  'comeback-king': { icon: RefreshCcw, tint: 'bronze' },
  'royal-champion': { icon: Trophy, tint: 'royal' },
};
const DEFAULT_BADGE = { icon: Trophy, tint: 'gold' } as const;

type AchievementStatus = 'locked' | 'progress' | 'ready' | 'claimed';

function statusOf(achievement: Achievement): AchievementStatus {
  if (achievement.claimed) return 'claimed';
  if (achievement.progress >= achievement.target) return 'ready';
  return achievement.progress > 0 ? 'progress' : 'locked';
}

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
function TrophyArt() {
  const [pale, light, gold, dark, deep, white] = useThemeColors([
    '--color-gold-pale',
    '--color-gold-light',
    '--color-gold',
    '--color-gold-dark',
    '--color-gold-deep',
    '--color-white',
  ]);
  return (
    <Svg width={TROPHY_WIDTH} height={TROPHY_HEIGHT} viewBox="0 0 170 138">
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

function HeroGlow({ width, height }: { width: number; height: number }) {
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

function Hero() {
  const { width } = useWindowDimensions();
  const stageWidth = Math.min(width - 32, 400);
  const stageHeight = TROPHY_HEIGHT + 24;
  return (
    <View className="items-center">
      <View className="items-center justify-end" style={{ width: stageWidth, height: stageHeight }}>
        <Animated.View entering={enter.fade()} pointerEvents="none" className="absolute inset-0">
          <HeroGlow width={stageWidth} height={stageHeight} />
        </Animated.View>
        <Sparkles width={stageWidth} height={stageHeight} />
        <Animated.View entering={enter.fade()}>
          <TrophyArt />
        </Animated.View>
      </View>
      <Ribbon title="Achievements" width={Math.min(stageWidth - 8, 340)} variant="fancyTitle" delayMs={150} calm />
      <AppText variant="body" tone="soft" align="center" className="-mt-3 px-6">
        Complete milestones, earn rewards and show your skills!
      </AppText>
    </View>
  );
}

function ProgressRing({ fraction }: { fraction: number }) {
  const [track, fill] = useThemeColors(['--color-pillar', '--color-success']);
  const radius = (RING_SIZE - RING_STROKE) / 2;
  const circumference = 2 * Math.PI * radius;
  const percent = Math.round(fraction * 100);
  return (
    <View accessibilityLabel={`${percent}% of achievements unlocked`} className="items-center justify-center" style={{ width: RING_SIZE, height: RING_SIZE }}>
      <Svg width={RING_SIZE} height={RING_SIZE} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={radius} stroke={track} strokeWidth={RING_STROKE} fill="none" />
        <Circle
          cx={RING_SIZE / 2}
          cy={RING_SIZE / 2}
          r={radius}
          stroke={fill}
          strokeWidth={RING_STROKE}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={circumference * (1 - fraction)}
        />
      </Svg>
      <AppText variant="title" tone="heading">
        {percent}%
      </AppText>
    </View>
  );
}

function SummaryPanel({ achievements }: { achievements: Achievement[] }) {
  const [onGold] = useThemeColors(['--color-text-on-gold']);
  const unlocked = achievements.filter((achievement) => achievement.progress >= achievement.target).length;
  const ready = achievements.filter((achievement) => statusOf(achievement) === 'ready').length;
  return (
    <Panel index={2} className="flex-row items-center gap-3 bg-night-deep px-3.5 py-3">
      <View className="h-12 w-12 items-center justify-center rounded-full border-2 border-gold-pale bg-gradient-gold shadow-glow-gold">
        <Award size={26} color={onGold} strokeWidth={2.2} />
      </View>
      <View className="flex-1">
        <AppText variant="h2" tone="heading">
          {unlocked} / {ACHIEVEMENT_COUNT}
        </AppText>
        <AppText variant="caption" tone="soft">
          Achievements Unlocked
        </AppText>
        {ready > 0 && (
          <AppText variant="micro" tone="gold">
            {ready} {ready === 1 ? 'reward' : 'rewards'} ready to claim
          </AppText>
        )}
      </View>
      <ProgressRing fraction={unlocked / ACHIEVEMENT_COUNT} />
    </Panel>
  );
}

/** A hexagonal medal in the achievement's colour; faded while nothing has been done towards it. */
function Badge({ achievement, locked }: { achievement: Achievement; locked: boolean }) {
  const { icon: Icon, tint } = BADGES[achievement.key] ?? DEFAULT_BADGE;
  const [light, base, dark, rimLight, rimDark, white, muted] = useThemeColors([
    ...TINTS[tint],
    '--color-gold-pale',
    '--color-gold-dark',
    '--color-white',
    '--color-text-muted',
  ]);
  const id = `badge-${achievement.key}`;
  return (
    <View className={cn('items-center justify-center', locked && 'opacity-50')} style={{ width: BADGE_SIZE, height: BADGE_SIZE }}>
      <Svg width={BADGE_SIZE} height={BADGE_SIZE} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id={`${id}-rim`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={rimLight} />
            <Stop offset="1" stopColor={rimDark} />
          </LinearGradient>
          <LinearGradient id={`${id}-face`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={light} />
            <Stop offset="0.45" stopColor={base} />
            <Stop offset="1" stopColor={dark} />
          </LinearGradient>
        </Defs>
        <Polygon points="50,2 93,26 93,74 50,98 7,74 7,26" fill={`url(#${id}-rim)`} />
        <Polygon points="50,11 85,31 85,69 50,89 15,69 15,31" fill={`url(#${id}-face)`} stroke={dark} strokeWidth={1.5} />
        <Polygon points="50,11 85,31 50,45 15,31" fill={white} opacity={0.14} />
      </Svg>
      <Icon size={24} color={white} fill={white} fillOpacity={0.25} strokeWidth={2.2} />
      {locked && (
        <View className="absolute right-0 bottom-0 h-5 w-5 items-center justify-center rounded-full border border-gold-line bg-night-deep">
          <Lock size={11} color={muted} strokeWidth={2.6} />
        </View>
      )}
    </View>
  );
}

function RewardPill({ coins, gems }: { coins: number; gems: number }) {
  return (
    <View className="w-full items-center gap-0.5 rounded-input border border-gold-faint bg-track px-1.5 py-1">
      {coins > 0 && (
        <View className="flex-row items-center gap-1">
          <RewardArt kind="coin" size={16} />
          <AppText variant="caption" tone="heading">
            +{formatCount(coins)}
          </AppText>
        </View>
      )}
      {gems > 0 && (
        <View className="flex-row items-center gap-1">
          <RewardArt kind="gems" size={16} />
          <AppText variant="caption" tone="heading">
            +{gems}
          </AppText>
        </View>
      )}
    </View>
  );
}

function StatusControl({ achievement, status, busy, claiming, onClaim }: {
  achievement: Achievement;
  status: AchievementStatus;
  /** Any claim is running: every Claim button waits, so two claims never update the wallet at once. */
  busy: boolean;
  /** This card's own claim is running. */
  claiming: boolean;
  onClaim: () => void;
}) {
  const [onGold, text] = useThemeColors(['--color-text-on-gold', '--color-text']);
  if (status === 'claimed') {
    return (
      <View className="flex-row items-center gap-1">
        <View className="h-5 w-5 items-center justify-center rounded-full bg-success">
          <Check size={13} color={text} strokeWidth={3.5} />
        </View>
        <AppText variant="micro" tone="success">
          Claimed
        </AppText>
      </View>
    );
  }
  if (status === 'ready') {
    return (
      <BouncyPressable
        onPress={onClaim}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel={`Claim ${formatReward(achievement.coins, achievement.gems)} for ${achievement.title}`}
        accessibilityState={{ busy }}
        className={cn('h-8 w-full items-center justify-center rounded-full border border-gold-pale bg-gradient-gold shadow-glow-gold', busy && 'opacity-60')}>
        {claiming ? (
          <ActivityIndicator size="small" color={onGold} />
        ) : (
          <AppText variant="label" tone="onGold">
            Claim
          </AppText>
        )}
      </BouncyPressable>
    );
  }
  return (
    <View className="h-6 w-6 items-center justify-center rounded-full border-2 border-pillar-light">
      {status === 'progress' && <View className="h-2 w-2 rounded-full bg-success" />}
    </View>
  );
}

function AchievementCard({ achievement, index, busy, claiming, onClaim }: {
  achievement: Achievement;
  index: number;
  busy: boolean;
  claiming: boolean;
  onClaim: () => void;
}) {
  const status = statusOf(achievement);
  const { progress, target } = achievement;
  const stateLabel = status === 'claimed' ? 'claimed' : status === 'ready' ? 'completed, ready to claim' : status === 'locked' ? 'locked' : 'in progress';
  return (
    <Animated.View
      entering={FadeIn.delay(Math.min(index, 10) * CARD_STAGGER_MS).duration(duration.base)}
      className={cn(
        'flex-row items-center gap-2.5 rounded-card border bg-gradient-glass py-2.5 pr-2.5 pl-2',
        status === 'ready' ? 'border-gold-light shadow-glow-gold' : 'border-gold-line',
      )}>
      <View
        accessible
        accessibilityLabel={`${achievement.title}. ${achievement.description}. ${progress} of ${target}, ${stateLabel}. Reward: ${formatReward(achievement.coins, achievement.gems)}.`}
        className="flex-1 flex-row items-center gap-2.5">
        <Badge achievement={achievement} locked={status === 'locked'} />
        <View className="flex-1 gap-1">
          <AppText variant="title" tone="heading" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
            {achievement.title}
          </AppText>
          <AppText variant="micro" tone="soft" numberOfLines={2}>
            {achievement.description}
          </AppText>
          <View className="flex-row items-center gap-2 pt-0.5">
            <View className="flex-1">
              <ProgressBar progress={progress / target} />
            </View>
            <AppText variant="micro" tone={status === 'ready' || status === 'claimed' ? 'gold' : 'soft'}>
              {progress}/{target}
            </AppText>
          </View>
        </View>
      </View>
      <View className="w-[68px] items-center gap-1.5">
        <RewardPill coins={achievement.coins} gems={achievement.gems} />
        <StatusControl achievement={achievement} status={status} busy={busy} claiming={claiming} onClaim={onClaim} />
      </View>
    </Animated.View>
  );
}

function AchievementsBody({ initial }: { initial: AchievementsData }) {
  const [data, setData] = useState(initial);
  const [filter, setFilter] = useState<Filter>('all');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const { achievements, record } = data;
  const shown = filter === 'all' ? achievements : achievements.filter((achievement) => achievement.category === filter);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  const claim = async (achievement: Achievement) => {
    setBusyKey(achievement.key);
    try {
      await claimAchievement(achievement.key);
      setData(await loadAchievements());
      setNotice(`${achievement.title}: you got ${formatReward(achievement.coins, achievement.gems)}!`);
    } catch (error) {
      Alert.alert('Could not claim the reward', error instanceof Error ? error.message : 'Please try again.');
      // Another phone may have claimed it already, so show what the server holds now.
      setData(await loadAchievements().catch(() => data));
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <>
      <WalletHeader record={record} />
      <Hero />
      <SummaryPanel achievements={achievements} />
      {notice && (
        <Animated.View entering={enter.fade()}>
          <FormMessage message={notice} tone="info" />
        </Animated.View>
      )}
      <PillTabs options={FILTERS} value={filter} onChange={setFilter} scrollable />
      {/* Keyed by tab so each list fades in on its own. */}
      <View key={filter} className="gap-2.5">
        {shown.map((achievement, index) => (
          <AchievementCard
            key={achievement.key}
            achievement={achievement}
            index={index}
            busy={busyKey !== null}
            claiming={busyKey === achievement.key}
            onClaim={() => void claim(achievement)}
          />
        ))}
      </View>
    </>
  );
}

/** 30 lifetime milestones from completed matches; each pays coins and diamonds once. */
export default function AchievementsScreen() {
  const state = useLoadable(loadAchievements);
  return (
    <Screen scroll contentClassName="gap-3 px-4 pt-2 pb-8">
      {state.status !== 'ready' && <WalletHeader />}
      <LoadGate state={state}>{(data) => <AchievementsBody initial={data} />}</LoadGate>
    </Screen>
  );
}

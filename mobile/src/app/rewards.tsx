import { Check, Flame, Gift, Target, Trophy, type LucideIcon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { LudoArenaLogo } from '@/components/common/ludo-arena-logo';
import { RewardArt, Ribbon, Sparkles, type RewardArtKind } from '@/components/game/ludo-victory-screen';
import { BackButton, LoadGate, Panel } from '@/components/player/player-ui';
import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { FormMessage } from '@/components/ui/form-message';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Screen } from '@/components/ui/screen';
import { useThemeColors } from '@/hooks/use-theme-color';
import {
  claimLoginReward,
  claimMission,
  fetchMyRecord,
  fetchRewards,
  formatCount,
  LOGIN_REWARDS,
  useLoadable,
  type Mission,
  type PlayerRecord,
  type RewardsOverview,
} from '@/services/player-service';
import { duration, enter } from '@/theme/motion';
import { cn } from '@/utils/class-names';

const NOTICE_MS = 2500;
const GIFT_WIDTH = 172;
const GIFT_HEIGHT = 146;
const DAYS = LOGIN_REWARDS.length;
const TILE_STAGGER_MS = 40;

interface RewardsData {
  overview: RewardsOverview;
  record: PlayerRecord;
}

const loadRewards = async (): Promise<RewardsData> => {
  const [overview, record] = await Promise.all([fetchRewards(), fetchMyRecord()]);
  return { overview, record };
};

function rewardText(coins: number, gems: number): string {
  const parts = [coins > 0 && `${formatCount(coins)} coins`, gems > 0 && `${gems} ${gems === 1 ? 'diamond' : 'diamonds'}`];
  return parts.filter(Boolean).join(' + ');
}

function Header({ record }: { record?: PlayerRecord }) {
  return (
    <View className="flex-row items-center gap-2">
      <BackButton />
      <LudoArenaLogo width={92} />
      <View className="flex-1" />
      {record && (
        <>
          <WalletPill kind="coin" value={record.coins} />
          <WalletPill kind="gems" value={record.gems} />
        </>
      )}
    </View>
  );
}

function WalletPill({ kind, value }: { kind: 'coin' | 'gems'; value: number }) {
  return (
    <View
      accessible
      accessibilityLabel={`${formatCount(value)} ${kind === 'coin' ? 'coins' : 'diamonds'}`}
      className="h-7 flex-row items-center gap-1 rounded-full border border-gold-line bg-track pr-2.5 pl-0.5">
      <RewardArt kind={kind} size={22} />
      <AppText variant="caption">{formatCount(value)}</AppText>
    </View>
  );
}

/** A glossy red gift box with a shining gold ribbon and bow. */
function GiftArt() {
  const [red, darkRed, gold, pale, deepGold, white] = useThemeColors([
    '--color-player-red',
    '--color-burgundy-dark',
    '--color-gold',
    '--color-gold-pale',
    '--color-gold-dark',
    '--color-white',
  ]);
  return (
    <Svg width={GIFT_WIDTH} height={GIFT_HEIGHT} viewBox="0 0 150 128">
      <Defs>
        <LinearGradient id="gift-box" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={red} />
          <Stop offset="1" stopColor={darkRed} />
        </LinearGradient>
        <LinearGradient id="gift-ribbon" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={deepGold} />
          <Stop offset="0.45" stopColor={pale} />
          <Stop offset="0.6" stopColor={white} />
          <Stop offset="1" stopColor={deepGold} />
        </LinearGradient>
        <LinearGradient id="gift-bow" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={white} />
          <Stop offset="0.35" stopColor={pale} />
          <Stop offset="1" stopColor={gold} />
        </LinearGradient>
      </Defs>
      <Rect x={22} y={62} width={106} height={62} rx={6} fill="url(#gift-box)" stroke={gold} strokeWidth={1.5} />
      <Rect x={14} y={46} width={122} height={22} rx={5} fill="url(#gift-box)" stroke={gold} strokeWidth={1.5} />
      {/* Gloss on the lid and the box face. */}
      <Rect x={18} y={48} width={50} height={6} rx={3} fill={white} opacity={0.35} />
      <Rect x={26} y={66} width={8} height={52} rx={4} fill={white} opacity={0.16} />
      <Rect x={66} y={46} width={18} height={78} fill="url(#gift-ribbon)" />
      <Rect x={14} y={53} width={122} height={8} fill="url(#gift-ribbon)" />
      <Path d="M75 46 C50 14 26 28 42 44 C51 51 66 49 75 46 Z" fill="url(#gift-bow)" stroke={deepGold} strokeWidth={1.2} />
      <Path d="M75 46 C100 14 124 28 108 44 C99 51 84 49 75 46 Z" fill="url(#gift-bow)" stroke={deepGold} strokeWidth={1.2} />
      <Path d="M70 50 L60 70 L66 68 L70 74 Z" fill="url(#gift-bow)" stroke={deepGold} strokeWidth={1} />
      <Path d="M80 50 L90 70 L84 68 L80 74 Z" fill="url(#gift-bow)" stroke={deepGold} strokeWidth={1} />
      <Ellipse cx={75} cy={45} rx={10} ry={8} fill="url(#gift-bow)" stroke={deepGold} strokeWidth={1.2} />
      <Ellipse cx={72} cy={42} rx={4} ry={2.5} fill={white} opacity={0.7} />
    </Svg>
  );
}

const RAY_COUNT = 16;
/** Twinkle stars around the gift: x and y as fractions of the stage, and the star's size. */
const STARS: readonly [x: number, y: number, size: number][] = [
  [0.18, 0.22, 9],
  [0.82, 0.18, 11],
  [0.28, 0.08, 5],
  [0.7, 0.05, 6],
  [0.12, 0.62, 6],
  [0.9, 0.55, 7],
  [0.62, 0.3, 4],
  [0.36, 0.36, 4],
];

function starPath(x: number, y: number, size: number): string {
  return `M${x} ${y - size} Q${x} ${y} ${x + size} ${y} Q${x} ${y} ${x} ${y + size} Q${x} ${y} ${x - size} ${y} Q${x} ${y} ${x} ${y - size} Z`;
}

/** The shine behind the gift: a warm glow, soft light rays and twinkling stars. */
function HeroShine({ width, height }: { width: number; height: number }) {
  const [gold, pale, white] = useThemeColors(['--color-gold-light', '--color-gold-pale', '--color-white']);
  const cx = width / 2;
  const cy = height * 0.55;
  const reach = Math.max(width, height) * 0.62;
  const rays = Array.from({ length: RAY_COUNT }, (_, i) => {
    const angle = (i / RAY_COUNT) * Math.PI * 2;
    const spread = i % 2 === 0 ? 0.07 : 0.04;
    const point = (a: number) => `${cx + Math.cos(a) * reach} ${cy + Math.sin(a) * reach}`;
    return `M${cx} ${cy} L${point(angle - spread)} L${point(angle + spread)} Z`;
  });
  return (
    <Svg width={width} height={height}>
      <Defs>
        <RadialGradient id="shine-glow" cx={cx} cy={cy} r={reach * 0.7} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={white} stopOpacity={0.9} />
          <Stop offset="0.18" stopColor={pale} stopOpacity={0.75} />
          <Stop offset="0.5" stopColor={gold} stopOpacity={0.25} />
          <Stop offset="1" stopColor={gold} stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="shine-rays" cx={cx} cy={cy} r={reach} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={pale} stopOpacity={0.55} />
          <Stop offset="1" stopColor={gold} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      {rays.map((d, i) => (
        <Path key={i} d={d} fill="url(#shine-rays)" />
      ))}
      <Circle cx={cx} cy={cy} r={reach * 0.7} fill="url(#shine-glow)" />
      {STARS.map(([x, y, size], i) => (
        <Path key={i} d={starPath(x * width, y * height, size)} fill={i % 3 === 0 ? white : pale} />
      ))}
    </Svg>
  );
}

function Hero() {
  const { width } = useWindowDimensions();
  const stageWidth = Math.min(width - 32, 400);
  const stageHeight = GIFT_HEIGHT + 30;
  return (
    <View className="items-center">
      <View className="items-center justify-end" style={{ width: stageWidth, height: stageHeight }}>
        <Animated.View entering={enter.fade()} pointerEvents="none" className="absolute inset-0">
          <HeroShine width={stageWidth} height={stageHeight} />
        </Animated.View>
        <Sparkles width={stageWidth} height={stageHeight} />
        <Animated.View entering={enter.fade()}>
          <GiftArt />
          <View className="absolute -left-7 bottom-3">
            <RewardArt kind="coins" size={50} />
          </View>
          <View className="absolute -right-6 bottom-5">
            <RewardArt kind="gems" size={42} />
          </View>
        </Animated.View>
      </View>
      <Ribbon title="Daily Rewards" width={Math.min(stageWidth - 8, 340)} variant="fancyTitle" delayMs={150} calm />
      <AppText variant="body" tone="soft" align="center" className="-mt-3">
        Login every day to earn exciting rewards!
      </AppText>
    </View>
  );
}

type DayState = 'claimed' | 'today' | 'upcoming';

function DayTile({ day, state, index }: { day: number; state: DayState; index: number }) {
  const [onGold] = useThemeColors(['--color-text-on-gold']);
  const reward = LOGIN_REWARDS[day - 1];
  const grand = day === DAYS;
  const art: RewardArtKind = grand ? 'chest' : reward.gems > 0 ? 'gems' : 'coins';
  return (
    <Animated.View
      entering={FadeIn.delay(index * TILE_STAGGER_MS).duration(duration.base)}
      accessible
      accessibilityLabel={`Day ${day}: ${rewardText(reward.coins, reward.gems)}${state === 'claimed' ? ', claimed' : state === 'today' ? ', ready to claim' : ''}`}
      className={cn(
        'min-h-26 items-center justify-between overflow-hidden rounded-input border px-1 pt-2 pb-2.5',
        grand ? 'flex-[2]' : 'flex-1',
        state === 'claimed'
          ? 'border-success bg-gradient-claimed'
          : grand
            ? 'border-gold-pale bg-gradient-gold shadow-glow-gold'
            : state === 'today'
              ? 'border-gold-light bg-gradient-night shadow-glow-gold'
              : 'border-gold-line bg-gradient-night',
      )}>
      <View pointerEvents="none" className="absolute inset-x-0 top-0 h-1/2 bg-gradient-gloss opacity-10" />
      <AppText variant="bodyStrong" tone={grand && state !== 'claimed' ? 'onGold' : 'default'}>
        Day {day}
      </AppText>
      <RewardArt kind={art} size={grand ? 50 : 44} />
      <AppText variant="h3" tone={grand && state !== 'claimed' ? 'onGold' : 'default'} numberOfLines={1}>
        +{formatCount(reward.coins)}
      </AppText>
      {grand && (
        <AppText variant="label" tone={state !== 'claimed' ? 'onGold' : 'default'} numberOfLines={1}>
          + {reward.gems} {reward.gems === 1 ? 'Diamond' : 'Diamonds'}
        </AppText>
      )}
      {state === 'claimed' && (
        <View className="absolute top-1 right-1 h-4.5 w-4.5 items-center justify-center rounded-full bg-success">
          <Check size={12} color={onGold} strokeWidth={3.5} />
        </View>
      )}
    </Animated.View>
  );
}

function DayGrid({ overview }: { overview: RewardsOverview }) {
  const { day, claimedToday } = overview.login;
  const stateOf = (tileDay: number): DayState =>
    tileDay < day || (tileDay === day && claimedToday) ? 'claimed' : tileDay === day ? 'today' : 'upcoming';
  const tile = (tileDay: number) => <DayTile key={tileDay} day={tileDay} state={stateOf(tileDay)} index={tileDay} />;
  return (
    <View className="gap-2 rounded-card border border-gold-line bg-night-deep p-2">
      <View className="flex-row gap-2">{[1, 2, 3, 4].map(tile)}</View>
      <View className="flex-row gap-2">{[5, 6, 7].map(tile)}</View>
    </View>
  );
}

function ClaimBar({ overview, busy, onClaim }: { overview: RewardsOverview; busy: boolean; onClaim: () => void }) {
  const [text, onGold] = useThemeColors(['--color-text', '--color-text-on-gold']);
  const pill = 'mx-4 h-12 flex-row items-center justify-center gap-2 rounded-full border';
  if (!overview.login.claimedToday) {
    return (
      <BouncyPressable
        onPress={onClaim}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel={`Claim the day ${overview.login.day} reward`}
        accessibilityState={{ busy }}
        className={cn(pill, 'border-gold-pale bg-gradient-gold shadow-glow-gold')}>
        {busy ? <ActivityIndicator color={onGold} /> : <Gift size={20} color={onGold} strokeWidth={2.4} />}
        <AppText variant="h3" tone="onGold">
          Claim Today&apos;s Reward
        </AppText>
      </BouncyPressable>
    );
  }
  return (
    <Animated.View entering={enter.fade()} className={cn(pill, 'border-success bg-gradient-claimed shadow-soft')}>
      <View className="h-6 w-6 items-center justify-center rounded-full bg-success">
        <Check size={16} color={text} strokeWidth={3.5} />
      </View>
      <AppText variant="h3">Today&apos;s Reward Claimed!</AppText>
    </Animated.View>
  );
}

function StreakPanel({ overview }: { overview: RewardsOverview }) {
  const [flame, flameCore, onGold] = useThemeColors(['--color-player-red-light', '--color-gold', '--color-text-on-gold']);
  const { day, claimedToday } = overview.login;
  const streak = claimedToday ? day : day - 1;
  return (
    <Panel index={3} className="gap-3.5 bg-night-deep p-3.5">
      <View className="flex-row items-center gap-3">
        <Flame size={34} color={flame} fill={flameCore} strokeWidth={1.8} />
        <View className="flex-1">
          <AppText variant="title" tone="heading">
            Login Streak
          </AppText>
          <AppText variant="caption" tone="soft">
            {streak > 0 ? `You've logged in for ${streak} consecutive ${streak === 1 ? 'day' : 'days'}!` : 'Claim today to start your streak!'}
          </AppText>
        </View>
        <View className="rounded-full border border-gold-line bg-night-deep px-3 py-1">
          <AppText variant="label" tone="heading">
            {streak} {streak === 1 ? 'Day' : 'Days'}
          </AppText>
        </View>
      </View>

      <View className="flex-row items-start">
        {Array.from({ length: DAYS }, (_, i) => {
          const tileDay = i + 1;
          const done = tileDay <= streak;
          return (
            <View key={tileDay} className="flex-1 items-center gap-1">
              {/* The line joins this node to the previous one; it is gold once that stretch is done. */}
              {i > 0 && <View className={cn('absolute top-3 right-1/2 h-0.5 w-full', done ? 'bg-gold' : 'bg-pillar-light')} />}
              {tileDay === DAYS ? (
                <View className="h-6 items-center justify-center">
                  <RewardArt kind="chest" size={28} />
                </View>
              ) : (
                <View
                  className={cn(
                    'h-6 w-6 items-center justify-center rounded-full border-2',
                    done ? 'border-gold-pale bg-gradient-gold' : 'border-pillar-light bg-navy-deep',
                  )}>
                  {done && <Check size={13} color={onGold} strokeWidth={3.5} />}
                </View>
              )}
              <AppText variant="micro" tone={done ? 'gold' : 'muted'}>
                Day {tileDay}
              </AppText>
            </View>
          );
        })}
      </View>
    </Panel>
  );
}

function MissionRow({ mission, busy, last, onClaim }: { mission: Mission; busy: boolean; last: boolean; onClaim: () => void }) {
  const [success] = useThemeColors(['--color-success']);
  const done = mission.progress >= mission.target;
  return (
    <View className={cn('flex-row items-center gap-3 py-2.5', !last && 'border-b border-gold-faint')}>
      <View className="flex-1 gap-1.5">
        <AppText variant="label" numberOfLines={2}>
          {mission.title}
        </AppText>
        <View className="flex-row items-center gap-2">
          <View className="flex-1">
            <ProgressBar progress={mission.progress / mission.target} accessibilityLabel={`${mission.title}: ${mission.progress} of ${mission.target}`} />
          </View>
          <AppText variant="micro" tone="soft">
            {mission.progress}/{mission.target}
          </AppText>
        </View>
      </View>

      <View className="w-20 items-center gap-1">
        <View className="flex-row items-center gap-1">
          <RewardArt kind={mission.gems > 0 ? 'gems' : 'coin'} size={20} />
          <AppText variant="caption" tone="heading">
            {mission.gems > 0 ? mission.gems : mission.coins}
          </AppText>
        </View>
        {mission.claimed ? (
          <View className="flex-row items-center gap-1">
            <Check size={13} color={success} strokeWidth={3} />
            <AppText variant="micro" tone="success">
              Claimed
            </AppText>
          </View>
        ) : done ? (
          <BouncyPressable
            onPress={onClaim}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={`Claim ${rewardText(mission.coins, mission.gems)} for ${mission.title}`}
            className={cn('rounded-full border border-gold-pale bg-gradient-gold px-3.5 py-1 shadow-glow-gold', busy && 'opacity-60')}>
            <AppText variant="micro" tone="onGold">
              Claim
            </AppText>
          </BouncyPressable>
        ) : (
          <AppText variant="micro" tone="muted">
            In progress
          </AppText>
        )}
      </View>
    </View>
  );
}

function MissionPanel({ index, icon: Icon, title, note, missions, busy, onClaim }: {
  index: number;
  icon: LucideIcon;
  title: string;
  note: string;
  missions: Mission[];
  busy: boolean;
  onClaim: (mission: Mission) => void;
}) {
  const [gold] = useThemeColors(['--color-gold-light']);
  const coins = missions.reduce((sum, mission) => sum + mission.coins, 0);
  const gems = missions.reduce((sum, mission) => sum + mission.gems, 0);
  return (
    <Panel index={index} className="px-3.5 pt-3.5 pb-2">
      <View className="flex-row items-center gap-2">
        <Icon size={20} color={gold} strokeWidth={2.2} />
        <AppText variant="title" tone="heading" className="flex-1" numberOfLines={1}>
          {title}
        </AppText>
        <AppText variant="micro" tone="muted" numberOfLines={1}>
          {note}
        </AppText>
      </View>
      <View className="pt-1">
        {missions.map((mission, i) => (
          <MissionRow key={mission.key} mission={mission} busy={busy} last={i === missions.length - 1} onClaim={() => onClaim(mission)} />
        ))}
      </View>
      <AppText variant="micro" tone="gold" align="center" className="pt-1 pb-1">
        Complete all: {rewardText(coins, gems)}
      </AppText>
    </Panel>
  );
}

function RewardsBody({ initial }: { initial: RewardsData }) {
  const [data, setData] = useState(initial);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const { overview, record } = data;

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  const claim = async (key: string, run: () => Promise<void>, earned: string) => {
    setBusyKey(key);
    try {
      await run();
      setData(await loadRewards());
      setNotice(`You got ${earned}!`);
    } catch (error) {
      Alert.alert('Could not claim the reward', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusyKey(null);
    }
  };

  const loginReward = LOGIN_REWARDS[overview.login.day - 1];
  const claimMissionReward = (mission: Mission) =>
    void claim(mission.key, () => claimMission(mission.key), rewardText(mission.coins, mission.gems));

  return (
    <>
      <Header record={record} />

      <Hero />
      {notice && (
        <Animated.View entering={enter.fade()}>
          <FormMessage message={notice} tone="info" />
        </Animated.View>
      )}
      <DayGrid overview={overview} />
      <ClaimBar
        overview={overview}
        busy={busyKey === 'login'}
        onClaim={() => void claim('login', claimLoginReward, rewardText(loginReward.coins, loginReward.gems))}
      />
      <StreakPanel overview={overview} />
      <MissionPanel
        index={4}
        icon={Target}
        title="Daily Missions"
        note="Resets at midnight"
        missions={overview.daily}
        busy={busyKey !== null}
        onClaim={claimMissionReward}
      />
      <MissionPanel
        index={5}
        icon={Trophy}
        title="Weekly Missions"
        note="Resets on Monday"
        missions={overview.weekly}
        busy={busyKey !== null}
        onClaim={claimMissionReward}
      />
    </>
  );
}

/** Daily login gifts with the streak, then daily and weekly missions; progress comes from finished matches. */
export default function RewardsScreen() {
  const state = useLoadable(loadRewards);
  return (
    <Screen scroll contentClassName="gap-3 px-4 pt-2 pb-8">
      {state.status !== 'ready' && <Header />}
      <LoadGate state={state}>{(data) => <RewardsBody initial={data} />}</LoadGate>
    </Screen>
  );
}

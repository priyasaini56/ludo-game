import { Check, Flame, Gift, Target, Trophy, type LucideIcon } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { RewardArt, Ribbon, type RewardArtKind } from '@/components/game/ludo-victory-screen';
import { LoadGate, Panel, RewardPopup, WalletHeader, type ClaimedReward } from '@/components/player/player-ui';
import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Screen } from '@/components/ui/screen';
import { useThemeColors } from '@/hooks/use-theme-color';
import {
  claimLoginReward,
  claimMission,
  fetchMyRecord,
  fetchRewards,
  formatCount,
  formatReward,
  LOGIN_REWARDS,
  useLoadable,
  type Mission,
  type PlayerRecord,
  type RewardsOverview,
} from '@/services/player-service';
import { duration, enter } from '@/theme/motion';
import { cn } from '@/utils/class-names';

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

const CREST_SIZE = 140;

/** The rewards crest: a gold medallion holding a glossy red gift box with a gold ribbon and bow. */
function RewardsCrest() {
  const [pale, light, gold, dark, deep, night, red, redLight, redDark, white] = useThemeColors([
    '--color-gold-pale',
    '--color-gold-light',
    '--color-gold',
    '--color-gold-dark',
    '--color-gold-deep',
    '--color-navy-deep',
    '--color-player-red',
    '--color-player-red-light',
    '--color-burgundy-dark',
    '--color-white',
  ]);
  return (
    <Svg width={CREST_SIZE} height={CREST_SIZE} viewBox="0 0 140 140">
      <Defs>
        <LinearGradient id="crest-gold" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={pale} />
          <Stop offset="0.5" stopColor={light} />
          <Stop offset="1" stopColor={dark} />
        </LinearGradient>
        <LinearGradient id="crest-box" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={redLight} />
          <Stop offset="0.45" stopColor={red} />
          <Stop offset="1" stopColor={redDark} />
        </LinearGradient>
        <LinearGradient id="crest-ribbon" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={dark} />
          <Stop offset="0.45" stopColor={pale} />
          <Stop offset="0.6" stopColor={white} />
          <Stop offset="1" stopColor={dark} />
        </LinearGradient>
      </Defs>
      {/* Medallion: gold rim, dark face, fine inner ring, and a small gold diamond on top. */}
      <Circle cx={70} cy={74} r={60} fill="url(#crest-gold)" stroke={deep} strokeWidth={1.5} />
      <Circle cx={70} cy={74} r={52} fill={night} stroke={deep} strokeWidth={1} />
      <Circle cx={70} cy={74} r={47} fill="none" stroke={gold} strokeWidth={0.8} opacity={0.6} />
      <Path d="M70 4 L77 12 L70 20 L63 12 Z" fill="url(#crest-gold)" stroke={deep} strokeWidth={0.8} />
      {/* Gift box: body and lid in glossy red, a gold ribbon each way, then the bow. */}
      <Rect x={42} y={70} width={56} height={38} rx={4} fill="url(#crest-box)" stroke={gold} strokeWidth={1.2} />
      <Rect x={37} y={59} width={66} height={14} rx={3.5} fill="url(#crest-box)" stroke={gold} strokeWidth={1.2} />
      <Rect x={40} y={61} width={26} height={3.5} rx={1.75} fill={white} opacity={0.35} />
      <Rect x={46} y={75} width={4} height={28} rx={2} fill={white} opacity={0.18} />
      <Rect x={64} y={59} width={12} height={49} fill="url(#crest-ribbon)" />
      <Rect x={37} y={63} width={66} height={5} fill="url(#crest-ribbon)" />
      <Path d="M70 59 C56 40 40 46 48 56 C53 61 63 60 70 59 Z" fill="url(#crest-gold)" stroke={dark} strokeWidth={1} />
      <Path d="M70 59 C84 40 100 46 92 56 C87 61 77 60 70 59 Z" fill="url(#crest-gold)" stroke={dark} strokeWidth={1} />
      <Ellipse cx={70} cy={58} rx={6.5} ry={5} fill="url(#crest-gold)" stroke={dark} strokeWidth={1} />
      <Ellipse cx={68} cy={56.5} rx={2.4} ry={1.4} fill={white} opacity={0.7} />
    </Svg>
  );
}

function Hero() {
  const { width } = useWindowDimensions();
  return (
    <View className="items-center pt-1">
      <Animated.View entering={enter.fade()}>
        <RewardsCrest />
      </Animated.View>
      {/* The red ribbon with the title, tucked over the bottom of the crest as on Achievements. */}
      <Ribbon title="Daily Rewards" width={Math.min(width - 40, 340)} variant="fancyTitle" delayMs={150} calm />
      <AppText variant="body" tone="soft" align="center" className="-mt-3">
        Log in every day to collect your reward.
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
      accessibilityLabel={`Day ${day}: ${formatReward(reward.coins, reward.gems)}${state === 'claimed' ? ', claimed' : state === 'today' ? ', ready to claim' : ''}`}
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
            accessibilityLabel={`Claim ${formatReward(mission.coins, mission.gems)} for ${mission.title}`}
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
        Complete all: {formatReward(coins, gems)}
      </AppText>
    </Panel>
  );
}

function RewardsBody({ initial }: { initial: RewardsData }) {
  const [data, setData] = useState(initial);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [claimed, setClaimed] = useState<ClaimedReward | null>(null);
  const closePopup = useCallback(() => setClaimed(null), []);
  const { overview, record } = data;


  const claim = async (key: string, run: () => Promise<void>, earned: ClaimedReward) => {
    setBusyKey(key);
    try {
      await run();
      setData(await loadRewards());
      setClaimed(earned);
    } catch (error) {
      Alert.alert('Could not claim the reward', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusyKey(null);
    }
  };

  const loginReward = LOGIN_REWARDS[overview.login.day - 1];
  const claimMissionReward = (mission: Mission) =>
    void claim(mission.key, () => claimMission(mission.key), { title: mission.title, coins: mission.coins, gems: mission.gems });

  return (
    <>
      <WalletHeader record={record} />

      <Hero />
      <DayGrid overview={overview} />
      <ClaimBar
        overview={overview}
        busy={busyKey === 'login'}
        onClaim={() =>
          void claim('login', claimLoginReward, { title: `Day ${overview.login.day} Login Reward`, coins: loginReward.coins, gems: loginReward.gems })
        }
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
      <RewardPopup reward={claimed} onClose={closePopup} />
    </>
  );
}

/** Daily login gifts with the streak, then daily and weekly missions; progress comes from finished matches. */
export default function RewardsScreen() {
  const state = useLoadable(loadRewards);
  return (
    <Screen bannerTop={0.08} scroll contentClassName="gap-3 px-4 pt-2 pb-8">
      {state.status !== 'ready' && <WalletHeader />}
      <LoadGate state={state}>{(data) => <RewardsBody initial={data} />}</LoadGate>
    </Screen>
  );
}

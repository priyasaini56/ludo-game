import { router } from 'expo-router';
import { CalendarDays, Crown, Globe, Medal, Trophy, Users } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Ellipse, G, LinearGradient, Path, Polygon, Rect, Stop } from 'react-native-svg';

import { LudoQuestLogo } from '@/components/common/ludo-quest-logo';
import { LAUREL_TROPHY_ASPECT, LaurelTrophy, Ribbon, Sparkles, TrophyGlow } from '@/components/game/ludo-victory-screen';
import { BackButton, EmptyState, LoadGate, Panel, PillTabs, PlayerAvatar, type PillOption } from '@/components/player/player-ui';
import { AppText } from '@/components/ui/app-text';
import { Screen } from '@/components/ui/screen';
import { useThemeColor, useThemeColors, type ColorToken } from '@/hooks/use-theme-color';
import { getCachedUser } from '@/services/auth-service';
import {
  fetchLeaderboard,
  formatCount,
  useLoadable,
  type Leaderboard,
  type LeaderboardEntry,
  type LeaderboardScope,
  type MyStanding,
} from '@/services/player-service';
import { enter } from '@/theme/motion';
import { cn } from '@/utils/class-names';

const SCOPES: readonly PillOption<LeaderboardScope>[] = [
  { value: 'global', label: 'Global', icon: Globe },
  { value: 'friends', label: 'Friends', icon: Users },
  { value: 'week', label: 'Weekly', icon: CalendarDays },
  { value: 'month', label: 'Monthly', icon: Crown },
];

const TROPHY_WIDTH = 118;
const FIRST_GLOW = 190;
const TOP_FACE = 30;
const BADGE = 28;
const LAUREL_SPAN = 44;
const BANNER_TOP = 0.1;

/** A small gold trophy and the score, as every row and pedestal shows it. */
function ScoreValue({ score, tone = 'heading', size = 13 }: { score: number; tone?: 'heading' | 'onGold'; size?: number }) {
  const gold = useThemeColor(tone === 'onGold' ? '--color-gold-deep' : '--color-gold-light');
  return (
    <View className="flex-row items-center gap-1">
      <Trophy size={size} color={gold} fill={gold} />
      <AppText variant="title" tone={tone}>
        {formatCount(score)}
      </AppText>
    </View>
  );
}

function Hero() {
  const { width } = useWindowDimensions();
  const stageWidth = Math.min(width - 24, 400);
  const stageHeight = TROPHY_WIDTH * LAUREL_TROPHY_ASPECT + 6;
  return (
    <View className="-mt-4 items-center">
      <View className="items-center justify-end" style={{ width: stageWidth, height: stageHeight }}>
        <Animated.View entering={enter.fade()} pointerEvents="none" className="absolute inset-0">
          <TrophyGlow width={stageWidth} height={stageHeight} />
        </Animated.View>
        <Sparkles width={stageWidth} height={stageHeight} />
        <Animated.View entering={enter.fade()}>
          <LaurelTrophy width={TROPHY_WIDTH} />
        </Animated.View>
      </View>
      {/* The ribbon pulls itself up over its art; push it back so the whole trophy shows above it. */}
      <View className="mt-7">
        <Ribbon title="Leaderboard" width={Math.min(stageWidth - 40, 300)} variant="fancyTitle" delayMs={150} calm />
      </View>
    </View>
  );
}

interface PodiumStyle {
  avatar: number;
  /** Full block height, top face included. */
  height: number;
  ring: string;
  badge: string;
  /** Top face light to dark, front face light to dark, then the bright edge between them. */
  colors: readonly [ColorToken, ColorToken, ColorToken, ColorToken, ColorToken];
  tone: 'heading' | 'onGold';
}

const PODIUM: Record<1 | 2 | 3, PodiumStyle> = {
  1: {
    avatar: 64,
    height: 114,
    ring: 'bg-gradient-gold-rim shadow-glow-gold',
    badge: 'bg-gradient-gold border-gold-pale',
    colors: ['--color-gold-light', '--color-gold', '--color-gold', '--color-gold-dark', '--color-gold-pale'],
    tone: 'heading',
  },
  2: {
    avatar: 50,
    height: 96,
    ring: 'bg-gradient-silver',
    badge: 'bg-gradient-silver border-silver-light',
    colors: ['--color-silver', '--color-silver-dark', '--color-silver-dark', '--color-navy', '--color-silver-light'],
    tone: 'heading',
  },
  3: {
    avatar: 50,
    height: 88,
    ring: 'bg-gradient-bronze',
    badge: 'bg-gradient-bronze border-bronze-light',
    colors: ['--color-bronze-light', '--color-bronze', '--color-bronze', '--color-bronze-dark', '--color-bronze-light'],
    tone: 'heading',
  },
};

/** A solid block: a sloped top face receding toward the back, over a tall front face. */
function PedestalBlock({ place, height }: { place: 1 | 2 | 3; height: number }) {
  const [topLight, topDark, faceLight, faceDark, edge] = useThemeColors(PODIUM[place].colors);
  const id = `pedestal-${place}`;
  return (
    <Svg width="100%" height={height} viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" style={{ position: 'absolute' }}>
      <Defs>
        <LinearGradient id={`${id}-top`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={topLight} />
          <Stop offset="1" stopColor={topDark} />
        </LinearGradient>
        <LinearGradient id={`${id}-face`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={faceLight} />
          <Stop offset="1" stopColor={faceDark} />
        </LinearGradient>
      </Defs>
      <Polygon points={`14,0 86,0 100,${TOP_FACE} 0,${TOP_FACE}`} fill={`url(#${id}-top)`} />
      <Rect x={0} y={TOP_FACE} width={100} height={height - TOP_FACE} fill={`url(#${id}-face)`} />
      <Polygon points={`14,0 86,0 86,1.5 14,1.5`} fill={edge} opacity={0.7} />
      <Rect x={0} y={TOP_FACE} width={100} height={2} fill={edge} />
      <Rect x={0} y={TOP_FACE} width={1} height={height - TOP_FACE} fill={edge} opacity={0.35} />
      <Rect x={99} y={TOP_FACE} width={1} height={height - TOP_FACE} fill={faceDark} opacity={0.6} />
    </Svg>
  );
}

/** Gold laurel branches curling up both sides of the champion's avatar. */
function PodiumLaurels({ size }: { size: number }) {
  const [pale, gold, dark] = useThemeColors(['--color-gold-pale', '--color-gold', '--color-gold-dark']);
  const c = size / 2;
  const r = size / 2 - 11;
  const at = (deg: number, radius: number) => {
    const t = (deg * Math.PI) / 180;
    return [c - radius * Math.sin(t), c + radius * Math.cos(t)] as const;
  };
  const [sx, sy] = at(28, r);
  const [ex, ey] = at(138, r);
  const branch = (
    <G>
      <Path d={`M${sx} ${sy} A${r} ${r} 0 0 1 ${ex} ${ey}`} stroke={dark} strokeWidth={2.2} fill="none" />
      {[36, 56, 76, 96, 116, 136].map((deg) => {
        const [ox, oy] = at(deg, r + 6);
        const [ix, iy] = at(deg + 8, r - 5);
        return (
          <G key={deg}>
            <Ellipse cx={ox} cy={oy} rx={10} ry={4.2} fill="url(#podium-leaf)" stroke={dark} strokeWidth={0.8} transform={`rotate(${deg + 140} ${ox} ${oy})`} />
            <Ellipse cx={ix} cy={iy} rx={8} ry={3.6} fill="url(#podium-leaf)" stroke={dark} strokeWidth={0.8} transform={`rotate(${deg + 220} ${ix} ${iy})`} />
          </G>
        );
      })}
    </G>
  );
  return (
    <Svg width={size} height={size} style={{ position: 'absolute' }}>
      <Defs>
        <LinearGradient id="podium-leaf" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={pale} />
          <Stop offset="1" stopColor={gold} />
        </LinearGradient>
      </Defs>
      {branch}
      <G transform={`translate(${size} 0) scale(-1 1)`}>{branch}</G>
    </Svg>
  );
}

function PodiumSpot({ entry, place, isMe }: { entry: LeaderboardEntry | undefined; place: 1 | 2 | 3; isMe: boolean }) {
  const style = PODIUM[place];
  const crown = useThemeColor('--color-gold-light');
  const first = place === 1;
  const ringSize = style.avatar + 8;
  const laurelSize = ringSize + LAUREL_SPAN;
  return (
    <Animated.View
      entering={enter.fadeUp(first ? 0 : place)}
      accessible
      accessibilityLabel={entry ? `Rank ${place}, ${isMe ? 'you' : entry.name}, ${formatCount(entry.score)} points` : `Rank ${place}, open spot`}
      className="items-center justify-end"
      style={{ flex: first ? 1.25 : 1 }}>
      {first && (
        <View pointerEvents="none" className="absolute items-center" style={{ width: FIRST_GLOW, height: FIRST_GLOW, top: -40 }}>
          <TrophyGlow width={FIRST_GLOW} height={FIRST_GLOW} />
          <Sparkles width={FIRST_GLOW} height={FIRST_GLOW} />
        </View>
      )}
      <View className="z-10 items-center" style={{ marginBottom: -(TOP_FACE / 2 + BADGE / 2) }}>
        {first && (
          <View className="z-10 -mb-3.5">
            <Crown size={34} color={crown} fill={crown} strokeWidth={1.5} />
          </View>
        )}
        <View className="items-center justify-center" style={first ? { width: laurelSize, height: laurelSize - 14 } : undefined}>
          {first && <PodiumLaurels size={laurelSize} />}
          <View className={cn('rounded-full p-1', style.ring)}>
            {entry ? (
              <PlayerAvatar id={entry.userId} name={entry.name} size={style.avatar} />
            ) : (
              <View className="items-center justify-center rounded-full bg-navy-deep" style={{ width: style.avatar, height: style.avatar }}>
                <AppText variant="caption" tone="muted">
                  ?
                </AppText>
              </View>
            )}
          </View>
        </View>
        <View className={cn('-mt-4 items-center justify-center rounded-full border-2 shadow-soft', style.badge)} style={{ width: BADGE, height: BADGE }}>
          <AppText variant="title" tone={first ? 'onGold' : 'heading'}>
            {place}
          </AppText>
        </View>
      </View>
      <View className="w-full items-center justify-center gap-1 overflow-hidden rounded-b-lg px-1.5" style={{ height: style.height, paddingTop: TOP_FACE + 4 }}>
        <PedestalBlock place={place} height={style.height} />
        <AppText variant={first ? 'h3' : 'bodyStrong'} tone={style.tone} align="center" numberOfLines={1} raised>
          {entry ? (isMe ? 'You' : entry.name) : 'Open spot'}
        </AppText>
        {entry && <ScoreValue score={entry.score} tone={style.tone} size={first ? 16 : 14} />}
      </View>
    </Animated.View>
  );
}

function RankRow({ entry, rank, isMe, last }: { entry: LeaderboardEntry; rank: number; isMe: boolean; last: boolean }) {
  return (
    <View
      accessible
      accessibilityLabel={`Rank ${rank}, ${isMe ? 'you' : entry.name}, ${formatCount(entry.score)} points`}
      className={cn('flex-row items-center gap-3 px-3 py-2', !last && 'border-b border-gold-faint', isMe && 'bg-info-soft')}>
      <AppText variant="title" tone="heading" className="w-8">
        {rank}
      </AppText>
      <PlayerAvatar id={entry.userId} name={entry.name} size={30} />
      <AppText variant="label" tone={isMe ? 'gold' : 'default'} numberOfLines={1} className="flex-1">
        {isMe ? `${entry.name} (You)` : entry.name}
      </AppText>
      <View className="w-20 items-end">
        <ScoreValue score={entry.score} />
      </View>
    </View>
  );
}

function RankTable({ entries, myId }: { entries: LeaderboardEntry[]; myId: string | undefined }) {
  const gold = useThemeColor('--color-gold-light');
  return (
    <Panel index={4} className="bg-night-deep">
      <View className="flex-row items-center gap-3 border-b border-gold-line bg-glass px-3 py-2">
        <AppText variant="label" tone="soft" className="w-8">
          #
        </AppText>
        <AppText variant="label" tone="soft" className="flex-1">
          Player
        </AppText>
        <View className="w-20 flex-row items-center justify-end gap-1">
          <Trophy size={13} color={gold} fill={gold} />
          <AppText variant="label" tone="soft">
            Score
          </AppText>
        </View>
      </View>
      {entries.map((entry, index) => (
        <RankRow key={entry.userId} entry={entry} rank={index + 4} isMe={entry.userId === myId} last={index === entries.length - 1} />
      ))}
    </Panel>
  );
}

function Board({ board, scope }: { board: Leaderboard; scope: LeaderboardScope }) {
  const myId = getCachedUser()?.id;
  const { entries } = board;
  if (entries.length === 0) {
    const period = scope === 'week' ? 'this week' : scope === 'month' ? 'this month' : null;
    return (
      <EmptyState
        icon={Medal}
        title="No one ranked yet"
        message={period ? `Finish games ${period} to be the first on the board.` : 'Finish a game to get on the board.'}
        action={{ label: 'Play Now', onPress: () => router.push('/play/game-modes') }}
      />
    );
  }
  const [first, second, third] = entries;
  const rest = entries.slice(3);
  return (
    <>
      <View className="flex-row items-end gap-1 pt-6">
        <PodiumSpot entry={second} place={2} isMe={second?.userId === myId} />
        <PodiumSpot entry={first} place={1} isMe={first?.userId === myId} />
        <PodiumSpot entry={third} place={3} isMe={third?.userId === myId} />
      </View>
      {rest.length > 0 && <RankTable entries={rest} myId={myId} />}
    </>
  );
}

/** The player's own place, pinned to the bottom of the screen whatever board is shown. */
function MyRankBar({ me }: { me: MyStanding }) {
  const insets = useSafeAreaInsets();
  return (
    <View className="px-4 pt-2" style={{ paddingBottom: Math.max(insets.bottom, 10) }}>
      <Animated.View
        entering={enter.fadeUp(5)}
        accessible
        accessibilityLabel={me.rank ? `Your rank: ${me.rank}, ${formatCount(me.entry.score)} points` : 'You are not ranked on this board yet'}
        className="w-full max-w-md flex-row items-center gap-3 self-center rounded-input border-2 border-gold-light bg-gradient-winner px-3 py-2 shadow-glow-gold">
        <AppText variant="h3" tone="heading" className="min-w-10">
          {me.rank ? formatCount(me.rank) : '-'}
        </AppText>
        <PlayerAvatar id={me.entry.userId} name={me.entry.name} size={34} />
        <View className="flex-1">
          <AppText variant="bodyStrong" tone="heading" numberOfLines={1}>
            {me.entry.name}
          </AppText>
          {!me.rank && (
            <AppText variant="micro" tone="soft" numberOfLines={1}>
              Play a match to get ranked
            </AppText>
          )}
        </View>
        <ScoreValue score={me.entry.score} />
      </Animated.View>
    </View>
  );
}

/** Ranked by total score, with wins breaking ties; the player's own place stays pinned at the bottom. */
export default function LeaderboardScreen() {
  const [scope, setScope] = useState<LeaderboardScope>('global');
  const load = useCallback(() => fetchLeaderboard(scope), [scope]);
  const board = useLoadable(load);

  return (
    <Screen
      bannerTop={BANNER_TOP}
      scroll
      contentClassName="gap-3 px-3 pt-2 pb-4"
      footer={board.status === 'ready' ? <MyRankBar me={board.data.me} /> : undefined}>
      <Animated.View entering={enter.fade()} className="flex-row items-center justify-between">
        <BackButton />
        <LudoQuestLogo width={124} />
        <View className="w-10" />
      </Animated.View>
      <Hero />
      <PillTabs options={SCOPES} value={scope} onChange={setScope} />
      <LoadGate state={board}>{(data) => <Board board={data} scope={scope} />}</LoadGate>
    </Screen>
  );
}

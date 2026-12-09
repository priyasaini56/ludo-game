import { router } from 'expo-router';
import { Crown, Medal } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { EmptyState, LoadGate, PillTabs, PlayerAvatar, PlayerPage, type PillOption } from '@/components/player/player-ui';
import { AppText } from '@/components/ui/app-text';
import { useThemeColor } from '@/hooks/use-theme-color';
import { getCachedUser } from '@/services/auth-service';
import { fetchLeaderboard, formatCount, useLoadable, type LeaderboardEntry, type LeaderboardScope } from '@/services/player-service';
import { enter } from '@/theme/motion';
import { cn } from '@/utils/class-names';

const SCOPES: readonly PillOption<LeaderboardScope>[] = [
  { value: 'global', label: 'Global' },
  { value: 'friends', label: 'Friends' },
  { value: 'week', label: 'This Week' },
];

function winsLabel(wins: number): string {
  return `${formatCount(wins)} ${wins === 1 ? 'win' : 'wins'}`;
}

interface PodiumStyle {
  /** Height of the pedestal's front face. */
  height: number;
  avatar: number;
  /** The card the player stands in. */
  card: string;
  /** Front face, and the lighter slab on top that gives the block its depth. */
  block: string;
  top: string;
  crown: '--color-gold-light' | '--color-silver-light' | '--color-bronze-light';
  rankTone: 'onGold' | 'heading';
}

/** First place stands tallest in gold, second in silver, third in bronze. */
const PODIUM: Record<1 | 2 | 3, PodiumStyle> = {
  1: {
    height: 70,
    avatar: 76,
    card: 'border-gold-light bg-gradient-glass shadow-glow-gold pt-2 pb-3',
    block: 'border-gold-pale bg-gradient-gold-rim',
    top: 'bg-gold-pale',
    crown: '--color-gold-light',
    rankTone: 'onGold',
  },
  2: {
    height: 46,
    avatar: 56,
    card: 'border-gold-line bg-gradient-glass pt-1.5 pb-2',
    block: 'border-silver-light bg-gradient-silver',
    top: 'bg-silver-light',
    crown: '--color-silver-light',
    rankTone: 'heading',
  },
  3: {
    height: 36,
    avatar: 56,
    card: 'border-gold-line bg-gradient-glass pt-1.5 pb-2',
    block: 'border-bronze-light bg-gradient-bronze',
    top: 'bg-bronze-light',
    crown: '--color-bronze-light',
    rankTone: 'heading',
  },
};

/** One of the top three: crown, avatar, name and wins in a framed card, standing on a numbered pedestal. */
function PodiumSpot({ entry, place, isMe }: { entry: LeaderboardEntry | undefined; place: 1 | 2 | 3; isMe: boolean }) {
  const style = PODIUM[place];
  const crown = useThemeColor(style.crown);
  const first = place === 1;
  return (
    <Animated.View entering={enter.fadeUp(first ? 0 : place)} className={cn('justify-end', first ? 'w-[36%]' : 'flex-1')}>
      <View className={cn('items-center gap-0.5 rounded-t-card border-x border-t px-1', style.card)}>
        <Crown size={first ? 30 : 20} color={crown} fill={crown} />
        {entry ? (
          <>
            <View className={cn('rounded-full', first && 'shadow-glow-gold')}>
              <PlayerAvatar id={entry.userId} name={entry.name} size={style.avatar} />
            </View>
            <AppText variant={first ? 'bodyLarge' : 'title'} tone={isMe ? 'gold' : 'heading'} align="center" numberOfLines={1}>
              {isMe ? 'You' : entry.name}
            </AppText>
            <AppText variant={first ? 'title' : 'caption'} tone={first ? 'gold' : 'soft'} numberOfLines={1}>
              {winsLabel(entry.wins)}
            </AppText>
          </>
        ) : (
          <AppText variant="caption" tone="muted" className="py-4">
            Open spot
          </AppText>
        )}
      </View>
      <View className={cn('h-2', style.top)} />
      <View className={cn('items-center justify-center border-x border-b', style.block, first && 'shadow-glow-gold')} style={{ height: style.height }}>
        <View pointerEvents="none" className="absolute inset-x-0 top-0 h-1/3 bg-gradient-gloss opacity-30" />
        <AppText variant={first ? 'hero' : 'display'} tone={style.rankTone} raised>
          {place}
        </AppText>
      </View>
    </Animated.View>
  );
}

function RankRow({ entry, rank, isMe, index }: { entry: LeaderboardEntry; rank: number; isMe: boolean; index: number }) {
  return (
    <Animated.View
      entering={enter.fadeUp(Math.min(4 + index, 9))}
      accessible
      accessibilityLabel={`Rank ${rank}, ${isMe ? 'you' : entry.name}, ${winsLabel(entry.wins)}, ${entry.coins} coins`}
      className={cn(
        'flex-row items-center gap-3 rounded-input border bg-gradient-glass px-3 py-2',
        isMe ? 'border-gold-light shadow-glow-gold' : 'border-gold-line',
      )}>
      <AppText variant="h3" tone="gold" className="w-7" align="center">
        {rank}
      </AppText>
      <PlayerAvatar id={entry.userId} name={entry.name} size={40} />
      <View className="flex-1">
        <AppText variant="bodyLarge" tone={isMe ? 'gold' : 'default'} numberOfLines={1}>
          {isMe ? `${entry.name} (You)` : entry.name}
        </AppText>
        <AppText variant="micro" tone="muted">
          {formatCount(entry.coins)} coins
        </AppText>
      </View>
      <AppText variant="title" tone="heading">
        {winsLabel(entry.wins)}
      </AppText>
    </Animated.View>
  );
}

function Board({ entries, scope }: { entries: LeaderboardEntry[]; scope: LeaderboardScope }) {
  const myId = getCachedUser()?.id;
  if (entries.length === 0) {
    return (
      <EmptyState
        icon={Medal}
        title="No one ranked yet"
        message={scope === 'week' ? 'Win games this week to be the first on the board.' : 'Finish a game to get on the board.'}
        action={{ label: 'Play Now', onPress: () => router.push('/play/game-modes') }}
      />
    );
  }

  const [first, second, third] = entries;
  const rest = entries.slice(3);
  const myRank = entries.findIndex((entry) => entry.userId === myId) + 1;
  return (
    <>
      <View className="flex-row items-end gap-1 px-1 pt-2">
        <PodiumSpot entry={second} place={2} isMe={second?.userId === myId} />
        <PodiumSpot entry={first} place={1} isMe={first?.userId === myId} />
        <PodiumSpot entry={third} place={3} isMe={third?.userId === myId} />
      </View>

      {rest.length > 0 && (
        <View className="gap-2">
          {rest.map((entry, index) => (
            <RankRow key={entry.userId} entry={entry} rank={index + 4} isMe={entry.userId === myId} index={index} />
          ))}
        </View>
      )}

      <AppText variant="caption" tone="muted" align="center">
        {myRank > 0 ? `You are #${myRank} on this board.` : 'Win more games to climb onto this board.'}
      </AppText>
    </>
  );
}

function ScopedBoard({ scope }: { scope: LeaderboardScope }) {
  const load = useCallback(() => fetchLeaderboard(scope), [scope]);
  const board = useLoadable(load);
  return <LoadGate state={board}>{(entries) => <Board entries={entries} scope={scope} />}</LoadGate>;
}

/** Top players by wins (coins break ties): everyone, just friends, or this week's games. */
export default function LeaderboardScreen() {
  const [scope, setScope] = useState<LeaderboardScope>('global');
  return (
    <PlayerPage title="Leaderboard">
      <PillTabs options={SCOPES} value={scope} onChange={setScope} />
      {/* Keyed by scope so each tab loads (and animates in) on its own. */}
      <ScopedBoard key={scope} scope={scope} />
    </PlayerPage>
  );
}

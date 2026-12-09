import { router } from 'expo-router';
import { ChartNoAxesColumnIncreasing, Coins, Crown, Gem, Medal, Pencil, Percent, Settings, Swords, Target, Trophy } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { LoadGate, MenuRow, Panel, PlayerAvatar, PlayerPage, StatTile } from '@/components/player/player-ui';
import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { useThemeColor } from '@/hooks/use-theme-color';
import { getCachedUser } from '@/services/auth-service';
import { fetchMyRecord, formatCount, useLoadable, winRate, type PlayerRecord } from '@/services/player-service';
import { duration, enter } from '@/theme/motion';

const AVATAR_SIZE = 104;

/** Big avatar in a thick glowing gold ring, with a small pencil badge that opens the account settings. */
function ProfileAvatar({ id, name }: { id: string; name: string }) {
  const onGold = useThemeColor('--color-text-on-gold');
  return (
    <View className="rounded-full bg-gradient-gold-rim p-1 shadow-glow-gold">
      <PlayerAvatar id={id} name={name} size={AVATAR_SIZE} />
      <BouncyPressable
        onPress={() => router.push('/settings')}
        accessibilityRole="button"
        accessibilityLabel="Edit account"
        className="absolute right-0 bottom-1 h-8 w-8 items-center justify-center rounded-full border-2 border-night-deep bg-gradient-gold">
        <Pencil size={14} color={onGold} strokeWidth={2.6} />
      </BouncyPressable>
    </View>
  );
}

/** The "Statistics" row; tapping it opens the player's totals underneath. */
function StatisticsPanel({ record }: { record: PlayerRecord }) {
  const [open, setOpen] = useState(false);
  return (
    <Panel index={4}>
      <MenuRow icon={ChartNoAxesColumnIncreasing} label="Statistics" onPress={() => setOpen((value) => !value)} expanded={open} last={!open} />
      {open && (
        <Animated.View entering={FadeIn.duration(duration.fast)}>
          <MenuRow icon={Coins} label="Coins" value={formatCount(record.coins)} />
          <MenuRow icon={Gem} label="Gems" value={formatCount(record.gems)} />
          <MenuRow icon={Swords} label="Tokens Captured" value={formatCount(record.captures)} />
          <MenuRow icon={Target} label="Best Match Score" value={formatCount(record.bestScore)} last />
        </Animated.View>
      )}
    </Panel>
  );
}

function ProfileBody({ record }: { record: PlayerRecord }) {
  const name = getCachedUser()?.name ?? record.name;
  return (
    <>
      <Animated.View entering={enter.fadeUp(0)} className="items-center gap-2 pt-1">
        <ProfileAvatar id={record.userId} name={name} />
        <AppText variant="pageTitle" tone="heading" align="center" numberOfLines={1} raised>
          {name}
        </AppText>
      </Animated.View>

      <View className="flex-row gap-2.5">
        <StatTile icon={Trophy} value={formatCount(record.matches)} label="Matches" index={1} />
        <StatTile icon={Percent} value={`${Math.round(winRate(record) * 100)}%`} label="Win Rate" index={2} />
        <StatTile icon={Crown} value={formatCount(record.wins)} label="Wins" index={3} />
      </View>

      <View className="gap-2.5">
        <StatisticsPanel record={record} />
        <Panel index={5}>
          <MenuRow icon={Medal} label="Leaderboard" onPress={() => router.push('/leaderboard')} last />
        </Panel>
        <Panel index={6}>
          <MenuRow icon={Settings} label="Settings" onPress={() => router.push('/settings')} last />
        </Panel>
      </View>
    </>
  );
}

/** The player's card: avatar, record tiles, statistics, and links to the leaderboard and settings. */
export default function ProfileScreen() {
  const record = useLoadable(fetchMyRecord);
  return (
    <PlayerPage title="My Profile" tab="profile">
      <LoadGate state={record}>{(data) => <ProfileBody record={data} />}</LoadGate>
    </PlayerPage>
  );
}

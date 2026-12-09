import { router } from 'expo-router';
import { Gamepad2, Search, Users } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { EmptyState, LoadGate, PillTabs, PlayerAvatar, PlayerPage, timeAgo, type PillOption } from '@/components/player/player-ui';
import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { TextField } from '@/components/ui/text-field';
import { useThemeColor } from '@/hooks/use-theme-color';
import { fetchFriends, useLoadable, useOnlinePlayers, type Friend, type PresenceStatus } from '@/services/player-service';
import { enter } from '@/theme/motion';

type FriendsTab = 'all' | 'online';

/** Online friends first, then those in a match, then everyone else (most recently played with first). */
const STATUS_ORDER: Record<PresenceStatus | 'offline', number> = { online: 0, in_game: 1, offline: 2 };

function StatusLine({ status, lastPlayedAt }: { status: PresenceStatus | undefined; lastPlayedAt: Date }) {
  if (status === 'online') {
    return (
      <AppText variant="caption" tone="success">
        Online
      </AppText>
    );
  }
  if (status === 'in_game') {
    return (
      <AppText variant="caption" tone="gold">
        In Game
      </AppText>
    );
  }
  return (
    <AppText variant="caption" tone="muted" numberOfLines={1}>
      Offline · played {timeAgo(lastPlayedAt)}
    </AppText>
  );
}

function FriendRow({ friend, status, index }: { friend: Friend; status: PresenceStatus | undefined; index: number }) {
  const gold = useThemeColor('--color-gold-light');
  return (
    <Animated.View entering={enter.fadeUp(Math.min(index, 6))} className="flex-row items-center gap-3 rounded-card border border-gold-line bg-glass p-2.5">
      <PlayerAvatar id={friend.userId} name={friend.name} size={48} status={status ?? null} />
      <View className="flex-1">
        <AppText variant="title" numberOfLines={1}>
          {friend.name}
        </AppText>
        <StatusLine status={status} lastPlayedAt={friend.lastPlayedAt} />
      </View>
      {/* Inviting means opening a room: the code is then shared with the friend. */}
      <BouncyPressable
        onPress={() => router.push('/play/create-room')}
        accessibilityRole="button"
        accessibilityLabel={`Invite ${friend.name} to a game`}
        accessibilityHint="Creates a room you can share with them"
        className="h-10 w-10 items-center justify-center rounded-input border border-gold-line bg-gold-faint">
        <Gamepad2 size={20} color={gold} strokeWidth={2.2} />
      </BouncyPressable>
    </Animated.View>
  );
}

function FriendList({ friends }: { friends: Friend[] }) {
  const [tab, setTab] = useState<FriendsTab>('all');
  const [query, setQuery] = useState('');
  const online = useOnlinePlayers();

  const onlineCount = friends.filter((friend) => online.has(friend.userId)).length;
  const tabs: readonly PillOption<FriendsTab>[] = [
    { value: 'all', label: `My Friends (${friends.length})` },
    { value: 'online', label: `Online (${onlineCount})` },
  ];
  const search = query.trim().toLowerCase();
  const shown = friends
    .filter((friend) => (tab === 'all' || online.has(friend.userId)) && friend.name.toLowerCase().includes(search))
    .sort((a, b) => STATUS_ORDER[online.get(a.userId) ?? 'offline'] - STATUS_ORDER[online.get(b.userId) ?? 'offline']);

  if (friends.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="No friends yet"
        message="Create a room and share its code. Everyone who joins your room, or whose room you join, shows up here."
        action={{ label: 'Play With Friends', onPress: () => router.push('/play/with-friends') }}
      />
    );
  }

  return (
    <>
      <PillTabs options={tabs} value={tab} onChange={setTab} />
      <TextField label="Search friends" placeholder="Search friends…" icon={Search} compact value={query} onChangeText={setQuery} autoCorrect={false} />
      <View className="gap-2.5">
        {shown.map((friend, index) => (
          <FriendRow key={friend.userId} friend={friend} status={online.get(friend.userId)} index={index} />
        ))}
        {shown.length === 0 && (
          <AppText variant="body" tone="muted" align="center" className="py-8">
            {search ? `No friends match "${query.trim()}".` : 'None of your friends are online right now.'}
          </AppText>
        )}
      </View>
    </>
  );
}

/** People the player has met in online rooms, with who is online right now and a quick way to invite them. */
export default function FriendsScreen() {
  const friends = useLoadable(fetchFriends);
  return (
    <PlayerPage title="Friends" tab="friends">
      <LoadGate state={friends}>{(data) => <FriendList friends={data} />}</LoadGate>
    </PlayerPage>
  );
}

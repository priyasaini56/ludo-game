import { router, useFocusEffect } from 'expo-router';
import { Crown, DoorOpen, LogIn, PlusCircle, Users, X } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { ModeCard, PlaySetupLayout } from '@/components/play/play-setup-ui';
import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { Button } from '@/components/ui/button';
import { useThemeColor, useThemeColors } from '@/hooks/use-theme-color';
import { exitRoom, fetchMyRooms, type MyRoom, type Room } from '@/services/room-service';
import { enter } from '@/theme/motion';
import { cn } from '@/utils/class-names';

function rejoin(room: Room) {
  if (room.status === 'waiting') router.push({ pathname: '/play/room/[roomId]', params: { roomId: room.id } });
  else router.push({ pathname: '/game/[roomId]', params: { roomId: room.id } });
}

/** One room the player still has a seat in: name, code and status, with Rejoin (and Close for the host). */
function MyRoomRow({ entry, index, onClosed }: { entry: MyRoom; index: number; onClosed: () => void }) {
  const [gold, muted, onGold] = useThemeColors(['--color-gold-light', '--color-text-muted', '--color-text-on-gold']);
  const { room, playerCount, isHost } = entry;
  const playing = room.status === 'playing';

  const confirmClose = () =>
    Alert.alert('Close this room?', 'Everyone in it will be sent out, and the code will stop working.', [
      { text: 'Keep Room', style: 'cancel' },
      {
        text: 'Close Room',
        style: 'destructive',
        onPress: () => {
          exitRoom(room).then(onClosed, (caught: unknown) =>
            Alert.alert('Could not close the room', caught instanceof Error ? caught.message : 'Please try again.'),
          );
        },
      },
    ]);

  return (
    <Animated.View entering={enter.fadeUp(Math.min(index, 5))} className="flex-row items-center gap-2.5 rounded-input border border-gold-line bg-input p-2.5">
      <View className="flex-1 gap-0.5">
        <View className="flex-row items-center gap-1.5">
          {isHost && <Crown size={14} color={gold} fill={gold} />}
          <AppText variant="title" tone="heading" numberOfLines={1} className="shrink">
            {room.name}
          </AppText>
        </View>
        <View className="flex-row items-center gap-1.5">
          <View className={cn('rounded-full border px-2', playing ? 'border-success bg-emerald' : 'border-gold-line bg-gold-faint')}>
            <AppText variant="micro">{playing ? 'In Game' : `Waiting · ${playerCount}/${room.maxPlayers}`}</AppText>
          </View>
          <AppText variant="micro" tone="muted">
            Code {room.code}
          </AppText>
        </View>
      </View>
      <Button label="Rejoin" size="md" fullWidth={false} icon={<LogIn size={16} color={onGold} />} onPress={() => rejoin(room)} />
      {isHost && (
        <BouncyPressable
          onPress={confirmClose}
          accessibilityRole="button"
          accessibilityLabel={`Close ${room.name}`}
          className="h-10 w-10 items-center justify-center rounded-input border border-gold-line bg-glass">
          <X size={18} color={muted} strokeWidth={2.6} />
        </BouncyPressable>
      )}
    </Animated.View>
  );
}

/** Rooms the player can go back into; refreshed whenever this screen comes into view. */
function YourRooms() {
  const gold = useThemeColor('--color-gold-light');
  const [rooms, setRooms] = useState<MyRoom[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      fetchMyRooms().then(
        (loaded) => active && setRooms(loaded),
        () => active && setRooms([]), // Rooms not set up or offline: just show nothing to rejoin.
      );
      return () => {
        active = false;
      };
    }, []),
  );

  if (rooms === null) return <ActivityIndicator color={gold} />;
  if (rooms.length === 0) return null;
  return (
    <View className="gap-2">
      <AppText variant="h3" tone="heading" align="center">
        Your Rooms
      </AppText>
      {rooms.map((entry, index) => (
        <MyRoomRow key={entry.room.id} entry={entry} index={index} onClosed={() => setRooms((current) => current?.filter((other) => other.room.id !== entry.room.id) ?? null)} />
      ))}
      <AppText variant="micro" tone="muted" align="center">
        A room stays open until its host closes it.
      </AppText>
    </View>
  );
}

/** With Friends: start a new online room, join one with a code, or rejoin a room you're already in. */
export default function WithFriendsScreen() {
  return (
    <PlaySetupLayout icon={Users} title="With Friends" subtitle="Play online with people you know" footer={<YourRooms />}>
      <ModeCard
        icon={PlusCircle}
        title="Create Room"
        subtitle="Get a code and invite your friends"
        onPress={() => router.push('/play/create-room')}
        highlighted
      />
      <ModeCard
        icon={DoorOpen}
        title="Join Room"
        subtitle="Enter the code a friend shared"
        onPress={() => router.push('/play/join-room')}
      />
    </PlaySetupLayout>
  );
}

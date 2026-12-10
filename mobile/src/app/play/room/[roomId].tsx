import { router, useLocalSearchParams } from 'expo-router';
import { Crown, DoorOpen, Hourglass, LogOut, Play, Share2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Share, View } from 'react-native';

import { PawnIcon, usePlayerShades } from '@/components/game/ludo-board';
import { PlaySetupLayout, SetupSection } from '@/components/play/play-setup-ui';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/ui/form-message';
import { useThemeColor } from '@/hooks/use-theme-color';
import { useRoomPresence } from '@/hooks/use-online-ludo-game';
import { getCachedUser } from '@/services/auth-service';
import { rememberFriends } from '@/services/player-service';
import {
  fetchPlayers,
  fetchRoom,
  exitRoom,
  startRoomGame,
  subscribeToRoom,
  type Room,
  type RoomPlayer,
} from '@/services/room-service';
import { cn } from '@/utils/class-names';

const MIN_PLAYERS = 2;

export default function WaitingRoomScreen() {
  const { roomId } = useLocalSearchParams<{ roomId: string }>();
  const [room, setRoom] = useState<Room | null>(null);
  const [players, setPlayers] = useState<RoomPlayer[]>([]);
  const [closed, setClosed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const shades = usePlayerShades();
  const gold = useThemeColor('--color-gold-light');
  const myId = getCachedUser()?.id;
  const present = useRoomPresence(roomId);
  /** Seated, but not on the room's screens right now. */
  const isAway = (userId: string) => present !== null && userId !== myId && !present.has(userId);

  useEffect(() => {
    let active = true;
    Promise.all([fetchRoom(roomId), fetchPlayers(roomId)]).then(
      ([loadedRoom, loadedPlayers]) => {
        if (!active) return;
        if (!loadedRoom) setClosed(true);
        setRoom(loadedRoom);
        setPlayers(loadedPlayers);
      },
      (caught: unknown) => active && setError(caught instanceof Error ? caught.message : 'Could not load the room.'),
    );
    const stop = subscribeToRoom(roomId, {
      onRoom: (next) => active && setRoom(next),
      onPlayers: (next) => active && setPlayers(next),
      onClosed: () => active && setClosed(true),
    });
    return () => {
      active = false;
      stop();
    };
  }, [roomId]);

  // Whoever shares a room with you shows up in your Friends list.
  useEffect(() => {
    rememberFriends(players).catch((caught: unknown) => {
      if (__DEV__) console.warn('[room] could not save friends', caught);
    });
  }, [players]);

  // Everyone moves to the board as soon as the host deals the game.
  useEffect(() => {
    if (room && room.status !== 'waiting') router.replace({ pathname: '/game/[roomId]', params: { roomId: room.id } });
  }, [room]);

  const isHost = room !== null && room.hostId === myId;
  const canStart = isHost && players.length >= MIN_PLAYERS && !busy;

  const run = async (action: () => Promise<void>) => {
    setError(null);
    setBusy(true);
    try {
      await action();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  // Going back keeps your seat: the room waits in "Your Rooms" until its host closes it.
  const stepAway = () => router.replace('/play/with-friends');
  // Same, but the host goes home (where a Rejoin banner waits); members go to With Friends, where Your Rooms lists it.
  const leaveForNow = () => (isHost ? router.dismissTo('/home') : stepAway());

  // Exiting for good: the host closes the room for everyone, anyone else gives up their seat.
  const exit = () =>
    void run(async () => {
      if (room && !closed) await exitRoom(room);
      router.replace('/play/with-friends');
    });

  const confirmExit = () => {
    if (isHost) {
      Alert.alert('Close this room?', 'Everyone in it will be sent out, and the code will stop working.', [
        { text: 'Keep Room', style: 'cancel' },
        { text: 'Close Room', style: 'destructive', onPress: exit },
      ]);
      return;
    }
    Alert.alert('Exit this room?', 'You will give up your seat. Use Leave for Now to keep it and come back later.', [
      { text: 'Stay', style: 'cancel' },
      { text: 'Exit Room', style: 'destructive', onPress: exit },
    ]);
  };

  const shareInvite = () => {
    if (!room) return;
    void Share.share({ message: `Join my Ludo Arena room "${room.name}" with code ${room.code}` });
  };

  if (closed) {
    return (
      <PlaySetupLayout
        icon={Hourglass}
        title="Room Closed"
        subtitle="The host closed this room."
        onBack={() => router.replace('/play/with-friends')}
        footer={<Button label="Back" onPress={() => router.replace('/play/with-friends')} fullWidth />}>
        <AppText variant="body" tone="soft" align="center">
          Create a new room or join another one.
        </AppText>
      </PlaySetupLayout>
    );
  }

  return (
    <PlaySetupLayout
      icon={Hourglass}
      title="Waiting Room"
      subtitle={room ? room.name : 'Loading room…'}
      onBack={stepAway}
      footer={
        <>
          {isHost ? (
            <Button
              label="Start Game"
              trailingIcon={Play}
              onPress={() =>
                room &&
                void run(async () => {
                  await startRoomGame(room);
                  // Don't wait on Realtime to move the host to the board.
                  const started = await fetchRoom(room.id);
                  if (started) setRoom(started);
                })
              }
              loading={busy}
              disabled={!canStart}
              fullWidth
            />
          ) : (
            <AppText variant="caption" tone="soft" align="center">
              Waiting for the host to start the game…
            </AppText>
          )}
          <View className="flex-row gap-2">
            <View className="flex-1">
              <Button label="Leave for Now" variant="outline" icon={<DoorOpen size={18} color={gold} />} onPress={leaveForNow} disabled={busy} fullWidth />
            </View>
            <View className="flex-1">
              <Button
                label={isHost ? 'Close Room' : 'Exit Room'}
                variant="outline"
                icon={<LogOut size={18} color={gold} />}
                onPress={confirmExit}
                disabled={busy || !room}
                fullWidth
              />
            </View>
          </View>
          <AppText variant="micro" tone="muted" align="center">
            {isHost
              ? 'Leave for Now keeps your room open. Rejoin any time from Home or With Friends.'
              : 'Leave for Now keeps your seat. Rejoin any time from With Friends → Your Rooms.'}
          </AppText>
        </>
      }>
      {!room ? (
        error ? null : <ActivityIndicator color={gold} />
      ) : (
        <>
          <SetupSection label="Room Code">
            <View className="items-center gap-3 rounded-input border border-gold-line bg-input py-3">
              <AppText variant="display" tone="gold" align="center" selectable accessibilityLabel={`Room code ${room.code.split('').join(' ')}`}>
                {room.code}
              </AppText>
              <Button label="Share Invite" size="md" variant="outline" icon={<Share2 size={16} color={gold} />} onPress={shareInvite} />
            </View>
          </SetupSection>

          <SetupSection label={`Players ${players.length}/${room.maxPlayers}`}>
            <View className="gap-2">
              {players.map((player) => (
                <View
                  key={player.userId}
                  className={cn('flex-row items-center gap-3 rounded-input border border-gold-faint bg-input px-3 py-2', isAway(player.userId) && 'opacity-60')}>
                  <PawnIcon color={player.color} shades={shades} width={22} />
                  <AppText variant="bodyStrong" className="flex-1" numberOfLines={1}>
                    {player.name}
                    {player.userId === myId ? ' (You)' : ''}
                  </AppText>
                  {isAway(player.userId) && (
                    <View className="rounded-full border border-text-muted bg-pillar px-2">
                      <AppText variant="micro" tone="muted">
                        Away
                      </AppText>
                    </View>
                  )}
                  {player.userId === room.hostId && <Crown size={18} color={gold} />}
                </View>
              ))}
              {Array.from({ length: Math.max(0, room.maxPlayers - players.length) }, (_, slot) => (
                <View key={`open-${slot}`} className="items-center rounded-input border border-dashed border-gold-faint px-3 py-2.5">
                  <AppText variant="caption" tone="muted">
                    Waiting for player…
                  </AppText>
                </View>
              ))}
            </View>
          </SetupSection>
        </>
      )}
      {error && <FormMessage message={error} />}
    </PlaySetupLayout>
  );
}

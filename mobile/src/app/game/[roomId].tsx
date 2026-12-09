import { router, useLocalSearchParams } from 'expo-router';
import { CircleAlert, Hourglass } from 'lucide-react-native';
import { ActivityIndicator, Alert } from 'react-native';

import { LudoGameView } from '@/components/game/ludo-game-view';
import { PlaySetupLayout } from '@/components/play/play-setup-ui';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { useOnlineLudoGame } from '@/hooks/use-online-ludo-game';
import { useThemeColor } from '@/hooks/use-theme-color';
import { getCachedUser } from '@/services/auth-service';
import { saveLeftMatch, type MatchInfo } from '@/services/player-service';
import { exitRoom } from '@/services/room-service';

const leaveToHome = () => router.replace('/home');

/** An online game with friends; every phone follows the same room in Supabase. */
export default function OnlineGameScreen() {
  const { roomId } = useLocalSearchParams<{ roomId: string }>();
  const state = useOnlineLudoGame(roomId);
  const gold = useThemeColor('--color-gold-light');

  if (state.status === 'ready' && state.room.game) {
    const myId = getCachedUser()?.id;
    const myColor = state.room.game.players.find((player) => player.userId === myId)?.color;
    const room = state.room;
    const match: MatchInfo = { mode: 'with_friends', detail: `Room ${room.code}` };
    // Only the host can end the room; everyone else just steps away and can rejoin.
    const closeRoom = () =>
      Alert.alert('Close this room?', 'The game ends for everyone and the room disappears.', [
        { text: 'Keep Room', style: 'cancel' },
        {
          text: 'Close Room',
          style: 'destructive',
          onPress: () => {
            // Closing mid-game ends it unfinished: it goes into the host's history as "left".
            saveLeftMatch(room.game, myColor, match);
            exitRoom(room).then(leaveToHome, (caught: unknown) =>
              Alert.alert('Could not close the room', caught instanceof Error ? caught.message : 'Please try again.'),
            );
          },
        },
      ]);
    return (
      <LudoGameView
        controller={state.controller}
        modeLabel={`Online · ${state.room.name}`}
        myColor={myColor}
        onExit={leaveToHome}
        roomId={state.room.id}
        match={match}
        onCloseRoom={room.hostId === myId ? closeRoom : undefined}
      />
    );
  }

  const problem =
    state.status === 'error' ? state.message : state.status === 'closed' ? 'The host closed this room.' : null;

  return (
    <PlaySetupLayout
      icon={problem ? CircleAlert : Hourglass}
      title={problem ? 'Game Unavailable' : 'Joining Game'}
      subtitle={problem ?? 'Getting the board ready…'}
      onBack={leaveToHome}
      footer={problem ? <Button label="Back to Home" onPress={leaveToHome} fullWidth /> : undefined}>
      {problem ? (
        <AppText variant="body" tone="soft" align="center">
          Create a new room or join another one.
        </AppText>
      ) : (
        <ActivityIndicator color={gold} />
      )}
    </PlaySetupLayout>
  );
}

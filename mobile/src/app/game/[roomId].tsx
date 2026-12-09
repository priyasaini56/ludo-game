import { router, useLocalSearchParams } from 'expo-router';
import { CircleAlert, Hourglass } from 'lucide-react-native';
import { ActivityIndicator } from 'react-native';

import { LudoGameView } from '@/components/game/ludo-game-view';
import { PlaySetupLayout } from '@/components/play/play-setup-ui';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { useOnlineLudoGame } from '@/hooks/use-online-ludo-game';
import { useThemeColor } from '@/hooks/use-theme-color';
import { getCachedUser } from '@/services/auth-service';

const leaveToHome = () => router.replace('/home');

/** An online game with friends; every phone follows the same room in Supabase. */
export default function OnlineGameScreen() {
  const { roomId } = useLocalSearchParams<{ roomId: string }>();
  const state = useOnlineLudoGame(roomId);
  const gold = useThemeColor('--color-gold-light');

  if (state.status === 'ready' && state.room.game) {
    const myId = getCachedUser()?.id;
    const myColor = state.room.game.players.find((player) => player.userId === myId)?.color;
    return (
      <LudoGameView
        controller={state.controller}
        modeLabel={`Online · ${state.room.name}`}
        myColor={myColor}
        onExit={leaveToHome}
        roomId={state.room.id}
        match={{ mode: 'with_friends', detail: `Room ${state.room.code}` }}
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

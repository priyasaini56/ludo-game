import { router, useLocalSearchParams } from 'expo-router';
import { Check, CircleAlert, DoorClosed, Hourglass, Undo2 } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { LudoGameView } from '@/components/game/ludo-game-view';
import { PlaySetupLayout } from '@/components/play/play-setup-ui';
import { RoomDialog } from '@/components/play/room-ui';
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
  // The host's Close Room confirmation, or why closing failed, in the app's own pop-up.
  const [closeDialog, setCloseDialog] = useState<{ kind: 'confirm' } | { kind: 'failed'; message: string } | null>(null);

  if (state.status === 'ready' && state.room.game) {
    const myId = getCachedUser()?.id;
    const myColor = state.room.game.players.find((player) => player.userId === myId)?.color;
    const room = state.room;
    const teamUp = room.mode === 'team';
    const kind = teamUp ? 'Team Up' : room.mode === 'multi' ? 'Multi-Color' : null;
    const match: MatchInfo = { mode: 'with_friends', detail: kind ? `${kind} · Room ${room.code}` : `Room ${room.code}` };
    // Only the host can end the room; everyone else just steps away and can rejoin.
    const closeRoom = () => setCloseDialog({ kind: 'confirm' });
    const confirmClose = () => {
      // Closing mid-game ends it unfinished: it goes into the host's history as "left".
      saveLeftMatch(room.game, myColor, match);
      exitRoom(room).then(leaveToHome, (caught: unknown) =>
        setCloseDialog({ kind: 'failed', message: caught instanceof Error ? caught.message : 'Please try again.' }),
      );
    };
    return (
      <>
      <LudoGameView
        controller={state.controller}
        modeLabel={`${kind ?? 'Online'} · ${room.name}`}
        myColor={myColor}
        onExit={leaveToHome}
        roomId={state.room.id}
        match={match}
        onCloseRoom={room.hostId === myId ? closeRoom : undefined}
      />
      {closeDialog?.kind === 'failed' ? (
        <RoomDialog
          visible
          title="Could not close the room"
          message={closeDialog.message}
          actions={[{ label: 'OK', kind: 'gold', icon: Check, onPress: () => undefined }]}
          onClose={() => setCloseDialog(null)}
        />
      ) : (
        <RoomDialog
          visible={closeDialog !== null}
          title="Close this room?"
          message="The game ends for everyone and the room disappears."
          actions={[
            { label: 'Close Room', kind: 'danger', icon: DoorClosed, onPress: confirmClose },
            { label: 'Keep Room', kind: 'plain', icon: Undo2, onPress: () => undefined },
          ]}
          onClose={() => setCloseDialog(null)}
        />
      )}
      </>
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

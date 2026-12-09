import { router } from 'expo-router';
import { DoorOpen, KeyRound } from 'lucide-react-native';
import { useState } from 'react';

import { FormMessage } from '@/components/ui/form-message';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { PlaySetupLayout, SetupSection } from '@/components/play/play-setup-ui';
import { joinRoom, normalizeRoomCode } from '@/services/room-service';

const ROOM_CODE_LENGTH = 6;

/** Join Room: type the code a friend shared to take a seat at their table. */
export default function JoinRoomScreen() {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const normalized = normalizeRoomCode(code);
    if (normalized.length !== ROOM_CODE_LENGTH) {
      setError(`Room codes have ${ROOM_CODE_LENGTH} characters.`);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const room = await joinRoom(normalized);
      router.replace({ pathname: '/play/room/[roomId]', params: { roomId: room.id } });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not join the room. Please try again.');
      setBusy(false);
    }
  };

  return (
    <PlaySetupLayout
      icon={DoorOpen}
      title="Join Room"
      subtitle="Enter the code your friend shared"
      footer={<Button label="Join Room" onPress={() => void submit()} loading={busy} disabled={busy} fullWidth />}>
      <SetupSection label="Room Code">
        <TextField
          label="Room code"
          placeholder="e.g. 7KQ2XD"
          icon={KeyRound}
          value={code}
          onChangeText={(text) => setCode(normalizeRoomCode(text))}
          maxLength={ROOM_CODE_LENGTH}
          autoCapitalize="characters"
          autoCorrect={false}
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
        />
      </SetupSection>
      {error && <FormMessage message={error} />}
    </PlaySetupLayout>
  );
}

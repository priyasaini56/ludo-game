import { router } from 'expo-router';
import { Home, PlusCircle } from 'lucide-react-native';
import { useState } from 'react';

import { FormMessage } from '@/components/ui/form-message';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { PlaySetupLayout, SegmentedChoice, SetupSection } from '@/components/play/play-setup-ui';
import { getCachedUser } from '@/services/auth-service';
import { createRoom } from '@/services/room-service';

const PLAYER_COUNTS = [
  { value: 2, label: '2 Players' },
  { value: 3, label: '3 Players' },
  { value: 4, label: '4 Players' },
] as const;

const MAX_ROOM_NAME_LENGTH = 30;

type PlayerCount = (typeof PLAYER_COUNTS)[number]['value'];

/** Create Room: name it, pick the table size, then wait for friends in the room. */
export default function CreateRoomScreen() {
  const firstName = getCachedUser()?.name.split(' ')[0];
  const [name, setName] = useState(firstName ? `${firstName}'s Room` : '');
  const [maxPlayers, setMaxPlayers] = useState<PlayerCount>(4);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Give your room a name.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const room = await createRoom(trimmed, maxPlayers);
      router.replace({ pathname: '/play/room/[roomId]', params: { roomId: room.id } });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not create the room. Please try again.');
      setBusy(false);
    }
  };

  return (
    <PlaySetupLayout
      icon={PlusCircle}
      title="Create Room"
      subtitle="Set up a table for your friends"
      footer={<Button label="Create Room" onPress={() => void submit()} loading={busy} disabled={busy} fullWidth />}>
      <SetupSection label="Room Name">
        <TextField
          label="Room name"
          placeholder="Enter room name"
          icon={Home}
          value={name}
          onChangeText={setName}
          maxLength={MAX_ROOM_NAME_LENGTH}
          autoCapitalize="words"
          returnKeyType="done"
          onSubmitEditing={() => void submit()}
        />
      </SetupSection>
      <SetupSection label="Number of Players">
        <SegmentedChoice options={PLAYER_COUNTS} value={maxPlayers} onChange={setMaxPlayers} />
      </SetupSection>
      {error && <FormMessage message={error} />}
    </PlaySetupLayout>
  );
}

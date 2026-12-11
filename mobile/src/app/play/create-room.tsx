import { router } from 'expo-router';
import { Home, Pencil, PlusCircle, Users } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { Dice } from '@/components/game/dice';
import {
  FieldLabel,
  PlayerCountChoice,
  RoomGateArt,
  StageHeader,
  StagePanel,
  StageSetupLayout,
} from '@/components/play/play-setup-ui';
import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/ui/form-message';
import { TextField } from '@/components/ui/text-field';
import { useThemeColor } from '@/hooks/use-theme-color';
import { getCachedUser } from '@/services/auth-service';
import { createRoom } from '@/services/room-service';

const PLAYER_COUNTS = [2, 3, 4] as const;
const MAX_ROOM_NAME_LENGTH = 30;

type PlayerCount = (typeof PLAYER_COUNTS)[number];

function GateWithDice() {
  return (
    <View>
      <RoomGateArt size={104} />
      <View className="absolute -right-4 bottom-2 flex-row items-end">
        <View className="-rotate-12">
          <Dice value={5} size={24} />
        </View>
        <View className="-ml-1 rotate-12">
          <Dice value={3} size={20} />
        </View>
      </View>
    </View>
  );
}

export default function CreateRoomScreen() {
  const ink = useThemeColor('--color-text-on-gold');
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
    <StageSetupLayout
      header={<StageHeader art={<GateWithDice />} title="Create Room" subtitle="Set up your game room and invite your friends!" />}>
      <StagePanel index={1}>
        <View className="gap-2">
          <FieldLabel icon={Pencil} label="Room Name" />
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
        </View>
        <View className="gap-2">
          <FieldLabel icon={Users} label="Number of Players" />
          <PlayerCountChoice counts={PLAYER_COUNTS} value={maxPlayers} onChange={setMaxPlayers} />
        </View>
        {error && <FormMessage message={error} />}
        <View className="px-6 pt-1">
          <Button
            label="Create Room"
            icon={<PlusCircle size={22} color={ink} strokeWidth={2.5} />}
            onPress={() => void submit()}
            loading={busy}
            disabled={busy}
          />
        </View>
      </StagePanel>
    </StageSetupLayout>
  );
}

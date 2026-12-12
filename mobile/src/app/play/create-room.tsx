import { router, useLocalSearchParams } from 'expo-router';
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
import { ColorPicker, HeaderBadge, togglePick } from '@/components/play/room-ui';
import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/ui/form-message';
import { TextField } from '@/components/ui/text-field';
import { useThemeColor } from '@/hooks/use-theme-color';
import { getCachedUser } from '@/services/auth-service';
import { createRoom, MULTI_ROOM_SIZE, type RoomSetup } from '@/services/room-service';
import type { PlayerColor } from '@/types/game';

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

/** `?mode=multi` creates a Multi-Color room: the host picks two colours and the guest gets the other two. */
export default function CreateRoomScreen() {
  const multi = useLocalSearchParams<{ mode?: string }>().mode === 'multi';
  const colorCount = multi ? 2 : 1;
  const ink = useThemeColor('--color-text-on-gold');
  const firstName = getCachedUser()?.name.split(' ')[0];
  const [name, setName] = useState(firstName ? `${firstName}'s Room` : '');
  const [maxPlayers, setMaxPlayers] = useState<PlayerCount>(4);
  const [colors, setColors] = useState<PlayerColor[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const pick = (color: PlayerColor) => {
    setColors((picked) => togglePick(picked, color, colorCount));
    setError(null);
  };

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Give your room a name.');
      return;
    }
    if (colors.length !== colorCount) {
      setError(multi ? 'Choose exactly two token colors.' : 'Choose your token color.');
      return;
    }
    const setup: RoomSetup = multi
      ? { mode: 'multi', colors: [colors[0], colors[1]] }
      : { mode: 'classic', color: colors[0] };
    setError(null);
    setBusy(true);
    try {
      const room = await createRoom(trimmed, multi ? MULTI_ROOM_SIZE : maxPlayers, setup);
      router.replace({ pathname: '/play/room/[roomId]', params: { roomId: room.id } });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not create the room. Please try again.');
      setBusy(false);
    }
  };

  return (
    <StageSetupLayout
      header={
        <StageHeader
          art={<GateWithDice />}
          title="Create Room"
          below={multi ? <HeaderBadge label="Multi-Color · 1 vs 1" /> : undefined}
          subtitle={multi ? 'Pick your two colors. Your friend plays the other two.' : 'Set up your game room and invite your friends!'}
        />
      }>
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
          />
        </View>
        {!multi && (
          <View className="gap-2">
            <FieldLabel icon={Users} label="Number of Players" />
            <PlayerCountChoice counts={PLAYER_COUNTS} value={maxPlayers} onChange={setMaxPlayers} />
          </View>
        )}
        <ColorPicker
          selected={colors}
          onToggle={pick}
          max={colorCount}
          title={multi ? 'Choose your token colors' : 'Choose your token color'}
          hint={multi ? 'Select exactly two colors to play' : 'Select the color you will play'}
        />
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

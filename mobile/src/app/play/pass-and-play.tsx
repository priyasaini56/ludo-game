import { router } from 'expo-router';
import { Palette, Play, Users } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { PawnHuddle } from '@/components/game/board-stage';
import { Button } from '@/components/ui/button';
import {
  FieldLabel,
  PlayerCountChoice,
  StageHeader,
  StagePanel,
  StageSetupLayout,
  TokenTiles,
} from '@/components/play/play-setup-ui';
import { defaultColors } from '@/game/ludo-rules';
import { encodeLocalMatch } from '@/hooks/use-local-ludo-game';
import { useThemeColors } from '@/hooks/use-theme-color';
import { PLAYER_COLORS, type PlayerColor } from '@/types/game';

const PLAYER_COUNTS = [2, 3, 4] as const;

type PlayerCount = (typeof PLAYER_COUNTS)[number];

const capitalize = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

export default function PassAndPlayScreen() {
  const [ink, gold] = useThemeColors(['--color-text-on-gold', '--color-gold-light']);
  const [count, setCount] = useState<PlayerCount>(4);
  const [colors, setColors] = useState<PlayerColor[]>(() => defaultColors(4));

  const changeCount = (next: PlayerCount) => {
    setCount(next);
    setColors(defaultColors(next));
  };

  // Tapping a chosen colour frees it; tapping a new one when all seats are taken swaps out the last pick.
  const toggleColor = (color: PlayerColor) =>
    setColors((current) => {
      if (current.includes(color)) return current.filter((picked) => picked !== color);
      return current.length < count ? [...current, color] : [...current.slice(0, -1), color];
    });

  const missing = count - colors.length;
  const ready = missing === 0;
  const start = () =>
    router.push({
      pathname: '/game/local',
      params: {
        match: encodeLocalMatch({
          difficulty: 'medium',
          players: colors.map((color) => ({ color, name: capitalize(color), kind: 'human' })),
        }),
      },
    });

  return (
    <StageSetupLayout
      header={<StageHeader art={<PawnHuddle />} title="Pass & Play" subtitle="Play with your friends on the same device!" />}>
      <StagePanel index={1}>
        <FieldLabel icon={Users} label="Number of Players" />
        <PlayerCountChoice counts={PLAYER_COUNTS} value={count} onChange={changeCount} />
      </StagePanel>

      <StagePanel index={2}>
        <FieldLabel
          icon={Palette}
          label="Choose Token Colors"
          hint={ready ? 'Select colors for each player' : `Pick ${missing} more color${missing === 1 ? '' : 's'}.`}
        />
        <TokenTiles colors={PLAYER_COLORS} selected={colors} onToggle={toggleColor} />
        <View className="px-6 pt-1">
          <Button
            label="Start Game"
            icon={
              <View className="h-6 w-6 items-center justify-center rounded-full" style={{ backgroundColor: ink }}>
                <Play size={12} color={gold} fill={gold} strokeWidth={2.5} />
              </View>
            }
            disabled={!ready}
            onPress={start}
          />
        </View>
      </StagePanel>
    </StageSetupLayout>
  );
}

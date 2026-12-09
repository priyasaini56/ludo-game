import { router } from 'expo-router';
import { Play, Smartphone } from 'lucide-react-native';
import { useState } from 'react';

import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { ColorChoice, PlaySetupLayout, SegmentedChoice, SetupSection } from '@/components/play/play-setup-ui';
import { defaultColors } from '@/game/ludo-rules';
import { encodeLocalMatch } from '@/hooks/use-local-ludo-game';
import { PLAYER_COLORS, type PlayerColor } from '@/types/game';

const PLAYER_COUNTS = [
  { value: 2, label: '2 Players' },
  { value: 3, label: '3 Players' },
  { value: 4, label: '4 Players' },
] as const;

type PlayerCount = (typeof PLAYER_COUNTS)[number]['value'];

const capitalize = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** Pass & Play setup: how many people share this phone and which colours they play. */
export default function PassAndPlayScreen() {
  const [count, setCount] = useState<PlayerCount>(2);
  const [colors, setColors] = useState<PlayerColor[]>(() => defaultColors(2));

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

  const ready = colors.length === count;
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
    <PlaySetupLayout
      icon={Smartphone}
      title="Pass & Play"
      subtitle="Take turns on the same phone"
      footer={<Button label="Start Game" trailingIcon={Play} disabled={!ready} onPress={start} fullWidth />}>
      <SetupSection label="Number of Players">
        <SegmentedChoice options={PLAYER_COUNTS} value={count} onChange={changeCount} />
      </SetupSection>
      <SetupSection label="Choose Token Colors">
        <ColorChoice colors={PLAYER_COLORS} selected={colors} onToggle={toggleColor} />
        <AppText variant="caption" tone={ready ? 'muted' : 'gold'}>
          {ready ? `${colors.map(capitalize).join(', ')} will play.` : `Pick ${count - colors.length} more color${count - colors.length === 1 ? '' : 's'}.`}
        </AppText>
      </SetupSection>
    </PlaySetupLayout>
  );
}

import { router } from 'expo-router';
import { Bot, Palette, Play, Trophy } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import {
  DifficultyChoice,
  FieldLabel,
  PlayerCountChoice,
  RobotMascotArt,
  StageHeader,
  StagePanel,
  StageSetupLayout,
  TokenTiles,
  type DifficultyOption,
} from '@/components/play/play-setup-ui';
import { Button } from '@/components/ui/button';
import type { BotDifficulty, PlayerSetup } from '@/game/ludo-rules';
import { encodeLocalMatch } from '@/hooks/use-local-ludo-game';
import { useThemeColors } from '@/hooks/use-theme-color';
import { getCachedUser } from '@/services/auth-service';
import { PLAYER_COLORS, type PlayerColor } from '@/types/game';

const AI_COUNTS = [1, 2, 3] as const;

const DIFFICULTIES: readonly DifficultyOption<BotDifficulty>[] = [
  { value: 'easy', label: 'Easy', stars: 1, tone: 'green' },
  { value: 'medium', label: 'Medium', stars: 2, tone: 'gold' },
  { value: 'hard', label: 'Hard', stars: 3, tone: 'red' },
];

/** Only your own colour is picked here, so the tiles can follow the mockup's order. */
const TILE_ORDER: readonly PlayerColor[] = ['red', 'blue', 'yellow', 'green'];

type AiCount = (typeof AI_COUNTS)[number];

/** Seat order for the computer: across the board first, so a 1-on-1 game is played face to face. */
function botColors(mine: PlayerColor, count: number): PlayerColor[] {
  const index = PLAYER_COLORS.indexOf(mine);
  const around = [2, 1, 3].map((step) => PLAYER_COLORS[(index + step) % PLAYER_COLORS.length]);
  return around.slice(0, count);
}

export default function WithAiScreen() {
  const [ink, gold] = useThemeColors(['--color-text-on-gold', '--color-gold-light']);
  const [aiCount, setAiCount] = useState<AiCount>(2);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');
  const [myColor, setMyColor] = useState<PlayerColor>('red');

  const start = () => {
    const players: PlayerSetup[] = [
      { color: myColor, name: getCachedUser()?.name ?? 'You', kind: 'human' },
      ...botColors(myColor, aiCount).map((color, seat) => ({ color, name: `AI ${seat + 1}`, kind: 'bot' as const })),
    ];
    router.push({ pathname: '/game/local', params: { match: encodeLocalMatch({ players, difficulty }) } });
  };

  return (
    <StageSetupLayout
      header={
        <StageHeader art={<RobotMascotArt />} title="Play with AI" subtitle="Challenge smart AI opponents and improve your skills!" />
      }>
      <StagePanel index={1}>
        <View className="gap-2">
          <FieldLabel icon={Bot} label="Number of AI Opponents" />
          <PlayerCountChoice counts={AI_COUNTS} value={aiCount} onChange={setAiCount} icon={Bot} unit="AI opponents" />
        </View>
        <View className="gap-2">
          <FieldLabel icon={Trophy} label="Difficulty Level" />
          <DifficultyChoice options={DIFFICULTIES} value={difficulty} onChange={setDifficulty} />
        </View>
        <View className="gap-2">
          <FieldLabel icon={Palette} label="Choose Your Token Color" />
          <TokenTiles colors={TILE_ORDER} selected={[myColor]} onToggle={setMyColor} showSeats={false} compact />
        </View>
        <View className="px-6 pt-1">
          <Button
            label="Start Game"
            icon={
              <View className="h-6 w-6 items-center justify-center rounded-full" style={{ backgroundColor: ink }}>
                <Play size={12} color={gold} fill={gold} strokeWidth={2.5} />
              </View>
            }
            onPress={start}
          />
        </View>
      </StagePanel>
    </StageSetupLayout>
  );
}

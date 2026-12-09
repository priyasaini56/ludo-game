import { router } from 'expo-router';
import { Bot, Play } from 'lucide-react-native';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { ColorChoice, PlaySetupLayout, SegmentedChoice, SetupSection } from '@/components/play/play-setup-ui';
import type { BotDifficulty, PlayerSetup } from '@/game/ludo-rules';
import { encodeLocalMatch } from '@/hooks/use-local-ludo-game';
import { getCachedUser } from '@/services/auth-service';
import { PLAYER_COLORS, type PlayerColor } from '@/types/game';

const AI_COUNTS = [
  { value: 1, label: '1 AI' },
  { value: 2, label: '2 AI' },
  { value: 3, label: '3 AI' },
] as const;

const DIFFICULTIES: readonly { value: BotDifficulty; label: string }[] = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
];

type AiCount = (typeof AI_COUNTS)[number]['value'];

/** Seat order for the computer: across the board first, so a 1-on-1 game is played face to face. */
function botColors(mine: PlayerColor, count: number): PlayerColor[] {
  const index = PLAYER_COLORS.indexOf(mine);
  const around = [2, 1, 3].map((step) => PLAYER_COLORS[(index + step) % PLAYER_COLORS.length]);
  return around.slice(0, count);
}

/** With AI setup: number of computer opponents, how strong they are, and your colour. */
export default function WithAiScreen() {
  const [aiCount, setAiCount] = useState<AiCount>(1);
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
    <PlaySetupLayout
      icon={Bot}
      title="With AI"
      subtitle="Sharpen your moves against the computer"
      footer={<Button label="Start Game" trailingIcon={Play} onPress={start} fullWidth />}>
      <SetupSection label="Opponents">
        <SegmentedChoice options={AI_COUNTS} value={aiCount} onChange={setAiCount} />
      </SetupSection>
      <SetupSection label="Difficulty">
        <SegmentedChoice options={DIFFICULTIES} value={difficulty} onChange={setDifficulty} />
      </SetupSection>
      <SetupSection label="Your Token Color">
        <ColorChoice colors={PLAYER_COLORS} selected={[myColor]} onToggle={setMyColor} />
      </SetupSection>
    </PlaySetupLayout>
  );
}

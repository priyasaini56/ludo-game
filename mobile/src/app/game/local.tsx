import { router, useLocalSearchParams } from 'expo-router';
import { CircleAlert } from 'lucide-react-native';
import { useMemo } from 'react';

import { LudoGameView } from '@/components/game/ludo-game-view';
import { PlaySetupLayout } from '@/components/play/play-setup-ui';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { parseLocalMatch, useLocalLudoGame, type LocalMatchConfig } from '@/hooks/use-local-ludo-game';
import type { MatchInfo } from '@/services/player-service';

const leaveToHome = () => router.replace('/home');

/** A game played on this phone: Pass & Play or With AI, set up by the screens under /play. */
export default function LocalGameScreen() {
  const { match } = useLocalSearchParams<{ match?: string }>();
  const config = useMemo(() => parseLocalMatch(match), [match]);

  if (!config) {
    return (
      <PlaySetupLayout
        icon={CircleAlert}
        title="Game Not Found"
        subtitle="This match could not be set up."
        onBack={leaveToHome}
        footer={<Button label="Choose a Mode" onPress={() => router.replace('/play/game-modes')} fullWidth />}>
        <AppText variant="body" tone="soft" align="center">
          Pick a game mode and start again.
        </AppText>
      </PlaySetupLayout>
    );
  }
  return <LocalMatch config={config} />;
}

function LocalMatch({ config }: { config: LocalMatchConfig }) {
  const { restart, ...controller } = useLocalLudoGame(config.players, config.difficulty);
  const human = config.players.filter((player) => player.kind === 'human');
  const vsAi = human.length < config.players.length;
  const multiColor = config.players.some((player) => player.team !== undefined);
  const difficulty = `${config.difficulty.charAt(0).toUpperCase()}${config.difficulty.slice(1)}`;
  const modeLabel = multiColor ? (vsAi ? `Multi-Color · Vs AI · ${difficulty}` : 'Multi-Color · Pass & Play') : vsAi ? `Vs AI · ${difficulty}` : 'Pass & Play';
  const bots = config.players.length - human.length;
  // Multi-Color games are saved under the existing modes, so match history and rewards work unchanged.
  const match = useMemo<MatchInfo>(
    () =>
      multiColor
        ? vsAi
          ? { mode: 'with_ai', detail: `Multi-Color 2 vs 2 · ${difficulty}` }
          : { mode: 'pass_and_play', detail: 'Multi-Color 2 vs 2', rewardColor: config.players[0]?.color }
        : vsAi
          ? { mode: 'with_ai', detail: `${bots} AI · ${difficulty}` }
          : { mode: 'pass_and_play', detail: `${config.players.length} Players`, rewardColor: config.players[0]?.color },
    [multiColor, vsAi, bots, difficulty, config.players],
  );

  return (
    <LudoGameView
      controller={controller}
      modeLabel={modeLabel}
      myColor={vsAi ? human[0]?.color : undefined}
      onExit={leaveToHome}
      onRestart={restart}
      match={match}
    />
  );
}

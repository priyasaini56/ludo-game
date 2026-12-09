import { Bot, Clock, Crown, House, Info, LogOut, RotateCcw, Trophy, X, type LucideIcon } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LudoArenaLogo } from '@/components/common/ludo-arena-logo';
import { Dice } from '@/components/game/dice';
import { LudoBoard } from '@/components/game/ludo-board';
import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { currentPlayer, homeCount, legalMoves, randomDiceValue, TOKENS_PER_PLAYER, type LudoGame, type LudoPlayer } from '@/game/ludo-rules';
import type { LudoGameController } from '@/hooks/use-local-ludo-game';
import { useThemeColor, useThemeColors } from '@/hooks/use-theme-color';
import { duration, enter, spring } from '@/theme/motion';
import type { DiceValue, PlayerColor } from '@/types/game';
import { cn } from '@/utils/class-names';

const DICE_BUTTON_SIZE = 92;
/** Height taken by everything except the board: top bar, match pill, player rows, turn banner and dice. */
const CHROME_HEIGHT = 372;
const MAX_BOARD_SIZE = 460;
const FACE_FLICKER_MS = 90;

const PLAYER_BORDER: Record<PlayerColor, string> = {
  red: 'border-player-red',
  green: 'border-player-green',
  yellow: 'border-player-yellow',
  blue: 'border-player-blue',
};
const PLAYER_FILL: Record<PlayerColor, string> = {
  red: 'bg-player-red-dark',
  green: 'bg-player-green-dark',
  yellow: 'bg-player-yellow-dark',
  blue: 'bg-player-blue-dark',
};

function formatClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  return `${String(minutes).padStart(2, '0')}:${String(totalSeconds % 60).padStart(2, '0')}`;
}

function useElapsed(startedAt: number, running: boolean): string {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);
  return formatClock(now - startedAt);
}

function RoundIconButton({ icon: Icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) {
  const gold = useThemeColor('--color-gold-light');
  return (
    <BouncyPressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} className="h-10 w-10 items-center justify-center rounded-full border border-gold-line bg-glass">
      <Icon size={20} color={gold} strokeWidth={2.2} />
    </BouncyPressable>
  );
}

function PlayerBadge({ player, active, isYou }: { player: LudoPlayer | undefined; active: boolean; isYou: boolean }) {
  const [gold, soft] = useThemeColors(['--color-gold-light', '--color-text-soft']);
  if (!player) return <View className="flex-1" />;
  const initial = player.name.trim().charAt(0).toUpperCase() || '?';

  return (
    <View
      className={cn(
        'flex-1 flex-row items-center gap-2 rounded-full border bg-glass py-1 pr-3 pl-1',
        active ? cn(PLAYER_BORDER[player.color], 'border-2 shadow-glow-gold') : 'border-gold-faint',
      )}>
      <View className={cn('h-9 w-9 items-center justify-center rounded-full border-2', PLAYER_BORDER[player.color], PLAYER_FILL[player.color])}>
        {player.kind === 'bot' ? <Bot size={18} color={soft} /> : <AppText variant="title">{initial}</AppText>}
      </View>
      <View className="flex-1">
        <AppText variant="label" numberOfLines={1}>
          {isYou ? `${player.name} (You)` : player.name}
        </AppText>
        <View className="flex-row items-center gap-1">
          <House size={11} color={gold} strokeWidth={2.4} />
          <AppText variant="micro" tone="gold">
            {homeCount(player)}/{TOKENS_PER_PLAYER}
          </AppText>
        </View>
      </View>
      {active && <Crown size={14} color={gold} fill={gold} />}
    </View>
  );
}

function eventMessage(game: LudoGame): string | null {
  const name = (color: PlayerColor) => game.players.find((player) => player.color === color)?.name ?? color;
  const event = game.event;
  if (!event) return null;
  switch (event.type) {
    case 'capture':
      return `${name(event.by)} captured ${name(event.victim)}'s token!`;
    case 'home':
      return `${name(event.color)}'s token reached home!`;
    case 'no-moves':
      return `${name(event.color)} rolled ${game.lastRoll?.value ?? ''}: no moves.`;
    case 'three-sixes':
      return `Three sixes! ${name(event.color)} loses the turn.`;
  }
}

function turnHint(game: LudoGame, controller: LudoGameController, isMyTurn: boolean): string {
  const player = currentPlayer(game);
  if (controller.rolling) return 'Rolling...';
  if (player.kind === 'bot') return 'Computer is thinking...';
  if (!isMyTurn) return `Waiting for ${player.name}...`;
  if (game.phase === 'move') return `You rolled ${game.dice ?? ''}. Tap a glowing token to move.`;
  return eventMessage(game) ?? 'Roll the dice to make your move';
}

/** Big gold dice button; the die flickers through faces while rolling, then lands with a small pop. */
function DiceButton({ value, rolling, enabled, onPress }: { value: DiceValue; rolling: boolean; enabled: boolean; onPress: () => void }) {
  const [face, setFace] = useState<DiceValue>(value);
  const tilt = useSharedValue(0);
  const pop = useSharedValue(1);

  useEffect(() => {
    if (!rolling) return;
    const timer = setInterval(() => setFace(randomDiceValue()), FACE_FLICKER_MS);
    tilt.set(withSequence(withTiming(-18, { duration: duration.fast }), withTiming(18, { duration: duration.fast }), withTiming(0, { duration: duration.fast })));
    return () => clearInterval(timer);
  }, [rolling, tilt]);

  // Pop when a new value lands (the flickering face is only shown while rolling).
  useEffect(() => {
    pop.set(withSequence(withTiming(1.15, { duration: duration.fast }), withSpring(1, spring.bouncy)));
    // `value` is a trigger: re-run the pop whenever the die shows a new number.
  }, [value, pop]);

  const dieStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${tilt.get()}deg` }, { scale: pop.get() }] }));

  return (
    <BouncyPressable
      onPress={onPress}
      disabled={!enabled}
      accessibilityRole="button"
      accessibilityLabel="Roll dice"
      accessibilityState={{ disabled: !enabled }}
      className={cn('items-center', !enabled && 'opacity-60')}>
      <View className="rounded-full bg-gradient-gold-rim p-1 shadow-glow-gold" style={{ width: DICE_BUTTON_SIZE, height: DICE_BUTTON_SIZE }}>
        <View className="h-full w-full items-center justify-center rounded-full border border-gold-pale bg-navy-deep">
          <Animated.View style={dieStyle}>
            <Dice value={rolling ? face : value} size={DICE_BUTTON_SIZE * 0.5} />
          </Animated.View>
        </View>
      </View>
      <View className="-mt-3 rounded-full border border-gold-pale bg-gradient-gold px-6 py-1">
        <AppText variant="h3" tone="onGold">
          Roll Dice
        </AppText>
      </View>
    </BouncyPressable>
  );
}

/** Dimmed full-screen layer with a centred card, for the winner, rules and leave-confirmation panels. */
function Overlay({ children }: { children: ReactNode }) {
  return (
    <Animated.View entering={FadeIn.duration(duration.base)} className="absolute inset-0 z-30 items-center justify-center bg-shadow px-6">
      <Card className="w-full max-w-sm" contentClassName="items-center gap-3 p-5">
        {children}
      </Card>
    </Animated.View>
  );
}

const RULES = [
  'Roll a 6 to bring a token out of its yard.',
  'Move clockwise; tokens finish in the centre after their colour lane.',
  'Land on an opponent to send them back. Stars and start cells are safe.',
  'A 6, a capture or reaching home earns another roll. Three 6s in a row lose the turn.',
  'You need the exact number to reach home. First to bring all 4 home wins.',
] as const;

export interface LudoGameViewProps {
  controller: LudoGameController;
  /** Shown in the pill under the logo, e.g. "Pass & Play" or "Vs AI · Medium". */
  modeLabel: string;
  /** Colour played from this phone in AI and online games; undefined in Pass & Play (everyone shares it). */
  myColor?: PlayerColor;
  onExit: () => void;
  /** Local games only: start over with the same players. */
  onRestart?: () => void;
}

/** The match screen: player badges around the board, whose turn it is, and the dice. */
export function LudoGameView({ controller, modeLabel, myColor, onExit, onRestart }: LudoGameViewProps) {
  const { game } = controller;
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [panel, setPanel] = useState<'rules' | 'leave' | null>(null);
  const gold = useThemeColor('--color-gold-light');
  const clock = useElapsed(game.startedAt, game.phase !== 'finished');

  const player = currentPlayer(game);
  // In Pass & Play everyone shares this phone, so any human turn is "ours".
  const isMyTurn = myColor === undefined ? player.kind === 'human' : player.color === myColor;
  const movable = controller.canAct ? legalMoves(game) : [];
  const boardSize = Math.min(width - 24, height - insets.top - insets.bottom - CHROME_HEIGHT, MAX_BOARD_SIZE);
  const byColor = (color: PlayerColor) => game.players.find((candidate) => candidate.color === color);
  const winner = game.winner ? byColor(game.winner) : undefined;
  const badge = (color: PlayerColor) => (
    <PlayerBadge player={byColor(color)} active={game.phase !== 'finished' && player.color === color} isYou={myColor === color} />
  );

  return (
    <Screen bannerTop={0.04} contentClassName="items-center gap-2 px-3 pt-1 pb-3">
      <View className="w-full flex-row items-center justify-between">
        <RoundIconButton icon={LogOut} label="Leave game" onPress={() => setPanel('leave')} />
        <LudoArenaLogo width={120} />
        <RoundIconButton icon={Info} label="How to play" onPress={() => setPanel('rules')} />
      </View>

      <View className="flex-row items-center gap-2 rounded-full border border-gold-line bg-glass px-3 py-1">
        <Trophy size={13} color={gold} fill={gold} />
        <AppText variant="caption">{modeLabel}</AppText>
        <View className="h-3 w-px bg-gold-line" />
        <Clock size={13} color={gold} strokeWidth={2.4} />
        <AppText variant="caption" tone="gold">
          {clock}
        </AppText>
      </View>

      <View className="w-full flex-row gap-2">
        {badge('red')}
        {badge('green')}
      </View>

      <LudoBoard game={game} size={Math.max(boardSize, 200)} movableTokens={movable} onMoveToken={controller.move} />

      <View className="w-full flex-row gap-2">
        {badge('blue')}
        {badge('yellow')}
      </View>

      <Animated.View key={`${game.turn}-${game.actionCount}`} entering={enter.fade()} className="w-full flex-row items-center gap-2 rounded-card border border-gold-line bg-glass px-3 py-2">
        <View className={cn('h-9 w-9 items-center justify-center rounded-full border-2', PLAYER_BORDER[player.color], PLAYER_FILL[player.color])}>
          <AppText variant="title">{player.name.trim().charAt(0).toUpperCase() || '?'}</AppText>
        </View>
        <View className="flex-1">
          <AppText variant="fancySmall" tone="heading" numberOfLines={1}>
            {isMyTurn && myColor !== undefined ? 'Your Turn' : `${player.name}'s Turn`}
          </AppText>
          <AppText variant="caption" tone="soft" numberOfLines={2}>
            {turnHint(game, controller, isMyTurn)}
          </AppText>
        </View>
      </Animated.View>

      <View className="flex-1 justify-end">
        <DiceButton
          value={game.lastRoll?.value ?? 6}
          rolling={controller.rolling}
          enabled={controller.canAct && game.phase === 'roll'}
          onPress={controller.roll}
        />
      </View>

      {winner && (
        <Overlay>
          <Trophy size={48} color={gold} fill={gold} strokeWidth={1.2} />
          <AppText variant="h1" tone="heading" align="center">
            {winner.color === myColor ? 'You Win!' : `${winner.name} Wins!`}
          </AppText>
          <AppText variant="body" tone="soft" align="center">
            All four tokens made it home in {clock}.
          </AppText>
          {onRestart && <Button label="Play Again" size="md" icon={<RotateCcw size={18} color={gold} />} variant="outline" onPress={onRestart} />}
          <Button label="Back to Home" size="md" onPress={onExit} />
        </Overlay>
      )}

      {panel === 'rules' && (
        <Overlay>
          <AppText variant="h2" tone="heading">
            How to Play
          </AppText>
          <View className="gap-2 self-stretch">
            {RULES.map((rule) => (
              <AppText key={rule} variant="caption" tone="soft">
                • {rule}
              </AppText>
            ))}
          </View>
          <Button label="Got It" size="md" onPress={() => setPanel(null)} />
        </Overlay>
      )}

      {panel === 'leave' && (
        <Overlay>
          <AppText variant="h2" tone="heading" align="center">
            Leave the Game?
          </AppText>
          <AppText variant="body" tone="soft" align="center">
            Your progress in this match will be lost.
          </AppText>
          <Button label="Keep Playing" size="md" onPress={() => setPanel(null)} />
          <Button label="Leave" size="md" variant="outline" icon={<X size={18} color={gold} />} onPress={onExit} />
        </Overlay>
      )}
    </Screen>
  );
}


import { Bot, Clock, Crown, Flame, House, Info, LogOut, Smile, Vibrate, VibrateOff, Volume2, VolumeX, X, type LucideIcon } from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import Svg, { Ellipse, Path } from 'react-native-svg';

import { LudoArenaLogo } from '@/components/common/ludo-arena-logo';
import { Dice } from '@/components/game/dice';
import { LudoBoard } from '@/components/game/ludo-board';
import { LudoVictoryScreen } from '@/components/game/ludo-victory-screen';
import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import {
  currentPlayer,
  homeCount,
  legalMoves,
  playerProgress,
  randomDiceValue,
  stepsJustWalked,
  TOKENS_PER_PLAYER,
  type LudoGame,
  type LudoPlayer,
} from '@/game/ludo-rules';
import { ROLL_ANIMATION_MS, type LudoGameController } from '@/hooks/use-local-ludo-game';
import { REACTION_SHOW_MS, useEmojiReactions, useRoomPresence, type ShownReaction } from '@/hooks/use-online-ludo-game';
import { useThemeColor, useThemeColors } from '@/hooks/use-theme-color';
import { setSoundMuted, SOUND_LEAD_MS, useGameSounds, useSoundMuted } from '@/services/game-sounds';
import { setPresenceStatus, useSaveMatchResult, type MatchInfo } from '@/services/player-service';
import { duration, enter, spring } from '@/theme/motion';
import { REACTION_EMOJIS, type DiceValue, type PlayerColor, type ReactionEmoji } from '@/types/game';
import { cn } from '@/utils/class-names';
import { setVibrationEnabled, tapFeedback, useVibrationEnabled } from '@/utils/vibration-feedback';

/** The round, gold-rimmed dice button at the bottom. */
const DICE_BUTTON_SIZE = 104;
const MAX_BOARD_SIZE = 520;
/** Height of a row of player badges above or below the board, and the gap around it. */
const BADGE_ROW_HEIGHT = 44;
const BADGE_ROW_GAP = 8;
/** The turn banner keeps one height (two lines of hint), so the board above never shifts when the hint changes. */
const TURN_BANNER_HEIGHT = 64;
/** Reactions show over the middle of the sender's yard: 3 cells in from that corner of the 15-cell board. */
const YARD_CENTRE = 3 / 15;
const REACTION_BUBBLE_SIZE = 58;
const REACTION_CORNER: Record<PlayerColor, readonly [x: number, y: number]> = {
  red: [YARD_CENTRE, YARD_CENTRE],
  green: [1 - YARD_CENTRE, YARD_CENTRE],
  yellow: [1 - YARD_CENTRE, 1 - YARD_CENTRE],
  blue: [YARD_CENTRE, 1 - YARD_CENTRE],
};
/** How often the die shows a new face while tumbling (slow enough to read as tumbling, not flashing). */
const FACE_FLICKER_MS = 130;
const DIE_BOUNCES = [
  [35, 40, 12],
  [50, 60, 8],
  [20, 25, 4],
  [20, 25, 3],
  [40, 45, 3],
  [30, 30, 2],
  [25, 30, 1],
] as const;
/** When a roll leaves only one real choice, the token moves by itself after this pause. */
const AUTO_MOVE_DELAY_MS = 450;
/** After a 6 the "Lucky Six!" pop gets time to show before the token moves. */
const AUTO_MOVE_AFTER_SIX_MS = 950;
const BURST_SPARKS = 12;
const BURST_RADIUS = 78;

const PLAYER_TUBE: Record<PlayerColor, string> = {
  red: 'bg-player-red',
  green: 'bg-player-green',
  yellow: 'bg-player-yellow',
  blue: 'bg-player-blue',
};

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

function SquareIconButton({ icon: Icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) {
  const gold = useThemeColor('--color-gold-light');
  return (
    <BouncyPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-11 w-11 items-center justify-center rounded-input border border-gold-line bg-glass shadow-glow-gold">
      <Icon size={20} color={gold} strokeWidth={2.2} />
    </BouncyPressable>
  );
}

/** A small gold laurel branch; mirrored for the right side of the turn banner. */
function Laurel({ mirrored = false }: { mirrored?: boolean }) {
  const [gold, dark] = useThemeColors(['--color-gold-light', '--color-gold-dark']);
  const leaves = [
    [8, 27, -50],
    [6, 21, -35],
    [6, 15, -20],
    [8, 9, -5],
    [10.5, 4, 12],
  ] as const;
  return (
    <Svg width={16} height={32} viewBox="0 0 18 34" style={mirrored ? { transform: [{ scaleX: -1 }] } : undefined}>
      <Path d="M13 33 C5 26 4 14 9 3" stroke={dark} strokeWidth={1.4} fill="none" />
      {leaves.map(([x, y, angle]) => (
        <Ellipse key={y} cx={x} cy={y} rx={4.2} ry={1.9} fill={gold} transform={`rotate(${angle} ${x} ${y})`} />
      ))}
    </Svg>
  );
}

/** `away`: an online player who has stepped out of the game (they can rejoin). */
function PlayerBadge({ player, active, isYou, away = false }: { player: LudoPlayer | undefined; active: boolean; isYou: boolean; away?: boolean }) {
  const [gold, soft] = useThemeColors(['--color-gold-light', '--color-text-soft']);
  if (!player) return <View className="flex-1" />;
  const initial = player.name.trim().charAt(0).toUpperCase() || '?';

  return (
    <View
      className={cn(
        'flex-1 flex-row items-center gap-2 rounded-full border bg-glass py-1 pr-2.5 pl-1',
        active ? cn(PLAYER_BORDER[player.color], 'border-2 shadow-glow-gold') : 'border-gold-faint',
        away && 'opacity-60',
      )}
      style={{ height: BADGE_ROW_HEIGHT }}>
      <View className={cn('h-8 w-8 items-center justify-center rounded-full border-2', PLAYER_BORDER[player.color], PLAYER_FILL[player.color])}>
        {player.kind === 'bot' ? <Bot size={16} color={soft} /> : <AppText variant="label">{initial}</AppText>}
      </View>
      <View className="flex-1">
        <AppText variant="label" numberOfLines={1}>
          {isYou ? 'You' : player.name}
        </AppText>
        <View className="flex-row items-center gap-1">
          <House size={10} color={gold} strokeWidth={2.4} />
          <AppText variant="micro" tone="gold">
            {homeCount(player)}/{TOKENS_PER_PLAYER}
          </AppText>
        </View>
      </View>
      {away ? (
        <View className="rounded-full border border-text-muted bg-pillar px-1.5">
          <AppText variant="micro" tone="muted">
            Away
          </AppText>
        </View>
      ) : (
        active && <Crown size={14} color={gold} fill={gold} />
      )}
    </View>
  );
}

/** One player's lane in the race panel: their colour, a glossy bar that fills as their tokens travel, and a percentage. */
function RaceLane({ player, progress, leading }: { player: LudoPlayer; progress: number; leading: boolean }) {
  const gold = useThemeColor('--color-gold-light');
  const trackWidth = useSharedValue(0);
  const shown = useSharedValue(progress);
  useEffect(() => {
    shown.set(withSpring(progress, spring.gentle));
  }, [progress, shown]);
  const fillStyle = useAnimatedStyle(() => ({ width: Math.max(8, trackWidth.get() * shown.get()) }));

  return (
    <View className="w-[47%] flex-row items-center gap-1.5">
      <View className={cn('h-2 w-2 rounded-full border', PLAYER_TUBE[player.color], leading ? 'border-gold-pale' : 'border-highlight')} />
      <View className="h-1.5 flex-1 overflow-hidden rounded-full bg-track" onLayout={(event) => trackWidth.set(event.nativeEvent.layout.width)}>
        <Animated.View className={cn('h-full overflow-hidden rounded-full', PLAYER_TUBE[player.color])} style={fillStyle}>
          <View className="absolute inset-x-1 top-0 h-[40%] rounded-full bg-highlight" />
        </Animated.View>
      </View>
      <View className="w-9 flex-row items-center justify-end gap-0.5">
        {leading && <Crown size={9} color={gold} fill={gold} />}
        <AppText variant="micro" tone={player.color}>
          {Math.round(progress * 100)}%
        </AppText>
      </View>
    </View>
  );
}

/** "Race to Victory": the match info and every player's progress towards bringing all four tokens home. */
function VictoryRace({ game, modeLabel, clock }: { game: LudoGame; modeLabel: string; clock: string }) {
  const gold = useThemeColor('--color-gold-light');
  const progress = game.players.map(playerProgress);
  const best = Math.max(...progress);
  return (
    <View className="w-full gap-1 rounded-card border border-gold-line bg-glass px-3 py-1.5">
      <View className="flex-row items-center gap-1.5">
        <Flame size={13} color={gold} fill={gold} />
        <AppText variant="overline" tone="gold" className="flex-1">
          Race to Victory
        </AppText>
        <View className="flex-row items-center gap-1.5 rounded-full border border-gold-faint bg-input px-2 py-0.5">
          <AppText variant="micro" tone="soft" numberOfLines={1}>
            {modeLabel}
          </AppText>
          <View className="h-2.5 w-px bg-gold-line" />
          <Clock size={10} color={gold} strokeWidth={2.4} />
          <AppText variant="micro" tone="gold">
            {clock}
          </AppText>
        </View>
      </View>
      <View className="flex-row flex-wrap justify-between gap-y-1">
        {game.players.map((player, index) => (
          <RaceLane key={player.color} player={player} progress={progress[index]} leading={best > 0 && progress[index] === best} />
        ))}
      </View>
    </View>
  );
}

/** A short line of encouragement based on who is ahead. */
function motivation(game: LudoGame, myColor: PlayerColor | undefined): string {
  const standings = game.players.map((player) => ({ player, progress: playerProgress(player) })).sort((a, b) => b.progress - a.progress);
  const [leader, second] = standings;
  if (leader.progress === 0) return 'The race is on. Roll a 6 to break out!';
  const neckAndNeck = second !== undefined && leader.progress - second.progress < 0.04;
  const me = myColor ? standings.find((standing) => standing.player.color === myColor) : undefined;
  if (me) {
    if (me.progress >= 0.8) return 'Almost there. Victory is calling!';
    if (neckAndNeck && (me === leader || me === second)) return 'Neck and neck. Every roll counts!';
    if (me === leader) return "You're leading. Keep the pressure on!";
    return 'Comeback time. One big roll changes everything!';
  }
  if (neckAndNeck) return "Neck and neck. Anyone's game!";
  return `${leader.player.name} leads the race. Catch them!`;
}

type MomentKind = 'home' | 'capture' | 'six' | 'oops';

interface Moment {
  kind: MomentKind;
  title: string;
  subtitle: string;
}

/** The highlight worth celebrating on the board after the latest action, if any. */
function momentFor(game: LudoGame): Moment | null {
  const playerOf = (color: PlayerColor) => game.players.find((player) => player.color === color);
  const event = game.event;
  if (event?.type === 'home') {
    const player = playerOf(event.color);
    const left = player ? TOKENS_PER_PLAYER - homeCount(player) : 0;
    const subtitle = left === 0 ? 'All four home!' : left === 1 ? 'One more to glory!' : `${player?.name ?? ''} +20 points`;
    return { kind: 'home', title: 'Token Home!', subtitle };
  }
  if (event?.type === 'capture') {
    return { kind: 'capture', title: 'Captured!', subtitle: `${playerOf(event.by)?.name ?? ''} sent ${playerOf(event.victim)?.name ?? ''} back` };
  }
  if (event?.type === 'three-sixes') return { kind: 'oops', title: 'Three Sixes!', subtitle: 'Turn lost' };
  if (game.phase === 'move' && game.dice === 6) return { kind: 'six', title: 'Lucky Six!', subtitle: 'Move, then roll again' };
  return null;
}

const MOMENT_PILL: Record<MomentKind, string> = {
  home: 'bg-gradient-gold border-gold-pale shadow-glow-gold',
  capture: 'bg-burgundy border-player-red-light',
  six: 'bg-glass border-gold-light',
  oops: 'bg-burgundy-dark border-burgundy-light',
};

function Spark({ angle, burst, color }: { angle: number; burst: SharedValue<number>; color: string }) {
  const style = useAnimatedStyle(() => {
    const b = burst.get();
    return {
      opacity: b > 0 ? 1 - b : 0,
      transform: [
        { translateX: Math.cos(angle) * BURST_RADIUS * b },
        { translateY: Math.sin(angle) * BURST_RADIUS * b },
        { rotate: '45deg' },
        { scale: 1.2 - b * 0.6 },
      ],
    };
  });
  return <Animated.View className="absolute h-2 w-2 rounded-[1px]" style={[{ backgroundColor: color }, style]} />;
}

/** Plays once over the board: a ring and sparks burst out while the headline pops in and fades. */
function MomentBurst({ moment, delayMs }: { moment: Moment; delayMs: number }) {
  const [goldColor, redColor, paleColor] = useThemeColors(['--color-gold-light', '--color-player-red-light', '--color-gold-pale']);
  const burst = useSharedValue(0);
  const pop = useSharedValue(0);
  useEffect(() => {
    burst.set(withDelay(delayMs, withTiming(1, { duration: 800, easing: Easing.out(Easing.cubic) })));
    pop.set(withDelay(delayMs, withSequence(withSpring(1, spring.bouncy), withDelay(850, withTiming(0, { duration: duration.base })))));
  }, [burst, pop, delayMs]);
  const ringStyle = useAnimatedStyle(() => {
    const b = burst.get();
    return { opacity: b > 0 ? (1 - b) * 0.9 : 0, transform: [{ scale: 0.3 + b * 1.5 }] };
  });
  const pillStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, pop.get()), transform: [{ scale: 0.4 + pop.get() * 0.6 }] }));
  const sparkColor = moment.kind === 'capture' || moment.kind === 'oops' ? redColor : moment.kind === 'six' ? paleColor : goldColor;
  const onGold = moment.kind === 'home';

  return (
    <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
      {moment.kind !== 'oops' && (
        <>
          <Animated.View className="absolute h-24 w-24 rounded-full border-4" style={[{ borderColor: sparkColor }, ringStyle]} />
          {Array.from({ length: BURST_SPARKS }, (_, index) => (
            <Spark key={index} angle={(index / BURST_SPARKS) * Math.PI * 2} burst={burst} color={sparkColor} />
          ))}
        </>
      )}
      <Animated.View className={cn('items-center rounded-card border-2 px-5 py-2', MOMENT_PILL[moment.kind])} style={pillStyle}>
        <AppText variant="h2" tone={onGold ? 'onGold' : 'heading'} raised={!onGold}>
          {moment.title}
        </AppText>
        <AppText variant="caption" tone={onGold ? 'onGold' : 'soft'} numberOfLines={1}>
          {moment.subtitle}
        </AppText>
      </Animated.View>
    </View>
  );
}

/** If every movable token would make the same move (or only one can move), that is the one to play. */
function onlyChoice(game: LudoGame, movable: readonly number[]): number | null {
  if (movable.length === 0) return null;
  const tokens = currentPlayer(game).tokens;
  return new Set(movable.map((index) => tokens[index])).size === 1 ? movable[0] : null;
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

function turnHint(game: LudoGame, controller: LudoGameController, isMyTurn: boolean, myColor: PlayerColor | undefined): string {
  const player = currentPlayer(game);
  if (controller.rolling) return 'Rolling...';
  if (player.kind === 'bot') return 'Computer is thinking...';
  if (!isMyTurn) return `Waiting for ${player.name}...`;
  if (game.phase === 'move') {
    return onlyChoice(game, legalMoves(game)) === null ? `You rolled ${game.dice ?? ''}. Tap a glowing token to move.` : `You rolled ${game.dice ?? ''}. Moving...`;
  }
  return eventMessage(game) ?? motivation(game, myColor);
}

/** Big gold dice button; the die flickers through faces while rolling, then lands with a small pop. */
/** An emoji shown over its sender's yard: it fades in, stays, and fades out (no jump). */
function ReactionBubble({ reaction, boardSize }: { reaction: ShownReaction; boardSize: number }) {
  const opacity = useSharedValue(0);
  useEffect(() => {
    opacity.set(
      withSequence(
        withTiming(1, { duration: duration.fast }),
        withDelay(REACTION_SHOW_MS - duration.fast - 400, withTiming(0, { duration: 400 })),
      ),
    );
  }, [opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  const [x, y] = REACTION_CORNER[reaction.color];
  return (
    <Animated.View
      pointerEvents="none"
      className={cn('absolute z-10 items-center justify-center rounded-full border-2 bg-glass shadow-glow-gold', PLAYER_BORDER[reaction.color])}
      style={[
        {
          width: REACTION_BUBBLE_SIZE,
          height: REACTION_BUBBLE_SIZE,
          left: x * boardSize - REACTION_BUBBLE_SIZE / 2,
          top: y * boardSize - REACTION_BUBBLE_SIZE / 2,
        },
        style,
      ]}>
      <AppText style={{ fontSize: 30, lineHeight: 38 }}>{reaction.emoji}</AppText>
    </Animated.View>
  );
}

/** A small tray of emoji to react with. */
function EmojiPicker({ onPick }: { onPick: (emoji: ReactionEmoji) => void }) {
  return (
    <Animated.View
      entering={FadeIn.duration(duration.fast)}
      className="absolute bottom-36 left-3 z-20 w-52 flex-row flex-wrap justify-center gap-1 rounded-card border border-gold-line bg-glass p-2 shadow-glow-gold">
      {REACTION_EMOJIS.map((emoji) => (
        <BouncyPressable
          key={emoji}
          onPress={() => onPick(emoji)}
          accessibilityRole="button"
          accessibilityLabel={`Send ${emoji}`}
          scaleTo={1}
          className="h-11 w-11 items-center justify-center rounded-input bg-input">
          <AppText style={{ fontSize: 24, lineHeight: 30 }}>{emoji}</AppText>
        </BouncyPressable>
      ))}
    </Animated.View>
  );
}

function DiceButton({ value, rolling, enabled, onPress }: { value: DiceValue; rolling: boolean; enabled: boolean; onPress: () => void }) {
  const [face, setFace] = useState<DiceValue>(value);
  const lift = useSharedValue(0);
  const spin = useSharedValue(0);
  const pop = useSharedValue(1);

  useEffect(() => {
    if (!rolling) return;
    const flicker = setInterval(() => setFace(randomDiceValue()), FACE_FLICKER_MS);
    // The dice sound starts now; the die moves SOUND_LEAD_MS later, when that sound reaches the speaker.
    lift.set(
      withDelay(
        SOUND_LEAD_MS,
        withSequence(
          ...DIE_BOUNCES.flatMap(([up, down, height]) => [
            withTiming(-height, { duration: up, easing: Easing.out(Easing.quad) }),
            withTiming(0, { duration: down, easing: Easing.in(Easing.quad) }),
          ]),
        ),
      ),
    );
    // One smooth turn that slows to a stop as it settles; 360° looks the same as 0°, so it snaps back unseen.
    spin.set(
      withSequence(
        withTiming(0, { duration: 0 }),
        withDelay(SOUND_LEAD_MS, withTiming(360, { duration: ROLL_ANIMATION_MS - SOUND_LEAD_MS - 40, easing: Easing.out(Easing.cubic) })),
        withTiming(0, { duration: 0 }),
      ),
    );
    // The first knock is right at the start of the sound: a small squash and a buzz on it.
    pop.set(withDelay(SOUND_LEAD_MS, withSequence(withTiming(0.9, { duration: 40 }), withSpring(1, spring.gentle))));
    const firstKnock = setTimeout(tapFeedback, SOUND_LEAD_MS);
    return () => {
      clearInterval(flicker);
      clearTimeout(firstKnock);
    };
  }, [rolling, lift, spin, pop]);

  // A gentle pop when the die settles on its number.
  useEffect(() => {
    if (rolling) return;
    pop.set(withSequence(withTiming(1.1, { duration: duration.fast }), withSpring(1, spring.gentle)));
    // `value` is a trigger too: an online opponent's roll lands without this phone rolling.
  }, [rolling, value, pop]);

  const dieStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: lift.get() }, { rotate: `${spin.get()}deg` }, { scale: pop.get() }],
  }));
  const shadowStyle = useAnimatedStyle(() => ({ opacity: 0.45 + lift.get() / 40, transform: [{ scaleX: 1 + lift.get() / 30 }] }));

  return (
    <BouncyPressable
      onPress={onPress}
      disabled={!enabled}
      accessibilityRole="button"
      accessibilityLabel="Roll dice"
      sound={false}
      accessibilityState={{ disabled: !enabled }}
      className={cn('items-center', !enabled && 'opacity-70')}>
      {/* The glowing stand the button rests on. */}
      <View
        className="absolute rounded-full bg-gold-glow"
        style={{ width: DICE_BUTTON_SIZE * 1.55, height: DICE_BUTTON_SIZE * 0.32, top: DICE_BUTTON_SIZE * 0.82, opacity: enabled ? 0.55 : 0.2 }}
      />
      <View className="absolute rounded-full border border-gold-line bg-navy-deep" style={{ width: DICE_BUTTON_SIZE * 1.3, height: DICE_BUTTON_SIZE * 0.24, top: DICE_BUTTON_SIZE * 0.86 }} />
      <View className={cn('rounded-full bg-gradient-gold-rim p-1', enabled && 'shadow-glow-gold')} style={{ width: DICE_BUTTON_SIZE, height: DICE_BUTTON_SIZE }}>
        <View className="h-full w-full items-center justify-center rounded-full border border-gold-pale bg-navy-deep">
          <Animated.View className="absolute h-2 rounded-full bg-black" style={[{ width: DICE_BUTTON_SIZE * 0.4, top: DICE_BUTTON_SIZE * 0.7 }, shadowStyle]} />
          <Animated.View style={dieStyle}>
            <Dice value={rolling ? face : value} size={DICE_BUTTON_SIZE * 0.52} />
          </Animated.View>
        </View>
      </View>
      <View className="-mt-3.5 rounded-full border border-gold-pale bg-gradient-gold px-5 py-1">
        <AppText variant="h3" tone="onGold">
          {rolling ? 'Rolling…' : 'Roll Dice'}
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
  /** Online games: the room, so emoji reactions reach the other players. */
  roomId?: string;
  /** What kind of match this is, so the result is saved to the player's history when it ends. */
  match?: MatchInfo;
  /** Online games, host only: closes the room for everyone. Leaving otherwise keeps the seat for a rejoin. */
  onCloseRoom?: () => void;
}

/** The match screen: player badges around the board, whose turn it is, and the dice. */
export function LudoGameView({ controller, modeLabel, myColor, onExit, onRestart, roomId, match, onCloseRoom }: LudoGameViewProps) {
  const { game } = controller;
  const [boardArea, setBoardArea] = useState({ width: 0, height: 0 });
  const [panel, setPanel] = useState<'rules' | 'leave' | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const reactions = useEmojiReactions(roomId);
  const present = useRoomPresence(roomId);
  const gold = useThemeColor('--color-gold-light');
  const muted = useSoundMuted();
  const vibration = useVibrationEnabled();
  const clock = useElapsed(game.startedAt, game.phase !== 'finished');
  useGameSounds(game, controller.rolling);
  // Leaving an AI game part-way counts as "left"; online players can rejoin, so leaving there isn't saved.
  useSaveMatchResult(game, myColor, match, match?.mode === 'with_ai');
  // Friends see this player as "In Game" while the match screen is open.
  useEffect(() => {
    setPresenceStatus('in_game');
    return () => setPresenceStatus('online');
  }, []);

  const player = currentPlayer(game);
  // In Pass & Play everyone shares this phone, so any human turn is "ours".
  const isMyTurn = myColor === undefined ? player.kind === 'human' : player.color === myColor;
  const movable = controller.canAct ? legalMoves(game) : [];
  // The board takes all the room left between the race panel and the bottom dock, minus a badge row above and below.
  const boardSize = Math.floor(Math.min(boardArea.width, boardArea.height - 2 * (BADGE_ROW_HEIGHT + BADGE_ROW_GAP), MAX_BOARD_SIZE));
  const byColor = (color: PlayerColor) => game.players.find((candidate) => candidate.color === color);
  /** Online players who are seated but not on the board right now. */
  const myUserId = myColor ? byColor(myColor)?.userId : undefined;
  const isAway = (userId: string | undefined) => present !== null && userId !== undefined && userId !== myUserId && !present.has(userId);
  const moment = momentFor(game);
  /** How long the token from the latest move is still walking. */
  const walkMs = stepsJustWalked(game) * duration.tokenStep;
  const [victoryFor, setVictoryFor] = useState<number | null>(null);
  useEffect(() => {
    if (game.phase !== 'finished') return;
    const timer = setTimeout(() => setVictoryFor(game.startedAt), walkMs);
    return () => clearTimeout(timer);
  }, [game.phase, game.startedAt, walkMs]);
  const badge = (color: PlayerColor) => (
    <PlayerBadge
      player={byColor(color)}
      active={game.phase !== 'finished' && player.color === color}
      isYou={myColor === color}
      away={isAway(byColor(color)?.userId)}
    />
  );

  // No need to tap when the roll leaves only one real choice: play it after a short pause.
  const autoMove = isMyTurn && player.kind === 'human' ? onlyChoice(game, movable) : null;
  const moveRef = useRef(controller.move);
  useEffect(() => {
    moveRef.current = controller.move;
  });
  useEffect(() => {
    if (autoMove === null) return;
    const timer = setTimeout(() => moveRef.current(autoMove), game.dice === 6 ? AUTO_MOVE_AFTER_SIX_MS : AUTO_MOVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [autoMove, game.actionCount, game.dice]);

  return (
    <View className="flex-1">
      <Screen bannerTop={0.04} contentClassName="items-center gap-2.5 px-3 pt-1 pb-3">
        <View className="w-full flex-row items-center justify-between">
          <SquareIconButton icon={LogOut} label="Leave game" onPress={() => setPanel('leave')} />
          <LudoArenaLogo width={104} />
          <View className="h-11 w-11" />
        </View>

        <VictoryRace game={game} modeLabel={modeLabel} clock={clock} />

        {/* The board fills the free space, centred, with each player's badge over their corner. */}
        <View
          className="w-full flex-1 items-center justify-center"
          onLayout={(event) => setBoardArea({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })}>
          {boardSize > 0 && (
            <View style={{ width: boardSize, gap: BADGE_ROW_GAP }}>
              <View className="flex-row gap-2">
                {badge('red')}
                {badge('green')}
              </View>
              <View style={{ width: boardSize, height: boardSize }}>
                <LudoBoard game={game} size={boardSize} movableTokens={movable} onMoveToken={controller.move} />
                {moment && <MomentBurst key={game.actionCount} moment={moment} delayMs={walkMs} />}
                {Object.values(reactions.shown).map((reaction) => reaction && <ReactionBubble key={reaction.id} reaction={reaction} boardSize={boardSize} />)}
              </View>
              <View className="flex-row gap-2">
                {badge('blue')}
                {badge('yellow')}
              </View>
            </View>
          )}
        </View>

        {/* Whose turn it is: a banner framed by laurels. */}
        <View
          className={cn(
            'w-full flex-row items-center gap-2 rounded-full border bg-glass pr-3 pl-2',
            isMyTurn && controller.canAct ? cn(PLAYER_BORDER[player.color], 'border-2 shadow-glow-gold') : 'border-gold-line',
          )}
          style={{ height: TURN_BANNER_HEIGHT }}>
          <Laurel />
          <View className={cn('h-11 w-11 items-center justify-center rounded-full border-2 border-gold-light', PLAYER_FILL[player.color])}>
            {player.kind === 'bot' ? <Bot size={20} color={gold} /> : <AppText variant="title">{player.name.trim().charAt(0).toUpperCase() || '?'}</AppText>}
          </View>
          <Animated.View key={`${game.turn}-${game.actionCount}`} entering={enter.fade()} className="flex-1">
            <AppText variant="fancySmall" tone="heading" numberOfLines={1}>
              {isMyTurn && myColor !== undefined ? 'Your Turn' : `${player.name}'s Turn`}
            </AppText>
            <AppText variant="caption" tone="soft" numberOfLines={2}>
              {turnHint(game, controller, isMyTurn, myColor)}
            </AppText>
          </Animated.View>
          <View className="opacity-40">
            <Dice value={game.lastRoll?.value ?? 6} size={22} />
          </View>
          <Laurel mirrored />
        </View>

        {/* The dice in the middle, two controls on each side. */}
        <View className="w-full flex-row items-center justify-between px-1">
          <View className="flex-row gap-2">
            <SquareIconButton icon={Smile} label="Send an emoji" onPress={() => setEmojiOpen((open) => !open)} />
            <SquareIconButton icon={Info} label="How to play" onPress={() => setPanel('rules')} />
          </View>
          <DiceButton
            value={game.lastRoll?.value ?? 6}
            rolling={controller.rolling}
            enabled={controller.canAct && game.phase === 'roll'}
            onPress={controller.roll}
          />
          <View className="flex-row gap-2">
            <SquareIconButton icon={muted ? VolumeX : Volume2} label={muted ? 'Turn sound on' : 'Turn sound off'} onPress={() => setSoundMuted(!muted)} />
            <SquareIconButton
              icon={vibration ? Vibrate : VibrateOff}
              label={vibration ? 'Turn vibration off' : 'Turn vibration on'}
              onPress={() => setVibrationEnabled(!vibration)}
            />
          </View>
        </View>

        {emojiOpen && (
          <EmojiPicker
            onPick={(emoji) => {
              // In Pass & Play the phone is shared, so the reaction comes from whoever's turn it is.
              reactions.react(myColor ?? player.color, emoji);
              setEmojiOpen(false);
            }}
          />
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
              {roomId
                ? 'Your seat stays yours. Come back any time from With Friends → Your Rooms.'
                : 'Your progress in this match will be lost.'}
            </AppText>
            <Button label="Keep Playing" size="md" onPress={() => setPanel(null)} />
            <Button label={roomId ? 'Leave for Now' : 'Leave'} size="md" variant="outline" icon={<X size={18} color={gold} />} onPress={onExit} />
            {onCloseRoom && (
              <Button label="Close Room for Everyone" size="md" variant="outline" icon={<LogOut size={18} color={gold} />} onPress={onCloseRoom} />
            )}
          </Overlay>
        )}
      </Screen>
      {game.phase === 'finished' && victoryFor === game.startedAt && (
        <LudoVictoryScreen key={game.startedAt} game={game} myColor={myColor} clock={clock} onExit={onExit} onRestart={onRestart} />
      )}
    </View>
  );
}


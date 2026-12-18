import { Bot, Clock, Crown, House, Info, Lightbulb, LogOut, Smile, Vibrate, VibrateOff, Volume2, VolumeX, Trophy, X, type LucideIcon } from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import Svg, { Ellipse, Path } from 'react-native-svg';

import { LudoQuestLogo } from '@/components/common/ludo-quest-logo';
import { Dice } from '@/components/game/dice';
import { ReactionBubble, VibeStickers } from '@/components/game/board-fx';
import { LudoBoard } from '@/components/game/ludo-board';
import { ThemeTint } from '@/components/shop/shop-art';
import { LudoVictoryScreen, RewardArt } from '@/components/game/ludo-victory-screen';
import { AvatarPhoto } from '@/components/player/avatar-photo';
import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import {
  currentPlayer,
  HOME,
  homeCount,
  isSafeCell,
  LAST_TRACK_POSITION,
  legalMoves,
  playerProgress,
  sameSide,
  sharesTurns,
  stepsJustWalked,
  TOKENS_PER_PLAYER,
  trackCell,
  YARD,
  type LudoGame,
  type LudoPlayer,
  type TokenRef,
} from '@/game/ludo-rules';
import { bestMove, type HintReason, type MoveHint } from '@/game/ludo-bot';
import { ROLL_ANIMATION_MS, type LudoGameController } from '@/hooks/use-local-ludo-game';
import { REACTION_SHOW_MS, useEmojiReactions, useRoomPresence } from '@/hooks/use-online-ludo-game';
import { useThemeColor, useThemeColors, type ColorToken } from '@/hooks/use-theme-color';
import { getCachedUser } from '@/services/auth-service';
import { setSoundMuted, SOUND_LEAD_MS, useGameSounds, useSoundMuted } from '@/services/game-sounds';
import { fetchCoinBalance, hintCost, payForHint, refundHint } from '@/services/hint-service';
import { formatCount, setPresenceStatus, useSaveMatchResult, type MatchInfo } from '@/services/player-service';
import { useEquippedItems } from '@/services/shop-service';
import { duration, easing, enter } from '@/theme/motion';
import { REACTION_EMOJIS, type DiceValue, type PlayerColor, type ReactionEmoji } from '@/types/game';
import { cn } from '@/utils/class-names';
import { setVibrationEnabled, tapFeedback, useVibrationEnabled } from '@/utils/vibration-feedback';

const DICE_BUTTON_SIZE = 104;
const MAX_BOARD_SIZE = 560;
/** Height of a row of player badges above or below the board, and the gap around it. */
const BADGE_ROW_HEIGHT = 40;
const BADGE_ROW_GAP = 3;
/** The turn banner keeps one height (two lines of hint), so the board above never shifts when the hint changes. */
const TURN_BANNER_HEIGHT = 64;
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
// Raised layer: walking pawns use zIndex and Android elevation, and must pass under the popup.
const MOMENT_LAYER = { zIndex: 30, elevation: 30 } as const;
const BURST_SPARKS = 12;
const BURST_RADIUS = 78;
const CONFETTI_PIECES = 14;
const CONFETTI_MS = 1500;
const CONFETTI_STAGGER_MS = 45;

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

/** Opens the paid hint; the chip shows what the next hint costs, and the bulb lights up while a hint is shown. */
function HintButton({ cost, ready, active, onPress }: { cost: number; ready: boolean; active: boolean; onPress: () => void }) {
  const [gold, green] = useThemeColors(['--color-gold-light', '--color-player-green-light']);
  return (
    <BouncyPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={active ? 'Hint shown on the board' : `Get a hint for ${cost} coins`}
      className={cn(
        'h-11 w-11 items-center justify-center rounded-input border bg-glass',
        active ? 'border-player-green-light' : ready ? 'border-gold-light shadow-glow-gold' : 'border-gold-line opacity-70',
      )}>
      <Lightbulb size={20} color={active ? green : gold} fill={active || ready ? (active ? green : gold) : 'none'} fillOpacity={0.35} strokeWidth={2.2} />
      <View className="absolute -bottom-2 flex-row items-center gap-0.5 rounded-full border border-gold-line bg-night-deep pr-1.5 pl-0.5">
        <RewardArt kind="coin" size={12} />
        <AppText variant="micro" tone="gold">
          {active ? 'On' : formatCount(cost)}
        </AppText>
      </View>
    </BouncyPressable>
  );
}

function Laurel({ mirrored = false, height = 32 }: { mirrored?: boolean; height?: number }) {
  const [gold, dark] = useThemeColors(['--color-gold-light', '--color-gold-dark']);
  const leaves = [
    [8, 27, -50],
    [6, 21, -35],
    [6, 15, -20],
    [8, 9, -5],
    [10.5, 4, 12],
  ] as const;
  return (
    <Svg width={height / 2} height={height} viewBox="0 0 18 34" style={mirrored ? { transform: [{ scaleX: -1 }] } : undefined}>
      <Path d="M13 33 C5 26 4 14 9 3" stroke={dark} strokeWidth={1.4} fill="none" />
      {leaves.map(([x, y, angle]) => (
        <Ellipse key={y} cx={x} cy={y} rx={4.2} ry={1.9} fill={gold} transform={`rotate(${angle} ${x} ${y})`} />
      ))}
    </Svg>
  );
}

/** `away`: an online player who has stepped out of the game (they can rejoin). */
function PlayerBadge({ player, photoId, active, isYou, away = false }: {
  player: LudoPlayer | undefined;
  /** Whose profile picture fills the circle; undefined shows the initial (or the robot for the computer). */
  photoId: string | undefined;
  active: boolean;
  isYou: boolean;
  away?: boolean;
}) {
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
      <View className={cn('h-8 w-8 items-center justify-center overflow-hidden rounded-full border-2', PLAYER_BORDER[player.color], PLAYER_FILL[player.color])}>
        {player.kind === 'bot' ? <Bot size={16} color={soft} /> : <AppText variant="label">{initial}</AppText>}
        <AvatarPhoto userId={photoId} />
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

const PLAYER_DOT: Record<PlayerColor, string> = {
  red: 'bg-player-red',
  green: 'bg-player-green',
  yellow: 'bg-player-yellow',
  blue: 'bg-player-blue',
};

interface RaceStanding {
  player: LudoPlayer;
  progress: number;
  /** Multi-Color Mode: the same person's second colour, raced together with `player` as one entry. */
  partner?: LudoPlayer;
}

interface RaceState {
  /** Leader last, so their marker is drawn on top when markers overlap. */
  standings: RaceStanding[];
  /** Null while nobody has moved, or when the lead is shared. */
  leader: RaceStanding | null;
  best: number;
}

/**
 * Everyone in the race: one entry per colour, or in Multi-Color Mode one per person, their progress
 * being both colours together.
 */
function raceEntries(game: LudoGame): RaceStanding[] {
  if (!sharesTurns(game)) return game.players.map((player) => ({ player, progress: playerProgress(player) }));
  return game.players.flatMap((player, index) => {
    if (game.players.findIndex((other) => sameSide(other, player)) !== index) return [];
    const side = game.players.filter((other) => sameSide(other, player));
    const progress = side.reduce((sum, member) => sum + playerProgress(member), 0) / side.length;
    return [{ player, progress, partner: side.find((member) => member !== player) }];
  });
}

function raceState(game: LudoGame): RaceState {
  const standings = raceEntries(game).sort((a, b) => a.progress - b.progress);
  const top = standings[standings.length - 1];
  const tied = standings.filter((standing) => standing.progress === top.progress).length > 1;
  return { standings, leader: top.progress > 0 && !tied ? top : null, best: top.progress };
}

/** Room for the markers plus the leader's crown above theirs. */
const RACE_ROW_HEIGHT = 26;
const RACE_PIN_SIZE = 18;
const RACE_PIN_TOP = RACE_ROW_HEIGHT - RACE_PIN_SIZE;
const RACE_TRACK_HEIGHT = 10;
const RACE_CROWN_SIZE = 11;
const RACE_STRIPES = 20;

/** One player's marker on the shared bar, in their board colour; the leader's wears a crown. */
function RacePin({ standing, trackWidth, leading, isYou }: {
  standing: RaceStanding;
  trackWidth: SharedValue<number>;
  leading: boolean;
  isYou: boolean;
}) {
  const gold = useThemeColor('--color-gold-light');
  const shown = useSharedValue(standing.progress);
  useEffect(() => {
    shown.set(withTiming(standing.progress, { duration: duration.slow, easing: easing.standard }));
  }, [standing.progress, shown]);
  const style = useAnimatedStyle(() => {
    const x = trackWidth.get() * shown.get() - RACE_PIN_SIZE / 2;
    return { transform: [{ translateX: Math.min(Math.max(0, x), Math.max(0, trackWidth.get() - RACE_PIN_SIZE)) }] };
  });
  const initial = isYou ? 'Y' : standing.player.name.trim().charAt(0).toUpperCase() || '?';
  return (
    <Animated.View
      className={cn(
        'absolute left-0 items-center justify-center rounded-full border-2',
        PLAYER_DOT[standing.player.color],
        leading ? 'border-gold-pale shadow-glow-gold' : 'border-night-deep',
      )}
      style={[{ top: RACE_PIN_TOP, width: RACE_PIN_SIZE, height: RACE_PIN_SIZE }, style]}>
      {standing.partner && (
        <View pointerEvents="none" className="absolute inset-0 overflow-hidden rounded-full">
          <View className={cn('absolute inset-y-0 right-0 w-1/2', PLAYER_DOT[standing.partner.color])} />
        </View>
      )}
      {leading && (
        <View className="absolute" style={{ top: -RACE_CROWN_SIZE - 2, left: (RACE_PIN_SIZE - 4 - RACE_CROWN_SIZE) / 2 }}>
          <Crown size={RACE_CROWN_SIZE} color={gold} fill={gold} />
        </View>
      )}
      <AppText variant="micro">{initial}</AppText>
    </Animated.View>
  );
}

function RaceBar({ race, myColor }: { race: RaceState; myColor: PlayerColor | undefined }) {
  const everyone = { players: race.standings.map((standing) => standing.player) };
  const mine = (color: PlayerColor) => isMine(everyone, color, myColor);
  const gold = useThemeColor('--color-gold-light');
  const trackWidth = useSharedValue(0);
  const best = useSharedValue(race.best);
  useEffect(() => {
    best.set(withTiming(race.best, { duration: duration.slow, easing: easing.standard }));
  }, [race.best, best]);
  const fillStyle = useAnimatedStyle(() => ({ width: trackWidth.get() * best.get() }));
  const { leader } = race;

  return (
    <View className="flex-row items-center gap-2" style={{ height: RACE_ROW_HEIGHT }}>
      <View className="flex-1 self-stretch" onLayout={(event) => trackWidth.set(event.nativeEvent.layout.width)}>
        <View
          className="absolute inset-x-0 overflow-hidden rounded-full border border-gold-faint bg-track"
          style={{ top: RACE_PIN_TOP + (RACE_PIN_SIZE - RACE_TRACK_HEIGHT) / 2, height: RACE_TRACK_HEIGHT }}>
          <Animated.View className="h-full overflow-hidden rounded-full bg-gradient-progress" style={fillStyle}>
            <View pointerEvents="none" className="absolute inset-0 flex-row gap-3 pl-1">
              {Array.from({ length: RACE_STRIPES }, (_, index) => (
                <View key={index} className="h-full w-1.5 bg-highlight-soft" style={{ transform: [{ skewX: '-25deg' }] }} />
              ))}
            </View>
          </Animated.View>
        </View>
        {race.standings.map((standing) => (
          <RacePin
            key={standing.player.color}
            standing={standing}
            trackWidth={trackWidth}
            leading={standing === leader}
            isYou={mine(standing.player.color)}
          />
        ))}
      </View>
      <View className="min-w-[64px] flex-row items-center justify-end gap-1 self-end" style={{ height: RACE_PIN_SIZE }}>
        {leader ? (
          <>
            <Crown size={12} color={gold} fill={gold} />
            <AppText variant="caption" tone={leader.player.color} numberOfLines={1} className="shrink">
              {mine(leader.player.color) ? 'You lead' : `${leader.player.name} leads`}
            </AppText>
          </>
        ) : (
          <AppText variant="caption" tone="soft">
            {race.best > 0 ? 'Tied lead' : 'Start!'}
          </AppText>
        )}
      </View>
    </View>
  );
}

function VictoryRace({ game, myColor, modeLabel, clock }: { game: LudoGame; myColor: PlayerColor | undefined; modeLabel: string; clock: string }) {
  const gold = useThemeColor('--color-gold-light');
  const race = raceState(game);
  const lead = race.leader
    ? `${isMine(game, race.leader.player.color, myColor) ? 'You lead' : `${race.leader.player.name} leads`}.`
    : 'Nobody leads yet.';
  return (
    <View
      accessible
      accessibilityLabel={`Race to victory, ${modeLabel}, ${clock}. ${lead}`}
      className="w-full gap-1 rounded-card border-2 border-gold-light bg-gradient-glass px-3 py-1.5 shadow-glow-gold">
      <View pointerEvents="none" className="absolute inset-[3px] rounded-card-inner border border-gold-faint" />
      <View className="flex-row items-center gap-1.5">
        <Trophy size={15} color={gold} fill={gold} fillOpacity={0.35} strokeWidth={2.2} />
        <AppText variant="overline" tone="gold" numberOfLines={1}>
          Race to Victory
        </AppText>
        <View className="h-3.5 w-px bg-gold-line" />
        <AppText variant="caption" tone="heading" numberOfLines={1} className="flex-1">
          {modeLabel}
        </AppText>
        <View className="h-3.5 w-px bg-gold-line" />
        <Clock size={12} color={gold} strokeWidth={2.4} />
        <AppText variant="caption" tone="heading">
          {clock}
        </AppText>
      </View>
      <RaceBar race={race} myColor={myColor} />
    </View>
  );
}

function motivation(game: LudoGame, myColor: PlayerColor | undefined): string {
  const standings = raceEntries(game).sort((a, b) => b.progress - a.progress);
  const [leader, second] = standings;
  if (leader.progress === 0) return 'The race is on. Roll a 6 to break out!';
  const neckAndNeck = second !== undefined && leader.progress - second.progress < 0.04;
  const me = myColor ? standings.find((standing) => isMine(game, standing.player.color, myColor)) : undefined;
  if (me) {
    if (me.progress >= 0.8) return 'Almost there. Victory is calling!';
    if (neckAndNeck && (me === leader || me === second)) return 'Neck and neck. Every roll counts!';
    if (me === leader) return "You're leading. Keep the pressure on!";
    return 'Comeback time. One big roll changes everything!';
  }
  if (neckAndNeck) return "Neck and neck. Anyone's game!";
  return `${leader.player.name} leads the race. Catch them!`;
}

type MomentKind = 'home' | 'capture' | 'six' | 'oops' | 'safe' | 'release' | 'lane';

interface Moment {
  kind: MomentKind;
  title: string;
  subtitle: string;
}

/** A colour the person holding this phone plays: their own, and in Multi-Color Mode their second colour too. */
function isMine(game: Pick<LudoGame, 'players'>, color: PlayerColor, myColor: PlayerColor | undefined): boolean {
  if (myColor === undefined) return false;
  if (color === myColor) return true;
  if (!sharesTurns(game)) return false;
  const me = game.players.find((player) => player.color === myColor);
  const other = game.players.find((player) => player.color === color);
  return me !== undefined && other !== undefined && sameSide(me, other);
}

/** "You" for the player holding this phone, their name for everyone else (Pass & Play always uses names). */
function nameFor(game: LudoGame, color: PlayerColor, myColor: PlayerColor | undefined): string {
  if (isMine(game, color, myColor)) return 'You';
  return game.players.find((player) => player.color === color)?.name ?? color;
}

/** Title and subtitle pairs for a token reaching home; `{name}` becomes the player. One is picked per move so they vary. */
/** Title, then the line for the player holding this phone, then the line naming anyone else ({name}). */
type MomentLine = readonly [title: string, mine: string, theirs: string];
/** Captures also need a line for when this phone's player is the one sent back. */
type CaptureLine = readonly [title: string, mine: string, hit: string, theirs: string];

const HOME_LINES: readonly MomentLine[] = [
  ['Awesome! 🎉', 'Congratulations! 🥳', 'Congratulations, {name}! 🥳'],
  ['Brilliant Move! 🌟', 'You are on fire 🔥', '{name} is on fire 🔥'],
  ['Fantastic! ✨', 'One step closer to the crown 👑', '{name} is one step closer to the crown 👑'],
  ['Nailed It! 🙌', 'Keep the party going 🎊', 'Keep the party going, {name} 🎊'],
  ['Superb! 💫', 'Way to go! 🚀', 'Way to go, {name}! 🚀'],
];
const LAST_ONE_HOME_LINES: readonly MomentLine[] = [
  ['So Close! 🔥', 'Victory is calling 🏆', 'Victory is calling, {name} 🏆'],
  ['Almost There! ⚡', 'The crown is within reach 👑', 'The crown is within reach for {name} 👑'],
];
const FINAL_HOME_LINES: readonly MomentLine[] = [['Champion! 🏆', 'Congratulations! 🎉', 'Congratulations, {name}! 🎉']];

const SIX_LINES: readonly MomentLine[] = [
  ['Boom! 🎲', 'Roll again ✨', 'Roll again, {name} ✨'],
  ['Jackpot! 💰', 'The dice love you 💖', 'The dice love {name} 💖'],
  ['High Roller! 🎯', 'Bonus roll unlocked ⚡', 'Bonus roll for {name} ⚡'],
  ['Sixer! 🔥', 'Keep that streak alive 🚀', 'Keep that streak alive, {name} 🚀'],
];
const CAPTURE_LINES: readonly CaptureLine[] = [
  ['Gotcha! 😎', '{victim} never saw it coming', 'You never saw it coming', '{victim} never saw it coming'],
  ['Boom! 💥', 'What a strike! ⚔️', '{by} got you this time ⚔️', 'What a strike, {by}! ⚔️'],
  ['Knockout! 🥊', 'You knocked out {victim} 🔥', '{by} knocked you out 🔥', '{by} knocks out {victim} 🔥'],
  ['Oops, Sorry! 😂', 'Better luck next time, {victim} 🙈', 'Better luck next time 🙈', 'Better luck next time, {victim} 🙈'],
];
const THREE_SIXES_LINES: readonly MomentLine[] = [
  ['Too Hot! 🥵', 'The dice need a break 🧊', 'The dice need a break 🧊'],
  ['Whoa There! 😵', 'Next player is up ⏭️', 'Next player is up ⏭️'],
];

const SAFE_LINES: readonly MomentLine[] = [
  ['Untouchable! 🛡️', 'Main character energy ✨', 'Main character energy, {name} ✨'],
  ['No Cap! 🧢', 'Chillin like a villain 😎', '{name} is chillin like a villain 😎'],
  ['Vibe Check ✅', 'Zero stress, all slay 💅', 'Zero stress, all slay 💅'],
  ['Big Brain! 🧠', 'That move was fr fr 💯', 'That move was fr fr 💯'],
  ['Slay! 💚', 'They could never 💅', 'They could never, {name} 💅'],
  ['Built Different 😤', 'Living rent free here 🏝️', '{name} is living rent free here 🏝️'],
];
const RELEASE_LINES: readonly MomentLine[] = [
  ["Let's Go! 🚀", 'Into the race! 🏁', 'Into the race, {name}! 🏁'],
  ['Here We Go! 💨', 'The adventure starts now ✨', 'The adventure starts now ✨'],
  ['Unleashed! ⚡', 'Time to make some moves 😎', 'Time to make some moves, {name} 😎'],
];
const LANE_LINES: readonly MomentLine[] = [
  ['Final Stretch! 🏁', 'The finish line is calling 🏆', 'The finish line is calling, {name} 🏆'],
  ['Victory Lane! 🌈', 'Nobody can stop you now 💪', 'Nobody can stop {name} now 💪'],
];

/** The popup for the latest action: the same line on every phone, saying "you" to this phone's player and naming everyone else. */
function momentFor(game: LudoGame, myColor: PlayerColor | undefined): Moment | null {
  const playerOf = (color: PlayerColor) => game.players.find((player) => player.color === color);
  const name = (color: PlayerColor) => playerOf(color)?.name ?? color;
  const fill = (text: string, names: { by?: string; victim?: string; name?: string }) =>
    text.replace('{by}', names.by ?? '').replace('{victim}', names.victim ?? '').replace('{name}', names.name ?? '');
  // A different line each move (the same index on every phone), so a moment doesn't always say the same thing.
  const nth = <T,>(lines: readonly T[]) => lines[game.actionCount % lines.length];
  const about = (kind: MomentKind, lines: readonly MomentLine[], color: PlayerColor): Moment => {
    const [title, mine, theirs] = nth(lines);
    return { kind, title, subtitle: isMine(game, color, myColor) ? mine : fill(theirs, { name: name(color) }) };
  };
  const event = game.event;

  if (event?.type === 'home') {
    const player = playerOf(event.color);
    const left = player ? TOKENS_PER_PLAYER - homeCount(player) : 0;
    return about('home', left === 0 ? FINAL_HOME_LINES : left === 1 ? LAST_ONE_HOME_LINES : HOME_LINES, event.color);
  }
  if (event?.type === 'capture') {
    const [title, mine, hit, theirs] = nth(CAPTURE_LINES);
    const text = isMine(game, event.by, myColor) ? mine : isMine(game, event.victim, myColor) ? hit : theirs;
    return { kind: 'capture', title, subtitle: fill(text, { by: name(event.by), victim: name(event.victim) }) };
  }
  if (event?.type === 'three-sixes') return about('oops', THREE_SIXES_LINES, event.color);
  if (game.phase === 'move' && game.dice === 6) return about('six', SIX_LINES, currentPlayer(game).color);
  // Quieter moments are skipped for computer players, so their turns don't flood the board with popups.
  const move = game.lastMove;
  if (move && move.action === game.actionCount && playerOf(move.color)?.kind !== 'bot') {
    if (move.from === YARD) return about('release', RELEASE_LINES, move.color);
    if (move.from <= LAST_TRACK_POSITION && move.to > LAST_TRACK_POSITION && move.to < HOME) return about('lane', LANE_LINES, move.color);
    const cell = trackCell(move.color, move.to);
    if (cell !== null && isSafeCell(cell)) return about('safe', SAFE_LINES, move.color);
  }
  return null;
}

const MOMENT_PILL: Record<MomentKind, string> = {
  home: 'bg-gradient-gold border-gold-pale shadow-glow-gold',
  capture: 'bg-burgundy border-player-red-light',
  six: 'bg-glass border-gold-light',
  oops: 'bg-burgundy-dark border-burgundy-light',
  safe: 'bg-emerald border-player-green-light',
  release: 'bg-mode-blue-face border-mode-blue',
  lane: 'bg-glass border-gold-light',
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

type ConfettiMotion = 'rain' | 'burst';

interface MomentEffect {
  hero: string;
  confetti: readonly string[];
  motion: ConfettiMotion;
  spark: ColorToken;
}

/** The big emoji, the emoji confetti thrown across the board and the spark colour for each moment. */
const MOMENT_FX: Record<MomentKind, MomentEffect> = {
  home: { hero: '🏠', confetti: ['🎉', '⭐', '🏆', '✨', '🎊'], motion: 'rain', spark: '--color-gold-light' },
  capture: { hero: '💥', confetti: ['💥', '⚔️', '💢', '😵'], motion: 'burst', spark: '--color-player-red-light' },
  six: { hero: '🎲', confetti: ['🎲', '✨', '🔥', '⭐'], motion: 'burst', spark: '--color-gold-pale' },
  oops: { hero: '😵', confetti: [], motion: 'burst', spark: '--color-player-red-light' },
  safe: { hero: '🛡️', confetti: ['🛡️', '💚', '✨', '⭐'], motion: 'burst', spark: '--color-player-green-light' },
  release: { hero: '🚀', confetti: ['🚀', '💨', '✨', '⚡'], motion: 'burst', spark: '--color-mode-blue' },
  lane: { hero: '🏁', confetti: ['🏁', '🌈', '⭐', '✨'], motion: 'rain', spark: '--color-gold-light' },
};

/** Spread-out but repeatable numbers from 0 to 1, so pieces land in the same pattern every time. */
function scatter(index: number, salt: number): number {
  return ((index * 73 + salt * 31) % 100) / 100;
}

function ConfettiPiece({ emoji, index, motion, size, delayMs }: { emoji: string; index: number; motion: ConfettiMotion; size: number; delayMs: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(delayMs + index * CONFETTI_STAGGER_MS, withTiming(1, { duration: CONFETTI_MS, easing: Easing.out(Easing.quad) })));
  }, [t, delayMs, index]);
  // Worked out here, not in the animated style: that runs on the UI thread and can only call worklets.
  const spin = (scatter(index, 3) - 0.5) * 540;
  const rainX = (scatter(index, 1) - 0.5) * size * 0.9;
  const angle = (index / CONFETTI_PIECES) * Math.PI * 2 + scatter(index, 2);
  const maxReach = size * (0.22 + scatter(index, 5) * 0.25);
  const style = useAnimatedStyle(() => {
    const p = t.get();
    if (motion === 'rain') {
      const x = rainX + Math.sin(p * Math.PI * 2 + index) * 12;
      const y = -size * 0.55 + p * size * 1.05;
      return { opacity: p > 0 && p < 0.92 ? 1 : 0, transform: [{ translateX: x }, { translateY: y }, { rotate: `${spin * p}deg` }] };
    }
    const reach = maxReach * p;
    return {
      opacity: p > 0 ? 1 - p * p : 0,
      transform: [{ translateX: Math.cos(angle) * reach }, { translateY: Math.sin(angle) * reach }, { rotate: `${spin * p}deg` }, { scale: 0.5 + p * 0.8 }],
    };
  });
  return (
    <Animated.View className="absolute" style={style}>
      <AppText style={{ fontSize: 22, lineHeight: 28 }}>{emoji}</AppText>
    </Animated.View>
  );
}

const MOMENT_BANNER_MS = 1500;
function MomentBanner({ moment, onDone }: { moment: Moment; onDone: () => void }) {
  const fx = MOMENT_FX[moment.kind];
  const onGold = moment.kind === 'home';
  const pop = useSharedValue(0);
  const wiggle = useSharedValue(0);
  useEffect(() => {
    pop.set(withSequence(withSpring(1, { damping: 9, stiffness: 260 }), withDelay(MOMENT_BANNER_MS - 550, withTiming(0, { duration: 200 }))));
    wiggle.set(withDelay(100, withRepeat(withSequence(withTiming(1, { duration: 90 }), withTiming(-1, { duration: 90 }), withTiming(0, { duration: 90 })), 2)));
  }, [pop, wiggle]);
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  });
  useEffect(() => {
    const timer = setTimeout(() => doneRef.current(), MOMENT_BANNER_MS);
    return () => clearTimeout(timer);
  }, []);
  const pillStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, pop.get() * 1.5),
    transform: [{ translateY: (1 - pop.get()) * 12 }, { scale: 0.7 + pop.get() * 0.3 }],
  }));
  const heroStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${wiggle.get() * 18}deg` }] }));
  return (
    <View pointerEvents="none" className="absolute inset-x-0 items-center" style={{ bottom: '100%', marginBottom: 4 }}>
      <Animated.View
        accessibilityLiveRegion="polite"
        className={cn('h-8 flex-row items-center gap-1.5 rounded-full border-2 px-3', MOMENT_PILL[moment.kind])}
        style={pillStyle}>
        <Animated.View style={heroStyle}>
          <AppText style={{ fontSize: 16, lineHeight: 20 }} accessibilityElementsHidden>
            {fx.hero}
          </AppText>
        </Animated.View>
        <AppText variant="label" tone={onGold ? 'onGold' : 'heading'} numberOfLines={1}>
          {moment.title}
        </AppText>
      </Animated.View>
    </View>
  );
}

function MomentBurst({ moment, delayMs, size }: { moment: Moment; delayMs: number; size: number }) {
  const fx = MOMENT_FX[moment.kind];
  const sparkColor = useThemeColor(fx.spark);
  const burst = useSharedValue(0);
  useEffect(() => {
    burst.set(withDelay(delayMs, withTiming(1, { duration: 800, easing: Easing.out(Easing.cubic) })));
  }, [burst, delayMs]);
  const ringStyle = useAnimatedStyle(() => {
    const b = burst.get();
    return { opacity: b > 0 ? (1 - b) * 0.9 : 0, transform: [{ scale: 0.3 + b * 1.5 }] };
  });

  return (
    <View pointerEvents="none" className="absolute inset-0 items-center justify-center" style={MOMENT_LAYER}>
      {Array.from({ length: fx.confetti.length > 0 ? CONFETTI_PIECES : 0 }, (_, index) => (
        <ConfettiPiece
          key={index}
          emoji={fx.confetti[index % fx.confetti.length]}
          index={index}
          motion={fx.motion}
          size={size}
          delayMs={delayMs}
        />
      ))}
      {moment.kind !== 'oops' && (
        <>
          <Animated.View className="absolute h-24 w-24 rounded-full border-4" style={[{ borderColor: sparkColor }, ringStyle]} />
          {Array.from({ length: BURST_SPARKS }, (_, index) => (
            <Spark key={index} angle={(index / BURST_SPARKS) * Math.PI * 2} burst={burst} color={sparkColor} />
          ))}
        </>
      )}
    </View>
  );
}

/** If every movable token would make the same move (or only one can move), that is the one to play. */
function onlyChoice(game: LudoGame, movable: readonly TokenRef[]): TokenRef | null {
  if (movable.length === 0) return null;
  const spot = ({ color, tokenIndex }: TokenRef) => `${color}:${game.players.find((player) => player.color === color)?.tokens[tokenIndex]}`;
  return new Set(movable.map(spot)).size === 1 ? movable[0] : null;
}

function eventMessage(game: LudoGame, myColor: PlayerColor | undefined): string | null {
  const name = (color: PlayerColor) => nameFor(game, color, myColor);
  const tokenOf = (color: PlayerColor) => (isMine(game, color, myColor) ? 'your' : `${name(color)}'s`);
  const event = game.event;
  if (!event) return null;
  const mine = 'color' in event && isMine(game, event.color, myColor);
  switch (event.type) {
    case 'capture':
      return `${name(event.by)} captured ${tokenOf(event.victim)} token!`;
    case 'home':
      return mine ? 'Your token reached home!' : `${name(event.color)}'s token reached home!`;
    case 'no-moves':
      return `${name(event.color)} rolled ${game.lastRoll?.value ?? ''}: no moves.`;
    case 'three-sixes':
      return mine ? 'Three sixes! You lose the turn.' : `Three sixes! ${name(event.color)} loses the turn.`;
  }
}

function hintMessage(reason: HintReason, game: LudoGame, myColor: PlayerColor | undefined): string {
  switch (reason.kind) {
    case 'win':
      return 'Best move: this one wins the game! 🏆';
    case 'capture':
      return `Best move: capture ${nameFor(game, reason.victim, myColor)}'s token! ⚔️`;
    case 'home':
      return 'Best move: bring this token home! 🏠';
    case 'release':
      return 'Best move: bring a new token out. 🚀';
    case 'lane':
      return 'Best move: slip into your home lane, safe from capture. 🏁';
    case 'escape':
      return 'Best move: run, this token is in danger! 🏃';
    case 'safe':
      return 'Best move: park on a safe cell. 🛡️';
    case 'progress':
      return 'Best move: most progress for the least risk. 🎯';
  }
}

function turnHint(game: LudoGame, controller: LudoGameController, isMyTurn: boolean, myColor: PlayerColor | undefined, hint: MoveHint | null): string {
  const player = currentPlayer(game);
  if (hint) return hintMessage(hint.reason, game, myColor);
  if (controller.rolling) return 'Rolling...';
  if (player.kind === 'bot') return 'Computer is thinking...';
  if (!isMyTurn) return `Waiting for ${player.name}...`;
  if (game.phase === 'move') {
    return onlyChoice(game, legalMoves(game)) === null ? `You rolled ${game.dice ?? ''}. Tap a glowing token to move.` : `You rolled ${game.dice ?? ''}. Moving...`;
  }
  return eventMessage(game, myColor) ?? motivation(game, myColor);
}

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
  const lift = useSharedValue(0);
  const spin = useSharedValue(0);
  const pop = useSharedValue(1);

  useEffect(() => {
    if (!rolling) return;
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
    pop.set(withDelay(SOUND_LEAD_MS, withSequence(withTiming(0.9, { duration: 40 }), withTiming(1, { duration: duration.fast, easing: easing.standard }))));
    const firstKnock = setTimeout(tapFeedback, SOUND_LEAD_MS);
    return () => {
      clearTimeout(firstKnock);
    };
  }, [rolling, lift, spin, pop]);

  useEffect(() => {
    if (rolling) return;
    pop.set(withSequence(withTiming(1.1, { duration: duration.fast }), withTiming(1, { duration: duration.fast, easing: easing.standard })));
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
      <View
        className="absolute rounded-full bg-gold-glow"
        style={{ width: DICE_BUTTON_SIZE * 1.55, height: DICE_BUTTON_SIZE * 0.32, top: DICE_BUTTON_SIZE * 0.82, opacity: enabled ? 0.55 : 0.2 }}
      />
      <View className="absolute rounded-full border border-gold-line bg-navy-deep" style={{ width: DICE_BUTTON_SIZE * 1.3, height: DICE_BUTTON_SIZE * 0.24, top: DICE_BUTTON_SIZE * 0.86 }} />
      <View className={cn('rounded-full bg-gradient-gold-rim p-1', enabled && 'shadow-glow-gold')} style={{ width: DICE_BUTTON_SIZE, height: DICE_BUTTON_SIZE }}>
        <View className="h-full w-full items-center justify-center rounded-full border border-gold-pale bg-navy-deep">
          <Animated.View className="absolute h-2 rounded-full bg-black" style={[{ width: DICE_BUTTON_SIZE * 0.4, top: DICE_BUTTON_SIZE * 0.7 }, shadowStyle]} />
          <Animated.View style={dieStyle}>
            <Dice value={value} size={DICE_BUTTON_SIZE * 0.52} />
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

export function LudoGameView({ controller, modeLabel, myColor, onExit, onRestart, roomId, match, onCloseRoom }: LudoGameViewProps) {
  const { game } = controller;
  const [boardArea, setBoardArea] = useState({ width: 0, height: 0 });
  const [panel, setPanel] = useState<'rules' | 'leave' | 'hint' | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const reactions = useEmojiReactions(roomId);
  const present = useRoomPresence(roomId);
  const gold = useThemeColor('--color-gold-light');
  const muted = useSoundMuted();
  const vibration = useVibrationEnabled();
  const clock = useElapsed(game.startedAt, game.phase !== 'finished');
  const equipped = useEquippedItems();
  useGameSounds(game, controller.rolling);
  // Leaving an AI game part-way counts as "left"; online players can rejoin, so leaving there isn't saved.
  useSaveMatchResult(game, myColor, match, match?.mode === 'with_ai');
  // Friends see this player as "In Game" while the match screen is open.
  useEffect(() => {
    setPresenceStatus('in_game');
    return () => setPresenceStatus('online');
  }, []);

  const player = currentPlayer(game);
  // In Pass & Play everyone shares this phone, so any human turn is "ours". In Multi-Color Mode our second colour's
  // turn is ours too; in Team Up our partner is someone else (another user id), so their turn isn't.
  const me = myColor === undefined ? undefined : game.players.find((candidate) => candidate.color === myColor);
  const isMyTurn =
    myColor === undefined
      ? player.kind === 'human'
      : me !== undefined && sameSide(player, me) && player.kind === me.kind && player.userId === me.userId;
  const movable = controller.canAct ? legalMoves(game) : [];
  // The equipped pawn set dresses every pawn on this phone's board: all four colours, the computer's and other players' too.
  const pawnColors = game.players.map((seat) => seat.color);
  // The board takes all the room left between the race panel and the bottom dock, minus a badge row above and below.
  const boardSize = Math.floor(Math.min(boardArea.width, boardArea.height - 2 * (BADGE_ROW_HEIGHT + BADGE_ROW_GAP), MAX_BOARD_SIZE));
  const byColor = (color: PlayerColor) => game.players.find((candidate) => candidate.color === color);
  /** Online players who are seated but not on the board right now. */
  const myUserId = myColor ? byColor(myColor)?.userId : undefined;
  const isAway = (userId: string | undefined) => present !== null && userId !== undefined && userId !== myUserId && !present.has(userId);
  /** Online players show their own picture; in an AI game the one human is whoever is logged in on this phone. */
  const photoIdFor = (seat: LudoPlayer | undefined) => {
    if (!seat || seat.kind === 'bot') return undefined;
    if (seat.userId) return seat.userId;
    return myColor !== undefined && isMine(game, seat.color, myColor) ? getCachedUser()?.id : undefined;
  };
  /** Profile Pawns: each player's medallion shows their own picture, when they have one. */
  const botColors = game.players.filter((seat) => seat.kind === 'bot').map((seat) => seat.color);
  const pawnPhotos: Partial<Record<PlayerColor, string>> = {};
  for (const seat of game.players) {
    const photoId = photoIdFor(seat);
    if (photoId) pawnPhotos[seat.color] = photoId;
  }
  const moment = momentFor(game, myColor);
  /** How long the token from the latest move is still walking. */
  const walkMs = stepsJustWalked(game) * duration.tokenStep;
  const [bannerMoment, setBannerMoment] = useState<{ moment: Moment; key: number } | null>(null);
  const momentRef = useRef(moment);
  useEffect(() => {
    momentRef.current = moment;
  });
  useEffect(() => {
    const current = momentRef.current;
    if (!current) return;
    const key = game.actionCount;
    const show = setTimeout(() => setBannerMoment({ moment: current, key }), walkMs);
    return () => clearTimeout(show);
  }, [game.actionCount, walkMs]);
  const [victoryFor, setVictoryFor] = useState<number | null>(null);
  useEffect(() => {
    if (game.phase !== 'finished') return;
    const timer = setTimeout(() => setVictoryFor(game.startedAt), walkMs);
    return () => clearTimeout(timer);
  }, [game.phase, game.startedAt, walkMs]);
  const badge = (color: PlayerColor) => (
    <PlayerBadge
      player={byColor(color)}
      photoId={photoIdFor(byColor(color))}
      active={game.phase !== 'finished' && (player.color === color || (sharesTurns(game) && sameSide(player, byColor(color) ?? player)))}
      isYou={isMine(game, color, myColor)}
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

  // Paid hints: each one bought in this match costs more than the last; a new match (or restart) starts cheap again.
  const [hintsBought, setHintsBought] = useState({ startedAt: game.startedAt, count: 0 });
  const hintsThisMatch = hintsBought.startedAt === game.startedAt ? hintsBought.count : 0;
  const nextHintCost = hintCost(hintsThisMatch);
  /** The bought hint, kept only for the roll it was bought on. */
  const [hint, setHint] = useState<{ action: number; hint: MoveHint } | null>(null);
  const activeHint = hint !== null && hint.action === game.actionCount ? hint.hint : null;
  const hintReady = isMyTurn && controller.canAct && game.phase === 'move' && autoMove === null && activeHint === null;
  const [wallet, setWallet] = useState<{ balance: number | null; busy: boolean; error: string | null }>({ balance: null, busy: false, error: null });
  const gameRef = useRef(game);
  useEffect(() => {
    gameRef.current = game;
  });
  const openHint = () => {
    if (activeHint) return;
    setPanel('hint');
    setWallet({ balance: null, busy: false, error: null });
    fetchCoinBalance().then(
      (balance) => setWallet((now) => ({ ...now, balance })),
      (error: unknown) => setWallet((now) => ({ ...now, error: error instanceof Error ? error.message : 'Could not load your coins.' })),
    );
  };
  const buyHint = async () => {
    const found = hintReady ? bestMove(game) : null;
    if (!found) return;
    const action = game.actionCount;
    const cost = nextHintCost;
    setWallet((now) => ({ ...now, busy: true, error: null }));
    try {
      await payForHint(cost);
    } catch (error) {
      setWallet((now) => ({ ...now, busy: false, error: error instanceof Error ? error.message : 'The hint could not be bought.' }));
      return;
    }
    setPanel(null);
    if (gameRef.current.actionCount !== action) {
      // The turn moved on while paying (e.g. an online turn timed out): the hint is useless now, so give the coins back.
      refundHint(cost).catch(() => undefined);
      return;
    }
    setHintsBought({ startedAt: game.startedAt, count: hintsThisMatch + 1 });
    setHint({ action, hint: found });
  };

  return (
    <View className="flex-1">
      <Screen bannerTop={0.04} decor={<ThemeTint item={equipped.theme} />} contentClassName="items-center gap-1.5 px-1.5 pt-1 pb-2">
        <View className="w-full flex-row items-center justify-between">
          <SquareIconButton icon={LogOut} label="Leave game" onPress={() => setPanel('leave')} />
          <LudoQuestLogo width={104} />
          <HintButton cost={nextHintCost} ready={hintReady} active={activeHint !== null} onPress={openHint} />
        </View>

        <VictoryRace game={game} myColor={myColor} modeLabel={modeLabel} clock={clock} />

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
                <LudoBoard
                  game={game}
                  size={boardSize}
                  movableTokens={movable}
                  onMoveToken={controller.move}
                  hintToken={activeHint?.move}
                  skin={{ board: equipped.board, pawn: equipped.pawn, pawnColors, photos: pawnPhotos, bots: botColors }}
                />
                <VibeStickers game={game} boardSize={boardSize} delayMs={walkMs} />
                {moment && <MomentBurst key={game.actionCount} moment={moment} delayMs={walkMs} size={boardSize} />}
                {Object.values(reactions.shown).map((reaction) => reaction && <ReactionBubble key={reaction.id} reaction={reaction} boardSize={boardSize} showMs={REACTION_SHOW_MS} />)}
              </View>
              <View className="flex-row gap-2">
                {badge('blue')}
                {badge('yellow')}
              </View>
            </View>
          )}
        </View>

        <View
          className={cn(
            'w-full flex-row items-center gap-2 rounded-full border bg-glass pr-3 pl-2',
            isMyTurn && controller.canAct ? cn(PLAYER_BORDER[player.color], 'border-2 shadow-glow-gold') : 'border-gold-line',
          )}
          style={{ height: TURN_BANNER_HEIGHT }}>
          <Laurel />
          <View className={cn('h-11 w-11 items-center justify-center overflow-hidden rounded-full border-2 border-gold-light', PLAYER_FILL[player.color])}>
            {player.kind === 'bot' ? <Bot size={20} color={gold} /> : <AppText variant="title">{player.name.trim().charAt(0).toUpperCase() || '?'}</AppText>}
            <AvatarPhoto userId={photoIdFor(player)} />
          </View>
          <Animated.View key={`${game.turn}-${game.actionCount}`} entering={enter.fade()} className="flex-1">
            <AppText variant="fancySmall" tone="heading" numberOfLines={1}>
              {isMyTurn && myColor !== undefined ? 'Your Turn' : `${player.name}'s Turn`}
            </AppText>
            <AppText variant="caption" tone="soft" numberOfLines={2}>
              {turnHint(game, controller, isMyTurn, myColor, activeHint)}
            </AppText>
          </Animated.View>
          <View className="opacity-40">
            <Dice value={game.lastRoll?.value ?? 6} size={22} />
          </View>
          <Laurel mirrored />
          {bannerMoment && (
            <MomentBanner
              key={bannerMoment.key}
              moment={bannerMoment.moment}
              onDone={() => setBannerMoment((shown) => (shown?.key === bannerMoment.key ? null : shown))}
            />
          )}
        </View>

        <View className="w-full flex-row items-center justify-between px-1">
          <View className="flex-row gap-2">
            <SquareIconButton icon={Smile} label="Send an emoji" onPress={() => setEmojiOpen((open) => !open)} />
            <SquareIconButton icon={Info} label="How to play" onPress={() => setPanel('rules')} />
          </View>
          <DiceButton
            value={controller.pendingRoll ?? game.lastRoll?.value ?? 6}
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
  
        {panel === 'hint' && (
          <Overlay>
            <Lightbulb size={36} color={gold} fill={gold} fillOpacity={0.35} strokeWidth={2} />
            <AppText variant="h2" tone="heading" align="center">
              Need a Hint?
            </AppText>
            {hintReady ? (
              <>
                <AppText variant="body" tone="soft" align="center">
                  See the best move for your roll of {game.dice}.
                </AppText>
                <View className="flex-row items-center gap-1.5">
                  <RewardArt kind="coin" size={26} />
                  <AppText variant="h3" tone="gold">
                    {formatCount(nextHintCost)} coins
                  </AppText>
                </View>
                <AppText variant="caption" tone="muted" align="center">
                  {hintsThisMatch === 0 ? 'Each hint in this match costs more than the one before.' : `Hint ${hintsThisMatch + 1} this match. The next one will cost ${formatCount(hintCost(hintsThisMatch + 1))}.`}
                </AppText>
                <AppText variant="caption" tone={wallet.balance !== null && wallet.balance < nextHintCost ? 'error' : 'soft'} align="center">
                  {wallet.balance === null ? 'Checking your coins…' : `You have ${formatCount(wallet.balance)} coins.`}
                </AppText>
                {wallet.error && (
                  <AppText variant="caption" tone="error" align="center">
                    {wallet.error}
                  </AppText>
                )}
                <Button
                  label={`Show Best Move · ${formatCount(nextHintCost)}`}
                  size="md"
                  loading={wallet.busy}
                  disabled={wallet.busy || wallet.balance === null || wallet.balance < nextHintCost}
                  onPress={buyHint}
                />
                <Button label="Not Now" size="md" variant="outline" disabled={wallet.busy} onPress={() => setPanel(null)} />
              </>
            ) : (
              <>
                <AppText variant="body" tone="soft" align="center">
                  {isMyTurn && game.phase === 'roll'
                    ? 'Roll the dice first. A hint then shows the best move for your roll.'
                    : 'Hints work on your turn, after you roll, when you have more than one move to pick from.'}
                </AppText>
                <AppText variant="caption" tone="muted" align="center">
                  Next hint: {formatCount(nextHintCost)} coins. Each hint in a match costs more than the one before.
                </AppText>
                <Button label="Got It" size="md" onPress={() => setPanel(null)} />
              </>
            )}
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
        <LudoVictoryScreen key={game.startedAt} game={game} myColor={myColor} match={match} clock={clock} onExit={onExit} onRestart={onRestart} />
      )}
    </View>
  );
}


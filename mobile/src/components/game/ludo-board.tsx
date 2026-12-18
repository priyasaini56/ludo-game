import { memo, useEffect, useRef } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type AnimatableValue,
  type AnimationObject,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';

import { PAWN_ASPECT, PawnArt } from '@/components/shop/shop-art';
import { DesignFrame } from '@/components/game/board-frame-designs';
import { ROYAL_BOARD_VIEW, RoyalBoardDefs, RoyalBoardFace, useRoyalPalette } from '@/components/game/royal-board';
import { GRID_SIZE, HOME_COLUMNS, TRACK, YARD_ORIGINS, startCell, tokenCenter } from '@/game/ludo-board-geometry';
import { currentPlayer, HOME, isSafeCell, sameSide, stepsJustWalked, trackCell, YARD, type LudoGame, type TokenRef } from '@/game/ludo-rules';
import { useThemeColors } from '@/hooks/use-theme-color';
import { useAvatarUrl } from '@/services/avatar-service';
import { playSound, SOUND_LEAD_MS } from '@/services/game-sounds';
import { isStarter, type BoardItem, type PawnItem, type PawnStyle } from '@/services/shop-service';
import { duration, easing } from '@/theme/motion';
import { PLAYER_COLORS, type PlayerColor } from '@/types/game';
import { tapFeedback } from '@/utils/vibration-feedback';

const CELL = 10;
/** The furthest a token walks in one move (a roll of 6). */
const MAX_WALK = 6;
/** How high a walking token hops, as a share of a cell. */
const HOP_HEIGHT = 0.4;
/** Leaving the yard is one bigger, slower hop (as long as this many steps, this many cells high). */
const YARD_EXIT_STEPS = 2;
const YARD_EXIT_HOP = 1.2;
const VIEW = GRID_SIZE * CELL;
const YARD_SPOT_OFFSETS = [[2, 2], [2, 4], [4, 2], [4, 4]] as const;
/** Star cells on the shared track (safe cells that aren't a start cell). */
const STAR_CELLS = TRACK.flatMap((cell, index) => (isSafeCell(index) && index % 13 !== 0 ? [cell] : []));

export type Shades = Record<PlayerColor, readonly [light: string, base: string, dark: string]>;

export function usePlayerShades(): Shades {
  const [rl, r, rd, gl, g, gd, yl, y, yd, bl, b, bd] = useThemeColors([
    '--color-player-red-light', '--color-player-red', '--color-player-red-dark',
    '--color-player-green-light', '--color-player-green', '--color-player-green-dark',
    '--color-player-yellow-light', '--color-player-yellow', '--color-player-yellow-dark',
    '--color-player-blue-light', '--color-player-blue', '--color-player-blue-dark',
  ]);
  return { red: [rl, r, rd], green: [gl, g, gd], yellow: [yl, y, yd], blue: [bl, b, bd] };
}

function starPoints(row: number, col: number): string {
  const cx = (col + 0.5) * CELL;
  const cy = (row + 0.5) * CELL;
  return Array.from({ length: 10 }, (_, i) => {
    const radius = i % 2 === 0 ? 3.6 : 1.5;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    return `${cx + radius * Math.cos(angle)},${cy + radius * Math.sin(angle)}`;
  }).join(' ');
}

function BoardArt({ shades }: { shades: Shades }) {
  const [path, line, star, shine] = useThemeColors(['--color-board-path', '--color-board-line', '--color-text-muted', '--color-white']);
  const mid = VIEW / 2;
  const inner = { lo: 6 * CELL, hi: 9 * CELL };

  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${VIEW} ${VIEW}`}>
      <Defs>
        {PLAYER_COLORS.map((color) => (
          <LinearGradient key={color} id={`board-yard-${color}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={shades[color][0]} />
            <Stop offset="0.45" stopColor={shades[color][1]} />
            <Stop offset="1" stopColor={shades[color][2]} />
          </LinearGradient>
        ))}
      </Defs>
      <Rect width={VIEW} height={VIEW} fill={path} />

      {TRACK.map(([row, col]) => (
        <Rect key={`t-${row}-${col}`} x={col * CELL} y={row * CELL} width={CELL} height={CELL} fill={path} stroke={line} strokeWidth={0.5} />
      ))}
      {PLAYER_COLORS.map((color) => {
        const [startRow, startCol] = startCell(color);
        return (
          <G key={`lane-${color}`}>
            {HOME_COLUMNS[color].map(([row, col]) => (
              <Rect key={`${row}-${col}`} x={col * CELL} y={row * CELL} width={CELL} height={CELL} fill={shades[color][1]} stroke={line} strokeWidth={0.5} />
            ))}
            <Rect x={startCol * CELL} y={startRow * CELL} width={CELL} height={CELL} fill={shades[color][1]} stroke={line} strokeWidth={0.5} />
            <Polygon points={starPoints(startRow, startCol)} fill={shine} opacity={0.85} />
          </G>
        );
      })}
      {STAR_CELLS.map(([row, col]) => (
        <Polygon key={`s-${row}-${col}`} points={starPoints(row, col)} fill={star} />
      ))}

      {PLAYER_COLORS.map((color) => {
        const [row, col] = YARD_ORIGINS[color];
        const x = col * CELL;
        const y = row * CELL;
        return (
          <G key={`yard-${color}`}>
            <Rect x={x} y={y} width={6 * CELL} height={6 * CELL} fill={`url(#board-yard-${color})`} stroke={line} strokeWidth={0.5} />
            <Rect x={x + CELL * 0.9} y={y + CELL * 0.9} width={CELL * 4.2} height={CELL * 4.2} rx={5} fill={shades[color][2]} opacity={0.55} />
            <Rect x={x + CELL * 0.9} y={y + CELL * 0.9} width={CELL * 4.2} height={CELL * 4.2} rx={5} fill="none" stroke={shine} strokeWidth={0.8} opacity={0.5} />
            {YARD_SPOT_OFFSETS.map(([dr, dc]) => (
              <Circle key={`${dr}-${dc}`} cx={x + dc * CELL} cy={y + dr * CELL} r={CELL * 0.62} fill={shades[color][2]} stroke={shades[color][0]} strokeWidth={0.8} />
            ))}
          </G>
        );
      })}

      <Polygon points={`${inner.lo},${inner.lo} ${inner.lo},${inner.hi} ${mid},${mid}`} fill={shades.red[1]} />
      <Polygon points={`${inner.lo},${inner.lo} ${inner.hi},${inner.lo} ${mid},${mid}`} fill={shades.green[1]} />
      <Polygon points={`${inner.hi},${inner.lo} ${inner.hi},${inner.hi} ${mid},${mid}`} fill={shades.yellow[1]} />
      <Polygon points={`${inner.lo},${inner.hi} ${inner.hi},${inner.hi} ${mid},${mid}`} fill={shades.blue[1]} />
      <Rect x={inner.lo} y={inner.lo} width={3 * CELL} height={3 * CELL} fill="none" stroke={line} strokeWidth={0.6} />
    </Svg>
  );
}

/** Glossy side-on pawn drawn in a 20×26 box, its base at the bottom centre. */
export function PawnIcon({ color, shades, width }: { color: PlayerColor; shades: Shades; width: number }) {
  const [shine, ink] = useThemeColors(['--color-white', '--color-black']);
  const id = `pawn-${color}`;
  return (
    <Svg width={width} height={width * 1.3} viewBox="0 0 20 26">
      <Defs>
        <RadialGradient id={id} cx="35%" cy="25%" r="85%">
          <Stop offset="0" stopColor={shades[color][0]} />
          <Stop offset="0.5" stopColor={shades[color][1]} />
          <Stop offset="1" stopColor={shades[color][2]} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={10} cy={24.2} rx={8} ry={1.8} fill={ink} opacity={0.35} />
      <Path d="M2.5 23 C2.5 20.5 5 19.6 6 18.6 H14 C15 19.6 17.5 20.5 17.5 23 C17.5 24.4 2.5 24.4 2.5 23 Z" fill={`url(#${id})`} />
      <Path d="M6 18.6 C6.8 14 7.6 11.6 8 10 H12 C12.4 11.6 13.2 14 14 18.6 Z" fill={`url(#${id})`} />
      <Ellipse cx={10} cy={9.7} rx={3.8} ry={1.3} fill={`url(#${id})`} />
      <Circle cx={10} cy={5.6} r={4.4} fill={`url(#${id})`} />
      <Ellipse cx={8.4} cy={4} rx={1.5} ry={1} fill={shine} opacity={0.85} />
    </Svg>
  );
}

/** How a token is drawn: its height and art width as multiples of its width, and where its base sits (share of height). */
interface TokenShape {
  height: number;
  artWidth: number;
  anchor: number;
}

const CLASSIC_TOKEN: TokenShape = { height: 1.3, artWidth: 1, anchor: 0.78 };
const SKIN_TOKEN: TokenShape = { height: 1.55, artWidth: 1.55 / PAWN_ASPECT, anchor: 0.86 };
type TokenFx = 'flex' | 'party' | 'happy' | 'hype' | 'shiver' | 'dance';

function tokenFx(game: LudoGame, color: PlayerColor, tokenIndex: number, position: number): TokenFx | null {
  if (game.phase === 'finished') {
    const winner = game.players.find((player) => player.color === game.winner);
    const me = game.players.find((player) => player.color === color);
    return winner && me && sameSide(me, winner) ? 'dance' : null;
  }
  const move = game.lastMove;
  if (move && move.action === game.actionCount && move.color === color && move.tokenIndex === tokenIndex) {
    if (game.event?.type === 'capture') return 'flex';
    if (game.event?.type === 'home' || position === HOME) return 'party';
    const cell = trackCell(color, move.to);
    return cell !== null && isSafeCell(cell) ? 'happy' : null;
  }
  if (game.event?.type === 'three-sixes' && game.event.color === color) return 'shiver';
  if (game.phase === 'move' && game.dice === 6 && currentPlayer(game).color === color && position !== HOME) return 'hype';
  return null;
}

interface TokenProps {
  color: PlayerColor;
  /** The equipped pawn set, or null for the classic pawn. */
  pawnStyle: PawnStyle | null;
  /** Whose profile picture fills a Profile Pawns medallion; undefined keeps the drawn portrait. */
  photoUserId: string | undefined;
  /** A computer player's pawn: the Profile Pawns medallion shows a robot. */
  bot: boolean;
  tokenIndex: number;
  /** Position along the token's route (see ludo-rules); walking forward animates cell by cell. */
  position: number;
  /** When this token is captured, wait this long (the attacker walking over) before it flies home. */
  captureDelayMs: number;
  /** Its reaction to the latest action, and that action's number (so the same reaction can replay). */
  fx: TokenFx | null;
  fxKey: number;
  shades: Shades;
  /** Centre of the token's cell, in pixels. */
  x: number;
  y: number;
  cellSize: number;
  scale: number;
  movable: boolean;
  /** The paid hint's best move: this token wears a pulsing ring and a bulb. */
  hinted: boolean;
  onPress: () => void;
  label: string;
}

/** The ring and bulb marking the hinted token; pulses so it stands out from the other glowing tokens. */
function HintMarker({ cellSize, top }: { cellSize: number; top: number }) {
  const pulse = useSharedValue(0);
  useEffect(() => {
    pulse.set(withRepeat(withTiming(1, { duration: 700, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [pulse]);
  const ringStyle = useAnimatedStyle(() => ({ opacity: 0.55 + pulse.get() * 0.45, transform: [{ scale: 1.05 + pulse.get() * 0.3 }] }));
  const bulbStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -pulse.get() * cellSize * 0.12 }] }));
  const ring = cellSize * 1.05;
  return (
    <>
      <Animated.View
        pointerEvents="none"
        className="absolute self-center rounded-full border-[3px] border-player-green-light bg-gold-faint"
        style={[{ width: ring, height: ring, top: top - ring / 2 }, ringStyle]}
      />
      <Animated.View pointerEvents="none" className="absolute self-center" style={[{ top: -cellSize * 0.62 }, bulbStyle]}>
        <Text style={{ fontSize: cellSize * 0.5, lineHeight: cellSize * 0.62 }}>💡</Text>
      </Animated.View>
    </>
  );
}

/** Runs animations one after another (withSequence needs at least one). */
function inOrder<T extends AnimatableValue>(steps: AnimationObject<T>[] | T[]): T {
  return withSequence(...(steps as T[]));
}

function BoardToken({ color, pawnStyle, photoUserId, bot, tokenIndex, position, captureDelayMs, fx, fxKey, shades, x, y, cellSize, scale, movable, hinted, onPress, label }: TokenProps) {
  const shape = pawnStyle ? SKIN_TOKEN : CLASSIC_TOKEN;
  const photo = useAvatarUrl(pawnStyle === 'profile' ? photoUserId : undefined);
  const anchor = shape.anchor;
  const width = cellSize * 0.95 * scale;
  const height = width * shape.height;
  const left = useSharedValue(x - width / 2);
  const top = useSharedValue(y - height * anchor);
  const hop = useSharedValue(0);
  /** Reactions layered on top of the walk: a jump, a spin, squash & stretch, a side-to-side shake, an idle bob. */
  const jump = useSharedValue(0);
  const spin = useSharedValue(0);
  const squashX = useSharedValue(1);
  const squashY = useSharedValue(1);
  const shake = useSharedValue(0);
  const bob = useSharedValue(0);
  const previous = useRef(position);

  useEffect(() => {
    const from = previous.current;
    previous.current = position;
    const targetLeft = x - width / 2;
    const targetTop = y - height * anchor;
    const walked = from === YARD ? 0 : position - from;

    if (from === YARD && position !== YARD) {
      // Out of the yard: one big hop onto the start cell, with a pop as it leaves and a knock as it lands.
      const hopMs = duration.tokenStep * YARD_EXIT_STEPS;
      const glide = { duration: hopMs, easing: Easing.inOut(Easing.quad) };
      left.set(withTiming(targetLeft, glide));
      top.set(withTiming(targetTop, glide));
      hop.set(
        withSequence(
          withTiming(-cellSize * YARD_EXIT_HOP, { duration: hopMs / 2, easing: Easing.out(Easing.quad) }),
          withTiming(0, { duration: hopMs / 2, easing: Easing.in(Easing.quad) }),
        ),
      );
      playSound('out');
      const timers = [setTimeout(() => playSound('move'), hopMs - SOUND_LEAD_MS), setTimeout(tapFeedback, hopMs)];
      return () => timers.forEach(clearTimeout);
    }

    if (walked < 1 || walked > MAX_WALK) {
      const captured = position === YARD && from !== YARD;
      if (captured) {
        // Knocked out: a dizzy shake when the attacker lands, then it spins away home in an arc and pops back up.
        const flyMs = 560;
        const fly = { duration: flyMs, easing: Easing.inOut(Easing.cubic) };
        shake.set(withDelay(captureDelayMs, inOrder([4, -4, 3, -3, 0].map((dx) => withTiming(dx * (cellSize / 30), { duration: 40 })))));
        const launch = captureDelayMs + 200;
        left.set(withDelay(launch, withTiming(targetLeft, fly)));
        top.set(withDelay(launch, withTiming(targetTop, fly)));
        jump.set(withDelay(launch, withSequence(withTiming(-cellSize * 2.2, { duration: flyMs / 2, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: flyMs / 2, easing: Easing.in(Easing.quad) }))));
        spin.set(withDelay(launch, withSequence(withTiming(720, { duration: flyMs, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 0 }))));
        squashX.set(withDelay(launch, withSequence(withTiming(0.6, { duration: flyMs / 2 }), withSpring(1, { damping: 6, stiffness: 220 }))));
        squashY.set(withDelay(launch, withSequence(withTiming(0.6, { duration: flyMs / 2 }), withSpring(1, { damping: 6, stiffness: 220 }))));
        return;
      }
      // Placing or fanning out: glide straight there.
      const settle = { duration: duration.base, easing: easing.standard };
      left.set(withTiming(targetLeft, settle));
      top.set(withTiming(targetTop, settle));
      return;
    }

    // Walk cell by cell, hopping and ticking on every step; the last step lands on the fanned-out spot.
    const stops = Array.from({ length: walked }, (_, step) => {
      if (step === walked - 1) return { left: targetLeft, top: targetTop };
      const [row, col] = tokenCenter(color, from + step + 1, tokenIndex);
      return { left: col * cellSize - width / 2, top: row * cellSize - height * anchor };
    });
    const glide = { duration: duration.tokenStep, easing: Easing.inOut(Easing.quad) };
    const half = { duration: duration.tokenStep / 2 };
    left.set(inOrder(stops.map((stop) => withTiming(stop.left, glide))));
    top.set(inOrder(stops.map((stop) => withTiming(stop.top, glide))));
    hop.set(
      inOrder(
        stops.flatMap(() => [
          withTiming(-cellSize * HOP_HEIGHT, { ...half, easing: Easing.out(Easing.quad) }),
          withTiming(0, { ...half, easing: Easing.in(Easing.quad) }),
        ]),
      ),
    );
    // Stretch on the way up, squash on landing, then settle: cartoon-style bounce on every cell.
    const stretch = (up: number, land: number) =>
      inOrder(
        stops.flatMap(() => [
          withTiming(up, { duration: duration.tokenStep * 0.5 }),
          withTiming(land, { duration: duration.tokenStep * 0.3 }),
          withTiming(1, { duration: duration.tokenStep * 0.2 }),
        ]),
      );
    squashY.set(stretch(1.1, 0.84));
    squashX.set(stretch(0.92, 1.14));
    // The knock sound starts early so it is heard on the landing; the buzz is instant, so it fires on landing.
    const timers = stops.flatMap((_, step) => {
      const landing = (step + 1) * duration.tokenStep;
      return [setTimeout(() => playSound('move'), Math.max(0, landing - SOUND_LEAD_MS)), setTimeout(tapFeedback, landing)];
    });
    return () => timers.forEach(clearTimeout);
  }, [position, x, y, width, height, anchor, cellSize, color, tokenIndex, captureDelayMs, left, top, hop, jump, spin, squashX, squashY, shake]);

  // The reaction plays once the move has walked in (captureDelayMs is how long the walk takes).
  useEffect(() => {
    if (!fx) return;
    const wait = fx === 'hype' || fx === 'shiver' ? tokenIndex * 70 : captureDelayMs + 60;
    const up = (lift: number, ms: number) => [
      withTiming(-cellSize * lift, { duration: ms, easing: Easing.out(Easing.quad) }),
      withTiming(0, { duration: ms, easing: Easing.in(Easing.quad) }),
    ];
    const pulse = (to: number, ms: number) => withSequence(withTiming(to, { duration: ms }), withSpring(1, { damping: 5, stiffness: 240 }));
    switch (fx) {
      case 'flex':
        // Victory flex: big jump with a full spin and a puffed-up chest.
        jump.set(withDelay(wait, inOrder(up(1.1, 230))));
        spin.set(withDelay(wait, withSequence(withTiming(360, { duration: 460, easing: Easing.out(Easing.cubic) }), withTiming(0, { duration: 0 }))));
        squashX.set(withDelay(wait + 460, pulse(1.3, 120)));
        squashY.set(withDelay(wait + 460, pulse(1.3, 120)));
        break;
      case 'party':
        // Made it home: two happy jumps and a double twirl.
        jump.set(withDelay(wait, inOrder([...up(1, 200), ...up(0.7, 160)])));
        spin.set(withDelay(wait, withSequence(withTiming(720, { duration: 720, easing: Easing.inOut(Easing.quad) }), withTiming(0, { duration: 0 }))));
        break;
      case 'happy':
        // Safe on a star: a little hop and a cheeky side-to-side wiggle.
        jump.set(withDelay(wait, inOrder(up(0.35, 120))));
        spin.set(withDelay(wait, inOrder([14, -14, 10, -10, 0].map((deg) => withTiming(deg, { duration: 90 })))));
        break;
      case 'hype':
        // A 6! Every pawn of that player bounces, ready to go.
        jump.set(withDelay(wait, inOrder([...up(0.45, 130), ...up(0.3, 110)])));
        squashY.set(withDelay(wait, inOrder([withTiming(1.12, { duration: 130 }), withTiming(0.88, { duration: 110 }), withTiming(1.08, { duration: 110 }), withSpring(1, { damping: 6 })])));
        break;
      case 'shiver':
        // Three 6s: the pawns shiver in shock.
        shake.set(withDelay(wait, inOrder([2.5, -2.5, 2.5, -2.5, 2.5, -2.5, 2.5, -2.5, 0].map((dx) => withTiming(dx, { duration: 45 })))));
        squashY.set(withDelay(wait, pulse(0.85, 180)));
        break;
      case 'dance':
        // The winners dance until the game screen closes.
        jump.set(withDelay(wait, withRepeat(withSequence(...up(0.4, 180), withTiming(0, { duration: 160 })), -1)));
        spin.set(withDelay(wait, withRepeat(withSequence(withTiming(12, { duration: 260 }), withTiming(-12, { duration: 260 })), -1, true)));
        break;
    }
    return () => {
      if (fx === 'dance') {
        jump.set(withTiming(0, { duration: 150 }));
        spin.set(withTiming(0, { duration: 150 }));
      }
    };
  }, [fx, fxKey, tokenIndex, captureDelayMs, cellSize, jump, spin, squashX, squashY, shake]);

  // A pawn you can move bobs gently, saying "pick me!".
  useEffect(() => {
    if (!movable) {
      bob.set(withTiming(0, { duration: 120 }));
      return;
    }
    bob.set(withDelay(tokenIndex * 90, withRepeat(withSequence(withTiming(-cellSize * 0.14, { duration: 300, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 300, easing: Easing.in(Easing.quad) })), -1)));
  }, [movable, tokenIndex, cellSize, bob]);

  const style = useAnimatedStyle(() => ({
    left: left.get(),
    top: top.get(),
    transform: [
      { translateX: shake.get() },
      { translateY: hop.get() + jump.get() + bob.get() },
      { rotate: `${spin.get()}deg` },
      { scaleX: squashX.get() },
      { scaleY: squashY.get() },
    ],
  }));

  return (
    <Animated.View className="absolute" style={[{ width, height, zIndex: hinted ? 4 : movable ? 3 : 2, transformOrigin: ['50%', `${anchor * 100}%`, 0] }, style]}>
      {movable && (
        <View
          pointerEvents="none"
          className="absolute self-center rounded-full border-2 border-gold-light bg-gold-faint shadow-glow-gold"
          style={{ width: cellSize * 0.95, height: cellSize * 0.95, top: height * anchor - cellSize * 0.47 }}
        />
      )}
      {hinted && <HintMarker cellSize={cellSize} top={height * anchor} />}
      <Pressable
        onPress={onPress}
        disabled={!movable}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: !movable }}>
        {pawnStyle ? (
          <View className="items-center" style={{ width, height }}>
            <PawnArt color={color} style={pawnStyle} width={width * shape.artWidth} photo={photo} bot={bot} />
          </View>
        ) : (
          <PawnIcon color={color} shades={shades} width={width} />
        )}
      </Pressable>
    </Animated.View>
  );
}

export interface LudoBoardProps {
  game: LudoGame;
  size: number;
  /** Tokens that can move now (empty when it isn't this phone's move); in Multi-Color Mode, of either colour. */
  movableTokens: readonly TokenRef[];
  onMoveToken: (token: TokenRef) => void;
  /** The best move from a paid hint, marked on the board until it is played. */
  hintToken?: TokenRef | null;
  /** The player's equipped board and pawn set; pawns are dressed only for `pawnColors`. */
  skin?: {
    board: BoardItem;
    pawn: PawnItem;
    pawnColors: readonly PlayerColor[];
    /** Profile Pawns: whose picture each colour's medallion shows; colours left out keep the drawn portrait. */
    photos?: Partial<Record<PlayerColor, string>>;
    /** Profile Pawns: computer players' colours, whose medallions show a little robot. */
    bots?: readonly PlayerColor[];
  };
}

/** How thick the skin's frame is, in pixels. */
const FRAME = 9;

/** The skin's frame, glowing in the skin's colour; the board face sits inside it. Memoised: it only changes with the skin or size, not every move. */
const SkinFrame = memo(function SkinFrame({ board, size }: { board: BoardItem; size: number }) {
  const pal = useRoyalPalette(board);
  return (
    <View pointerEvents="none" className="absolute inset-0 rounded-input" style={{ boxShadow: `0 0 20px ${pal.glow}` }}>
      <Svg width={size} height={size}>
        <Defs>
          <RoyalBoardDefs pal={pal} />
        </Defs>
        <DesignFrame pal={pal} offset={0} size={size} width={FRAME} radius={12} />
      </Svg>
    </View>
  );
});

/** The skin's board face, the same one the shop shows. */
const SkinFace = memo(function SkinFace({ board }: { board: BoardItem }) {
  const pal = useRoyalPalette(board);
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${ROYAL_BOARD_VIEW} ${ROYAL_BOARD_VIEW}`}>
      <Defs>
        <RoyalBoardDefs pal={pal} />
      </Defs>
      <RoyalBoardFace pal={pal} />
    </Svg>
  );
});

export function LudoBoard({ game, size, movableTokens, onMoveToken, hintToken, skin }: LudoBoardProps) {
  const shades = usePlayerShades();
  // The free starter board keeps the original gold-rimmed look.
  const board = skin && !isStarter(skin.board) ? skin.board : null;
  const pawnStyle = skin && skin.pawn.style !== 'classic' ? skin.pawn.style : null;
  const inner = size - (board ? FRAME * 2 : 8);
  const cellSize = inner / GRID_SIZE;
  const captureDelayMs = stepsJustWalked(game) * duration.tokenStep;

  // Tokens sharing a cell are fanned out a little and drawn smaller so each stays tappable.
  const placed = game.players.flatMap((player) =>
    player.tokens.map((position, tokenIndex) => {
      const [row, col] = tokenCenter(player.color, position, tokenIndex);
      return { color: player.color, tokenIndex, position, row, col, key: `${row}:${col}` };
    }),
  );
  const groups = new Map<string, number>();
  const tokens = placed.map((token) => {
    const shared = placed.filter((other) => other.key === token.key);
    const slot = groups.get(token.key) ?? 0;
    groups.set(token.key, slot + 1);
    const spread = shared.length > 1 ? (slot - (shared.length - 1) / 2) * 0.28 : 0;
    return { ...token, x: (token.col + spread) * cellSize, y: token.row * cellSize, scale: shared.length > 1 ? 0.78 : 1 };
  });

  return (
    <View
      className={board ? 'rounded-input' : 'rounded-input bg-gradient-gold-rim p-1 shadow-glow-gold'}
      style={{ width: size, height: size, padding: board ? FRAME : undefined }}>
      {board && <SkinFrame board={board} size={size} />}
      <View className="rounded-sm" style={{ width: inner, height: inner }}>
        {board ? <SkinFace board={board} /> : <BoardArt shades={shades} />}
        {tokens.map(({ color, tokenIndex, position, x, y, scale }) => {
          const movable = movableTokens.some((token) => token.color === color && token.tokenIndex === tokenIndex);
          const hinted = movable && hintToken?.color === color && hintToken.tokenIndex === tokenIndex;
          return (
            <BoardToken
              key={`${color}-${tokenIndex}`}
              color={color}
              pawnStyle={pawnStyle && skin?.pawnColors.includes(color) ? pawnStyle : null}
              photoUserId={skin?.photos?.[color]}
              bot={skin?.bots?.includes(color) ?? false}
              tokenIndex={tokenIndex}
              position={position}
              captureDelayMs={captureDelayMs}
              fx={tokenFx(game, color, tokenIndex, position)}
              fxKey={game.actionCount}
              shades={shades}
              x={x}
              y={y}
              cellSize={cellSize}
              scale={scale}
              movable={movable}
              hinted={hinted}
              onPress={() => onMoveToken({ color, tokenIndex })}
              label={`${color} token ${tokenIndex + 1}${hinted ? ', best move' : movable ? ', can move' : ''}`}
            />
          );
        })}
      </View>
    </View>
  );
}

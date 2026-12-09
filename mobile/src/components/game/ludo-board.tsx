import { useEffect, useRef } from 'react';
import { Pressable, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type AnimatableValue,
  type AnimationObject,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';

import { GRID_SIZE, HOME_COLUMNS, TRACK, YARD_ORIGINS, startCell, tokenCenter } from '@/game/ludo-board-geometry';
import { isSafeCell, stepsJustWalked, YARD, type LudoGame } from '@/game/ludo-rules';
import { useThemeColors } from '@/hooks/use-theme-color';
import { playSound, SOUND_LEAD_MS } from '@/services/game-sounds';
import { duration, spring } from '@/theme/motion';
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

/** The printed board: yards, the cross-shaped track with home columns, safe stars and the centre triangles. */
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

interface TokenProps {
  color: PlayerColor;
  tokenIndex: number;
  /** Position along the token's route (see ludo-rules); walking forward animates cell by cell. */
  position: number;
  /** When this token is captured, wait this long (the attacker walking over) before it flies home. */
  captureDelayMs: number;
  shades: Shades;
  /** Centre of the token's cell, in pixels. */
  x: number;
  y: number;
  cellSize: number;
  scale: number;
  movable: boolean;
  onPress: () => void;
  label: string;
}

/** Runs animations one after another (withSequence needs at least one). */
function inOrder<T extends AnimatableValue>(steps: AnimationObject<T>[] | T[]): T {
  return withSequence(...(steps as T[]));
}

function BoardToken({ color, tokenIndex, position, captureDelayMs, shades, x, y, cellSize, scale, movable, onPress, label }: TokenProps) {
  const width = cellSize * 0.95 * scale;
  const height = width * 1.3;
  const left = useSharedValue(x - width / 2);
  const top = useSharedValue(y - height * 0.78);
  const hop = useSharedValue(0);
  const previous = useRef(position);

  useEffect(() => {
    const from = previous.current;
    previous.current = position;
    const targetLeft = x - width / 2;
    const targetTop = y - height * 0.78;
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
      // Placing, fanning out or being captured: glide straight there.
      const delay = position === YARD && from !== YARD ? captureDelayMs : 0;
      left.set(withDelay(delay, withSpring(targetLeft, spring.gentle)));
      top.set(withDelay(delay, withSpring(targetTop, spring.gentle)));
      return;
    }

    // Walk cell by cell, hopping and ticking on every step; the last step lands on the fanned-out spot.
    const stops = Array.from({ length: walked }, (_, step) => {
      if (step === walked - 1) return { left: targetLeft, top: targetTop };
      const [row, col] = tokenCenter(color, from + step + 1, tokenIndex);
      return { left: col * cellSize - width / 2, top: row * cellSize - height * 0.78 };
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
    // A knock and a light buzz as each hop lands. The sound is started early so it leaves the speaker on the
    // landing; the buzz is instant, so it fires on the landing itself.
    const timers = stops.flatMap((_, step) => {
      const landing = (step + 1) * duration.tokenStep;
      return [setTimeout(() => playSound('move'), Math.max(0, landing - SOUND_LEAD_MS)), setTimeout(tapFeedback, landing)];
    });
    return () => timers.forEach(clearTimeout);
  }, [position, x, y, width, height, cellSize, color, tokenIndex, captureDelayMs, left, top, hop]);

  const style = useAnimatedStyle(() => ({ left: left.get(), top: top.get(), transform: [{ translateY: hop.get() }] }));

  return (
    <Animated.View className="absolute" style={[{ width, height, zIndex: movable ? 3 : 2 }, style]}>
      {movable && (
        <View
          pointerEvents="none"
          className="absolute self-center rounded-full border-2 border-gold-light bg-gold-faint shadow-glow-gold"
          style={{ width: cellSize * 0.95, height: cellSize * 0.95, top: height * 0.78 - cellSize * 0.47 }}
        />
      )}
      <Pressable
        onPress={onPress}
        disabled={!movable}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: !movable }}>
        <PawnIcon color={color} shades={shades} width={width} />
      </Pressable>
    </Animated.View>
  );
}

export interface LudoBoardProps {
  game: LudoGame;
  size: number;
  /** Token indexes of the current player that can move now (empty when it isn't this phone's move). */
  movableTokens: readonly number[];
  onMoveToken: (tokenIndex: number) => void;
}

/** The playing board in a polished gold frame, with every token placed and the movable ones highlighted. */
export function LudoBoard({ game, size, movableTokens, onMoveToken }: LudoBoardProps) {
  const shades = usePlayerShades();
  const inner = size - 8;
  const cellSize = inner / GRID_SIZE;
  const mover = game.players[game.turn].color;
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
    <View className="rounded-input bg-gradient-gold-rim p-1 shadow-glow-gold" style={{ width: size, height: size }}>
      <View className="rounded-sm" style={{ width: inner, height: inner }}>
        <BoardArt shades={shades} />
        {tokens.map(({ color, tokenIndex, position, x, y, scale }) => {
          const movable = color === mover && movableTokens.includes(tokenIndex);
          return (
            <BoardToken
              key={`${color}-${tokenIndex}`}
              color={color}
              tokenIndex={tokenIndex}
              position={position}
              captureDelayMs={captureDelayMs}
              shades={shades}
              x={x}
              y={y}
              cellSize={cellSize}
              scale={scale}
              movable={movable}
              onPress={() => onMoveToken(tokenIndex)}
              label={`${color} token ${tokenIndex + 1}${movable ? ', can move' : ''}`}
            />
          );
        })}
      </View>
    </View>
  );
}

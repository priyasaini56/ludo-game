import { useEffect, useState, type ReactElement } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Polygon, RadialGradient, Stop } from 'react-native-svg';

import { Dice } from '@/components/game/dice';
import { useThemeColors } from '@/hooks/use-theme-color';
import { enter } from '@/theme/motion';
import type { DiceValue, PlayerColor } from '@/types/game';

const VIEW_WIDTH = 400;
const VIEW_HEIGHT = 236;

export const BOARD_STAGE_ASPECT = VIEW_HEIGHT / VIEW_WIDTH;

/** Board corners in perspective: the far edge is narrower than the near edge. */
interface BoardGeometry {
  farY: number;
  nearY: number;
  farLeft: number;
  farRight: number;
  nearLeft: number;
  nearRight: number;
}

const BOARD: BoardGeometry = { farY: 86, nearY: 182, farLeft: 112, farRight: 288, nearLeft: 44, nearRight: 356 };
const BOARD_THICKNESS = 10;
const GRID = 15;
const PEDESTAL = { cx: 200, cy: 168, rx: 198, ry: 46, depth: 22 } as const;

type Fill = PlayerColor | 'path';

/** Each arm of the cross belongs to the player who enters home through it. */
const ARM_OWNER = { top: 'yellow', right: 'green', bottom: 'red', left: 'blue' } as const;
/** Yards (6×6 corners) by their top-left grid cell. */
const YARDS: readonly { color: PlayerColor; col: number; row: number }[] = [
  { color: 'blue', col: 0, row: 0 },
  { color: 'yellow', col: 9, row: 0 },
  { color: 'red', col: 0, row: 9 },
  { color: 'green', col: 9, row: 9 },
];
/** Pawns stand in their yards; far ones are drawn first so near ones overlap them. */
const PAWNS: readonly { color: PlayerColor; col: number; row: number }[] = [
  { color: 'blue', col: 3, row: 2.6 },
  { color: 'yellow', col: 12, row: 2.6 },
  { color: 'red', col: 2.8, row: 12.2 },
  { color: 'green', col: 12.2, row: 12.2 },
];

interface Point {
  x: number;
  y: number;
}

interface Projector {
  /** Grid position (columns across, rows from the far edge) to view-box coordinates. */
  project: (col: number, row: number) => Point;
  quad: (col: number, row: number, cols?: number, rows?: number) => string;
}

function projectorFor(board: BoardGeometry): Projector {
  const project = (col: number, row: number): Point => {
    const u = col / GRID;
    const v = row / GRID;
    const left = board.farLeft + (board.nearLeft - board.farLeft) * v;
    const right = board.farRight + (board.nearRight - board.farRight) * v;
    return { x: left + (right - left) * u, y: board.farY + (board.nearY - board.farY) * v };
  };
  const quad = (col: number, row: number, cols = 1, rows = 1) =>
    [project(col, row), project(col + cols, row), project(col + cols, row + rows), project(col, row + rows)]
      .map(({ x, y }) => `${x},${y}`)
      .join(' ');
  return { project, quad };
}

/** Colour of a single cell on the cross-shaped track (null outside it). */
function trackCell(col: number, row: number): Fill | null {
  const inVertical = col >= 6 && col <= 8;
  const inHorizontal = row >= 6 && row <= 8;
  if (inVertical && inHorizontal) return null;
  if (inVertical && row < 6) return (col === 7 && row > 0) || (col === 8 && row === 1) ? ARM_OWNER.top : 'path';
  if (inVertical && row > 8) return (col === 7 && row < 14) || (col === 6 && row === 13) ? ARM_OWNER.bottom : 'path';
  if (inHorizontal && col < 6) return (row === 7 && col > 0) || (row === 6 && col === 1) ? ARM_OWNER.left : 'path';
  if (inHorizontal && col > 8) return (row === 7 && col < 14) || (row === 8 && col === 13) ? ARM_OWNER.right : 'path';
  return null;
}

/** Classic glossy Ludo pawn standing on (0, 0), about 54 units tall. */
function Pawn({ idPrefix, color, x, y, scale, ink, shine }: {
  idPrefix: string;
  color: PlayerColor;
  x: number;
  y: number;
  scale: number;
  ink: string;
  shine: string;
}) {
  const gradient = `url(#${idPrefix}-pawn-${color})`;
  return (
    <G transform={`translate(${x} ${y}) scale(${scale})`}>
      <Ellipse cx={0} cy={1} rx={17} ry={5} fill={ink} opacity={0.4} />
      <Path d="M-16 -3 C-16 -9 -11 -11 -9 -13 H9 C11 -11 16 -9 16 -3 C16 2 -16 2 -16 -3 Z" fill={gradient} />
      <Path d="M-9 -13 C-7 -24 -5 -31 -4 -35 H4 C5 -31 7 -24 9 -13 Z" fill={gradient} />
      <Ellipse cx={0} cy={-36} rx={8.5} ry={3} fill={gradient} />
      <Circle cx={0} cy={-45.5} r={9.5} fill={gradient} />
      <Ellipse cx={-3.4} cy={-49} rx={3.2} ry={2.2} fill={shine} opacity={0.85} />
      <Path d="M-5.5 -15 C-4.5 -22 -3.4 -28 -2.6 -32" stroke={shine} strokeWidth={1.6} strokeLinecap="round" opacity={0.45} fill="none" />
      <Ellipse cx={-8} cy={-6} rx={4} ry={1.6} fill={shine} opacity={0.35} />
    </G>
  );
}

/** The board stage's resting dice: every few seconds they hop, tumble and land on new faces. */
const IDLE_FIRST_ROLL_MS = 1200;
const IDLE_ROLL_EVERY_MS = 3200;
const IDLE_TUMBLE_MS = 520;
/** How often a tumbling die shows a new face. */
const TUMBLE_TICK_MS = 70;

function randomFace(): DiceValue {
  return (Math.floor(Math.random() * 6) + 1) as DiceValue;
}

/** Both dice's faces: steady between rolls, flickering while they tumble. */
function useIdleFaces(): readonly [DiceValue, DiceValue] {
  const [faces, setFaces] = useState<readonly [DiceValue, DiceValue]>([6, 3]);
  useEffect(() => {
    let ticker: ReturnType<typeof setInterval> | null = null;
    let settle: ReturnType<typeof setTimeout> | null = null;
    let repeat: ReturnType<typeof setInterval> | null = null;
    const stopTumble = () => {
      if (ticker) clearInterval(ticker);
      ticker = null;
    };
    const roll = () => {
      stopTumble();
      ticker = setInterval(() => setFaces([randomFace(), randomFace()]), TUMBLE_TICK_MS);
      settle = setTimeout(() => {
        stopTumble();
        setFaces([randomFace(), randomFace()]);
      }, IDLE_TUMBLE_MS);
    };
    const first = setTimeout(() => {
      roll();
      repeat = setInterval(roll, IDLE_ROLL_EVERY_MS);
    }, IDLE_FIRST_ROLL_MS);
    return () => {
      clearTimeout(first);
      if (repeat) clearInterval(repeat);
      if (settle) clearTimeout(settle);
      stopTumble();
    };
  }, []);
  return faces;
}

/** A four-point star, `size` from its centre to each tip, centred in a 2×size box. */
function StarShape({ size, color }: { size: number; color: string }) {
  const k = size * 0.27;
  return (
    <Svg width={size * 2} height={size * 2} viewBox={`${-size} ${-size} ${size * 2} ${size * 2}`}>
      <Path d={`M0 ${-size} L${k} ${-k} L${size} 0 L${k} ${k} L0 ${size} L${-k} ${k} L${-size} 0 L${-k} ${-k} Z`} fill={color} />
    </Svg>
  );
}

/** A little star beside a die that keeps twinkling. */
function DieTwinkle({ x, y, size, delay, color }: { x: number; y: number; size: number; delay: number; color: string }) {
  const glow = useSharedValue(0.2);
  useEffect(() => {
    glow.set(withDelay(delay, withRepeat(withSequence(withTiming(1, { duration: 650, easing: Easing.out(Easing.quad) }), withTiming(0.15, { duration: 950 })), -1)));
  }, [glow, delay]);
  const style = useAnimatedStyle(() => ({ opacity: glow.get(), transform: [{ scale: 0.5 + glow.get() * 0.6 }, { rotate: `${glow.get() * 45}deg` }] }));
  return (
    <Animated.View pointerEvents="none" className="absolute" style={[{ left: x - size, top: y - size }, style]}>
      <StarShape size={size} color={color} />
    </Animated.View>
  );
}

/** One of the tiny stars that burst out from under a die as it lands. */
function LandingSpark({ angle, reach, size, burst, color }: { angle: number; reach: number; size: number; burst: SharedValue<number>; color: string }) {
  const style = useAnimatedStyle(() => {
    const b = burst.get();
    return {
      opacity: b > 0 ? 1 - b : 0,
      transform: [{ translateX: Math.cos(angle) * reach * b }, { translateY: Math.sin(angle) * reach * b * 0.55 }, { scale: 1.1 - b * 0.6 }],
    };
  });
  return (
    <Animated.View pointerEvents="none" className="absolute" style={[{ left: -size, top: -size }, style]}>
      <StarShape size={size} color={color} />
    </Animated.View>
  );
}

const LANDING_SPARK_ANGLES = [-2.6, -0.5, 0.5, 2.6] as const;
const SHINE_MS = 620;
const RIPPLE_MS_IDLE = 560;

/** One resting die on the board, with its shadow; it hops and spins in step with the face changes. */
function BoardDie({ face, index, size, cx, cy }: { face: DiceValue; index: 0 | 1; size: number; cx: number; cy: number }) {
  const [white, goldPale] = useThemeColors(['--color-white', '--color-gold-pale']);
  const side = index === 0 ? -1 : 1;
  const base = side * 8;
  const lift = useSharedValue(0);
  const spin = useSharedValue(base);
  /** -1 before the glint crosses the face, 1 after it. */
  const shine = useSharedValue(-1);
  /** 0 to 1 as the landing ring and sparks spread out. */
  const landing = useSharedValue(0);
  useEffect(() => {
    const up = (to: number, ms: number) => withTiming(to, { duration: ms, easing: Easing.out(Easing.quad) });
    const down = (ms: number) => withTiming(0, { duration: ms, easing: Easing.in(Easing.quad) });
    const hopMs = 240 + 260 + 100 + 100;
    lift.set(
      withDelay(
        IDLE_FIRST_ROLL_MS,
        withRepeat(withSequence(up(1, 240), down(260), up(0.22, 100), down(100), withDelay(IDLE_ROLL_EVERY_MS - hopMs, withTiming(0, { duration: 0 }))), -1),
      ),
    );
    spin.set(
      withDelay(
        IDLE_FIRST_ROLL_MS,
        withRepeat(
          withSequence(
            withTiming(base + side * 360, { duration: hopMs, easing: Easing.out(Easing.cubic) }),
            withTiming(base, { duration: 0 }),
            withDelay(IDLE_ROLL_EVERY_MS - hopMs, withTiming(base, { duration: 0 })),
          ),
          -1,
        ),
      ),
    );
    // On landing: the ring and sparks spread out, then a glint sweeps across the face.
    const touchdown = IDLE_FIRST_ROLL_MS + 240 + 260;
    landing.set(
      withDelay(
        touchdown,
        withRepeat(
          withSequence(
            withTiming(1, { duration: RIPPLE_MS_IDLE, easing: Easing.out(Easing.quad) }),
            withTiming(0, { duration: 0 }),
            withDelay(IDLE_ROLL_EVERY_MS - RIPPLE_MS_IDLE, withTiming(0, { duration: 0 })),
          ),
          -1,
        ),
      ),
    );
    shine.set(
      withDelay(
        IDLE_FIRST_ROLL_MS + hopMs + index * 120,
        withRepeat(
          withSequence(
            withTiming(1, { duration: SHINE_MS, easing: Easing.inOut(Easing.quad) }),
            withTiming(-1, { duration: 0 }),
            withDelay(IDLE_ROLL_EVERY_MS - SHINE_MS, withTiming(-1, { duration: 0 })),
          ),
          -1,
        ),
      ),
    );
  }, [lift, spin, shine, landing, side, base, index]);
  const hop = size * 0.7;
  const shineStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shine.get() * size * 1.1 }, { rotate: '25deg' }] }));
  const ringStyle = useAnimatedStyle(() => ({
    opacity: landing.get() > 0 ? (1 - landing.get()) * 0.9 : 0,
    transform: [{ scale: 0.5 + landing.get() * 1.1 }],
  }));
  const dieStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -lift.get() * hop }, { rotate: `${spin.get()}deg` }, { scale: 1 + lift.get() * 0.12 }],
  }));
  const shadowStyle = useAnimatedStyle(() => ({
    opacity: 0.45 * (1 - lift.get() * 0.6),
    transform: [{ scaleX: 1 - lift.get() * 0.4 }, { scaleY: 1 - lift.get() * 0.4 }],
  }));
  const x = cx + side * size * 0.62;
  return (
    <>
      <Animated.View
        pointerEvents="none"
        className="absolute rounded-full bg-black"
        style={[{ left: x - size * 0.55, top: cy - size * 0.16, width: size * 1.1, height: size * 0.32 }, shadowStyle]}
      />
      {/* Landing: a thin ring and four tiny stars spreading out from under the die. */}
      <Animated.View pointerEvents="none" className="absolute" style={[{ left: x - size * 0.8, top: cy - size * 0.24, width: size * 1.6, height: size * 0.48 }, ringStyle]}>
        <Svg width="100%" height="100%" viewBox="0 0 160 48">
          <Ellipse cx={80} cy={24} rx={76} ry={20} stroke={goldPale} strokeWidth={3} fill="none" />
        </Svg>
      </Animated.View>
      <View pointerEvents="none" className="absolute" style={{ left: x, top: cy - size * 0.05 }}>
        {LANDING_SPARK_ANGLES.map((angle) => (
          <LandingSpark key={angle} angle={angle} reach={size * 0.95} size={size * 0.09} burst={landing} color={goldPale} />
        ))}
      </View>
      <Animated.View pointerEvents="none" className="absolute" style={[{ left: x - size / 2, top: cy - size * 1.02 }, dieStyle]}>
        <Dice value={face} size={size} />
        {/* A glint of light sweeping across the face, clipped to its rounded corners. */}
        <View className="absolute top-0 left-0 overflow-hidden" style={{ width: size, height: size, borderRadius: size * 0.24 }}>
          <Animated.View
            className="absolute"
            style={[{ left: size * 0.35, top: -size * 0.3, width: size * 0.28, height: size * 1.6, backgroundColor: white, opacity: 0.55 }, shineStyle]}
          />
        </View>
      </Animated.View>
      {/* Two little stars twinkling beside the die. */}
      <DieTwinkle x={x + side * size * 0.72} y={cy - size * 1.05} size={size * 0.13} delay={index * 500} color={white} />
      <DieTwinkle x={x - side * size * 0.15} y={cy - size * 1.35} size={size * 0.09} delay={800 + index * 500} color={goldPale} />
    </>
  );
}

/** A pair of dice resting on the middle of the board stage. */
function BoardDice({ width, cx, cy }: { width: number; cx: number; cy: number }) {
  const faces = useIdleFaces();
  const size = width * 0.1;
  return (
    <>
      {([0, 1] as const).map((index) => (
        <BoardDie key={index} index={index} face={faces[index]} size={size} cx={cx} cy={cy} />
      ))}
    </>
  );
}

function useBoardColors() {
  const [
    red, redLight, redDark, green, greenLight, greenDark, yellow, yellowLight, yellowDark, blue, blueLight, blueDark,
    path, line, goldPale, goldLight, gold, goldDark, goldDeep, stone, stoneDark, ink, shine,
  ] = useThemeColors([
    '--color-player-red', '--color-player-red-light', '--color-player-red-dark',
    '--color-player-green', '--color-player-green-light', '--color-player-green-dark',
    '--color-player-yellow', '--color-player-yellow-light', '--color-player-yellow-dark',
    '--color-player-blue', '--color-player-blue-light', '--color-player-blue-dark',
    '--color-board-path', '--color-board-line',
    '--color-gold-pale', '--color-gold-light', '--color-gold', '--color-gold-dark', '--color-gold-deep',
    '--color-pillar', '--color-night-deep', '--color-black', '--color-white',
  ]);
  const fills: Record<Fill, string> = { red, green, yellow, blue, path };
  const pawnShades: Record<PlayerColor, readonly [string, string, string]> = {
    red: [redLight, red, redDark],
    green: [greenLight, green, greenDark],
    yellow: [yellowLight, yellow, yellowDark],
    blue: [blueLight, blue, blueDark],
  };
  return { fills, pawnShades, line, goldPale, goldLight, gold, goldDark, goldDeep, stone, stoneDark, ink, shine };
}

type BoardColors = ReturnType<typeof useBoardColors>;

/**
 * Glossy radial gradients for the four pawns, named `<idPrefix>-pawn-<color>`.
 */
function PawnGradients({ idPrefix, shades, bright = false }: { idPrefix: string; shades: BoardColors['pawnShades']; bright?: boolean }) {
  return (
    <>
      {(Object.keys(shades) as PlayerColor[]).map((color) => (
        <RadialGradient key={color} id={`${idPrefix}-pawn-${color}`} cx="35%" cy="28%" r={bright ? '95%' : '80%'}>
          <Stop offset="0" stopColor={shades[color][0]} />
          <Stop offset={bright ? 0.6 : 0.45} stopColor={shades[color][1]} />
          <Stop offset="1" stopColor={shades[color][2]} />
        </RadialGradient>
      ))}
    </>
  );
}

/** A single bright glossy pawn, `size` points tall, for tiles and badges. */
export function GlossyPawn({ color, size }: { color: PlayerColor; size: number }) {
  const { pawnShades, ink, shine } = useBoardColors();
  const idPrefix = `glossy-${color}`;
  return (
    <Svg width={size * (44 / 62)} height={size} viewBox="-22 -58 44 62">
      <Defs>
        <PawnGradients idPrefix={idPrefix} shades={pawnShades} bright />
      </Defs>
      <Pawn idPrefix={idPrefix} color={color} x={0} y={0} scale={1} ink={ink} shine={shine} />
    </Svg>
  );
}

function BoardSurface({ projector, colors, rimWidth = 2 }: { projector: Projector; colors: BoardColors; rimWidth?: number }) {
  const { project, quad } = projector;
  const { fills, line, goldLight } = colors;
  const track: ReactElement[] = [];
  for (let row = 0; row < GRID; row++) {
    for (let col = 0; col < GRID; col++) {
      const fill = trackCell(col, row);
      if (fill) track.push(<Polygon key={`${col}-${row}`} points={quad(col, row)} fill={fills[fill]} stroke={line} strokeWidth={0.6} />);
    }
  }
  const center = project(7.5, 7.5);
  const corners = { tl: project(6, 6), tr: project(9, 6), br: project(9, 9), bl: project(6, 9) };
  const triangle = (a: Point, b: Point) => `${a.x},${a.y} ${b.x},${b.y} ${center.x},${center.y}`;

  return (
    <G>
      <Polygon points={quad(0, 0, GRID, GRID)} fill={fills.path} stroke={goldLight} strokeWidth={rimWidth} />
      {YARDS.map(({ color, col, row }) => (
        <G key={color}>
          <Polygon points={quad(col, row, 6, 6)} fill={fills[color]} stroke={line} strokeWidth={0.6} />
          <Polygon points={quad(col + 1, row + 1, 4, 4)} fill={fills.path} />
          {[[1, 1], [3, 1], [1, 3], [3, 3]].map(([dc, dr]) => (
            <Polygon key={`${dc}-${dr}`} points={quad(col + 1 + dc - 0.3, row + 1 + dr - 0.3, 0.6, 0.6)} fill={fills[color]} opacity={0.85} />
          ))}
        </G>
      ))}
      {track}
      <Polygon points={triangle(corners.tl, corners.tr)} fill={fills[ARM_OWNER.top]} />
      <Polygon points={triangle(corners.tr, corners.br)} fill={fills[ARM_OWNER.right]} />
      <Polygon points={triangle(corners.br, corners.bl)} fill={fills[ARM_OWNER.bottom]} />
      <Polygon points={triangle(corners.bl, corners.tl)} fill={fills[ARM_OWNER.left]} />
    </G>
  );
}

function Twinkle({ x, y, size = 6, color, opacity = 0.85 }: { x: number; y: number; size?: number; color: string; opacity?: number }) {
  const k = size * 0.27;
  return (
    <Path
      d={`M${x} ${y - size} L${x + k} ${y - k} L${x + size} ${y} L${x + k} ${y + k} L${x} ${y + size} L${x - k} ${y + k} L${x - size} ${y} L${x - k} ${y - k} Z`}
      fill={color}
      opacity={opacity}
    />
  );
}

export interface BoardStageProps {
  width: number;
  showDice?: boolean;
}

export function BoardStage({ width, showDice = true }: BoardStageProps) {
  const colors = useBoardColors();
  const { pawnShades, goldPale, goldLight, gold, goldDark, goldDeep, stone, stoneDark, ink, shine } = colors;
  const projector = projectorFor(BOARD);
  const { project } = projector;
  const near = { left: project(0, GRID), right: project(GRID, GRID) };
  const height = width * BOARD_STAGE_ASPECT;
  const unit = width / VIEW_WIDTH;
  const centre = project(GRID / 2, GRID / 2);

  return (
    <Animated.View entering={enter.fade(1)} style={{ width, height }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={height} viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}>
        <Defs>
          <LinearGradient id="stage-rim" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={goldLight} />
            <Stop offset="0.45" stopColor={gold} />
            <Stop offset="1" stopColor={goldDeep} />
          </LinearGradient>
          <LinearGradient id="stage-top" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={stoneDark} />
            <Stop offset="1" stopColor={stone} />
          </LinearGradient>
          <PawnGradients idPrefix="stage" shades={pawnShades} />
        </Defs>

        <Path
          d={`M${PEDESTAL.cx - PEDESTAL.rx} ${PEDESTAL.cy} V${PEDESTAL.cy + PEDESTAL.depth} A${PEDESTAL.rx} ${PEDESTAL.ry} 0 0 0 ${PEDESTAL.cx + PEDESTAL.rx} ${PEDESTAL.cy + PEDESTAL.depth} V${PEDESTAL.cy} Z`}
          fill="url(#stage-rim)"
        />
        <Path
          d={`M${PEDESTAL.cx - PEDESTAL.rx + 6} ${PEDESTAL.cy + PEDESTAL.depth * 0.55} A${PEDESTAL.rx - 6} ${PEDESTAL.ry} 0 0 0 ${PEDESTAL.cx + PEDESTAL.rx - 6} ${PEDESTAL.cy + PEDESTAL.depth * 0.55}`}
          stroke={goldDeep}
          strokeWidth={1.2}
          fill="none"
          opacity={0.6}
        />
        <Ellipse cx={PEDESTAL.cx} cy={PEDESTAL.cy} rx={PEDESTAL.rx} ry={PEDESTAL.ry} fill="url(#stage-top)" stroke={goldLight} strokeWidth={2.5} />
        <Ellipse cx={PEDESTAL.cx} cy={PEDESTAL.cy} rx={PEDESTAL.rx - 8} ry={PEDESTAL.ry - 6} fill="none" stroke={goldDark} strokeWidth={1} opacity={0.8} />

        <Polygon
          points={`${near.left.x},${near.left.y} ${near.right.x},${near.right.y} ${near.right.x},${near.right.y + BOARD_THICKNESS} ${near.left.x},${near.left.y + BOARD_THICKNESS}`}
          fill={goldDark}
        />
        <BoardSurface projector={projector} colors={colors} />

        {PAWNS.map(({ color, col, row }) => {
          const { x, y } = project(col, row);
          return <Pawn key={color} idPrefix="stage" color={color} x={x} y={y} scale={0.95 + 0.55 * (row / GRID)} ink={ink} shine={shine} />;
        })}

        {[[34, 60], [372, 74], [70, 126], [334, 132]].map(([x, y]) => (
          <Twinkle key={`${x}-${y}`} x={x} y={y} color={goldPale} />
        ))}
      </Svg>

      {/* Resting on the middle of the board, well clear of anything above the stage. */}
      {showDice && <BoardDice width={width} cx={centre.x * unit} cy={centre.y * unit} />}
    </Animated.View>
  );
}

const SPLASH_VIEW_HEIGHT = 292;
const SPLASH_BOARD: BoardGeometry = { farY: 66, nearY: 222, farLeft: 96, farRight: 304, nearLeft: 40, nearRight: 360 };
const SPLASH_PEDESTAL = { cx: 200, cy: 212, rx: 198, ry: 48, depth: 22 } as const;
export const SPLASH_ARENA_ASPECT = SPLASH_VIEW_HEIGHT / VIEW_WIDTH;

const AnimatedEllipse = Animated.createAnimatedComponent(Ellipse);

/** Pawns on the splash board: back ones first so the near ones overlap them; `order` is when each lands and hops. */
const SPLASH_PAWNS: readonly { color: PlayerColor; col: number; row: number; scale: number; order: number }[] = [
  { color: 'blue', col: 3, row: 3.4, scale: 1.3, order: 1 },
  { color: 'yellow', col: 12, row: 3.4, scale: 1.3, order: 2 },
  { color: 'red', col: 3, row: 12.4, scale: 1.55, order: 0 },
  { color: 'green', col: 12, row: 12.4, scale: 1.55, order: 3 },
];

/** Splash timeline (ms): the board rises, pawns drop in one by one, then two dice are thrown and rolled again. */
const ARENA_RISE_MS = 250;
const PAWN_DROP_START_MS = 650;
const PAWN_DROP_GAP_MS = 170;
const PAWN_DROP_MS = 520;
/** The throw onto the board, then a second roll that lands on double six just before the splash ends. */
const DICE_ROLLS: readonly { at: number; faces: readonly [DiceValue, DiceValue] }[] = [
  { at: 1350, faces: [3, 5] },
  { at: 2800, faces: [6, 6] },
];
const ROLL_MS = 900;
/** When, within each roll, the dice first touch the board (the throw falls from high; the re-roll hops up first). */
const FIRST_TOUCH_MS = [380, 560] as const;
const DICE_LANDINGS = [DICE_ROLLS[0].at + FIRST_TOUCH_MS[0], DICE_ROLLS[1].at + FIRST_TOUCH_MS[1]] as const;
/** When the dice land the pawns hop one after another, this far apart. */
const HOP_STAGGER_MS = 90;
const HOP_MS = 520;
const RIPPLE_MS = 600;

/** Approximate perimeter of an ellipse (Ramanujan), for dashes that run around it. */
function ellipsePerimeter(rx: number, ry: number): number {
  return Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
}

/** A streak of gold light racing round an ellipse, like a comet; drawn inside an SVG. */
function LightRing({ cx, cy, rx, ry, tilt = 0, color, width, periodMs, reverse = false, share = 0.22 }: {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  tilt?: number;
  color: string;
  width: number;
  periodMs: number;
  reverse?: boolean;
  /** How much of the ring the streak covers. */
  share?: number;
}) {
  const perimeter = ellipsePerimeter(rx, ry);
  const offset = useSharedValue(0);
  useEffect(() => {
    offset.set(withRepeat(withTiming(reverse ? perimeter : -perimeter, { duration: periodMs, easing: Easing.linear }), -1));
  }, [offset, perimeter, periodMs, reverse]);
  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: offset.get() }));
  return (
    <G transform={`rotate(${tilt} ${cx} ${cy})`}>
      <Ellipse cx={cx} cy={cy} rx={rx} ry={ry} stroke={color} strokeWidth={width * 0.35} fill="none" opacity={0.25} />
      <AnimatedEllipse
        cx={cx}
        cy={cy}
        rx={rx}
        ry={ry}
        stroke={color}
        strokeWidth={width}
        strokeLinecap="round"
        fill="none"
        strokeDasharray={[perimeter * share, perimeter * (1 - share)]}
        animatedProps={animatedProps}
      />
    </G>
  );
}

/**
 * The splash pawn, standing on (0, 0) in a 44×62 box: a wide base with a fine gold band, a rounded bell body,
 * a gold collar and a glossy round head.
 */
function RoyalPawn({ idPrefix, color, ink, shine, gold, goldDeep, goldPale }: {
  idPrefix: string;
  color: PlayerColor;
  ink: string;
  shine: string;
  gold: string;
  goldDeep: string;
  goldPale: string;
}) {
  const body = `url(#${idPrefix}-pawn-${color})`;
  return (
    <G>
      <Ellipse cx={0} cy={1.5} rx={17} ry={4.5} fill={ink} opacity={0.45} />
      {/* Base, with a gold band round its front. */}
      <Path d="M-18 -4 C-18 -10 -12 -12.5 -10 -13.5 H10 C12 -12.5 18 -10 18 -4 C18 2 -18 2 -18 -4 Z" fill={body} />
      <Path d="M-15.5 -8.5 A15.5 3.6 0 0 0 15.5 -8.5" stroke={gold} strokeWidth={1.5} fill="none" />
      {/* Bell-shaped body. */}
      <Path d="M-10.5 -13 C-9 -21 -6 -27 -5.2 -33 H5.2 C6 -27 9 -21 10.5 -13 Z" fill={body} />
      {/* Gold collar under the head. */}
      <Ellipse cx={0} cy={-33.5} rx={9.5} ry={3.2} fill={gold} stroke={goldDeep} strokeWidth={0.7} />
      <Ellipse cx={-2.5} cy={-34.4} rx={3.6} ry={0.9} fill={goldPale} opacity={0.9} />
      {/* Round glossy head. */}
      <Circle cx={0} cy={-44} r={10} fill={body} />
      <Ellipse cx={-3.6} cy={-48} rx={3.6} ry={2.4} fill={shine} opacity={0.9} />
      <Path d="M-6 -16 C-5 -22 -3.8 -27 -3 -31" stroke={shine} strokeWidth={1.6} strokeLinecap="round" opacity={0.45} fill="none" />
      <Ellipse cx={-9} cy={-6.5} rx={4.2} ry={1.6} fill={shine} opacity={0.35} />
    </G>
  );
}

/** One pawn that drops onto the board, then hops each time the dice land. */
function SplashPawn({ color, scale, order, left, top, unit, colors }: {
  color: PlayerColor;
  scale: number;
  order: number;
  left: number;
  top: number;
  unit: number;
  colors: BoardColors;
}) {
  const { pawnShades, gold, goldDeep, goldPale, ink, shine } = colors;
  const width = 44 * scale * unit;
  const height = 62 * scale * unit;
  const drop = useSharedValue(1);
  const hop = useSharedValue(0);
  const ripple = useSharedValue(0);
  useEffect(() => {
    const landAt = PAWN_DROP_START_MS + order * PAWN_DROP_GAP_MS;
    drop.set(withDelay(landAt, withTiming(0, { duration: PAWN_DROP_MS, easing: Easing.bounce })));
    ripple.set(withDelay(landAt + PAWN_DROP_MS * 0.45, withTiming(1, { duration: 700, easing: Easing.out(Easing.quad) })));
    // Each time the dice land, the pawns hop one after another, like a cheer.
    const hopOnce = () =>
      withSequence(withTiming(1, { duration: 200, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: HOP_MS - 200, easing: Easing.bounce }));
    const firstHop = DICE_LANDINGS[0] + order * HOP_STAGGER_MS;
    hop.set(withDelay(firstHop, withSequence(hopOnce(), withDelay(DICE_LANDINGS[1] - DICE_LANDINGS[0] - HOP_MS, hopOnce()))));
  }, [drop, hop, ripple, order]);
  const pawnStyle = useAnimatedStyle(() => ({
    opacity: drop.get() > 0.98 ? 0 : 1,
    transform: [
      { translateY: -drop.get() * height * 2.4 - hop.get() * height * 0.22 },
      // A little squash as it lands from a hop.
      { scaleY: 1 - Math.max(0, 0.08 - hop.get() * 0.4) * (hop.get() > 0 ? 1 : 0) },
    ],
  }));
  const rippleStyle = useAnimatedStyle(() => ({
    opacity: ripple.get() > 0 ? 1 - ripple.get() : 0,
    transform: [{ scale: 0.4 + ripple.get() * 1.4 }],
  }));
  const idPrefix = `splash-${color}`;
  return (
    <>
      <Animated.View pointerEvents="none" className="absolute" style={[{ left: left - width * 0.6, top: top - width * 0.18, width: width * 1.2, height: width * 0.36 }, rippleStyle]}>
        <Svg width="100%" height="100%" viewBox="0 0 120 36">
          <Ellipse cx={60} cy={18} rx={56} ry={15} stroke={goldPale} strokeWidth={3} fill="none" />
        </Svg>
      </Animated.View>
      <Animated.View pointerEvents="none" className="absolute" style={[{ left: left - width / 2, top: top - (58 / 62) * height, width, height }, pawnStyle]}>
        <Svg width={width} height={height} viewBox="-22 -58 44 62">
          <Defs>
            <PawnGradients idPrefix={idPrefix} shades={pawnShades} bright />
          </Defs>
          <RoyalPawn idPrefix={idPrefix} color={color} ink={ink} shine={shine} gold={gold} goldDeep={goldDeep} goldPale={goldPale} />
        </Svg>
      </Animated.View>
    </>
  );
}

/** A four-point sparkle that keeps fading in and out. */
function SplashTwinkle({ x, y, size, delay, color }: { x: number; y: number; size: number; delay: number; color: string }) {
  const glow = useSharedValue(0);
  useEffect(() => {
    glow.set(withDelay(delay, withRepeat(withSequence(withTiming(1, { duration: 700 }), withTiming(0.15, { duration: 900 })), -1)));
  }, [glow, delay]);
  const style = useAnimatedStyle(() => ({ opacity: glow.get(), transform: [{ scale: 0.6 + glow.get() * 0.5 }, { rotate: `${glow.get() * 45}deg` }] }));
  const k = size * 0.27;
  return (
    <Animated.View pointerEvents="none" className="absolute" style={[{ left: x - size, top: y - size, width: size * 2, height: size * 2 }, style]}>
      <Svg width={size * 2} height={size * 2} viewBox={`${-size} ${-size} ${size * 2} ${size * 2}`}>
        <Path d={`M0 ${-size} L${k} ${-k} L${size} 0 L${k} ${k} L0 ${size} L${-k} ${k} L${-size} 0 L${-k} ${-k} Z`} fill={color} />
      </Svg>
    </Animated.View>
  );
}

/** A die's face while it rolls: a new random face every tick, then the roll's result. */
function useTumblingFace(index: 0 | 1): DiceValue {
  const [face, setFace] = useState<DiceValue>(DICE_ROLLS[0].faces[index]);
  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    let ticker: ReturnType<typeof setInterval> | null = null;
    const stop = () => {
      if (ticker) clearInterval(ticker);
      ticker = null;
    };
    for (const roll of DICE_ROLLS) {
      timers.push(
        setTimeout(() => {
          stop();
          ticker = setInterval(() => setFace((Math.floor(Math.random() * 6) + 1) as DiceValue), TUMBLE_TICK_MS);
        }, roll.at),
      );
      timers.push(
        setTimeout(() => {
          stop();
          setFace(roll.faces[index]);
        }, roll.at + ROLL_MS * 0.8),
      );
    }
    return () => {
      timers.forEach(clearTimeout);
      stop();
    };
  }, [index]);
  return face;
}

/**
 * One of the two splash dice: thrown in from above, it tumbles, bounces twice and settles beside the other one;
 * later it hops up and rolls again. Its shadow on the board shrinks as it lifts, and a ring ripples where it lands.
 */
function SplashDie({ index, size, cx, cy, height, ringColor }: { index: 0 | 1; size: number; cx: number; cy: number; height: number; ringColor: string }) {
  const side = index === 0 ? -1 : 1;
  const face = useTumblingFace(index);
  /** 0 on the board, 1 high above the screen. */
  const lift = useSharedValue(1);
  const spin = useSharedValue(side * -280);
  /** Sideways offset, in die widths from the middle. */
  const slide = useSharedValue(side * 1.6);
  const ripple = useSharedValue(0);
  useEffect(() => {
    const [throwIn, reroll] = DICE_ROLLS;
    const gap = reroll.at - throwIn.at - ROLL_MS;
    const down = (ms: number) => withTiming(0, { duration: ms, easing: Easing.in(Easing.quad) });
    const up = (to: number, ms: number) => withTiming(to, { duration: ms, easing: Easing.out(Easing.quad) });
    lift.set(
      withDelay(
        throwIn.at,
        withSequence(
          // Falls in, then two bounces.
          down(380), up(0.28, 170), down(170), up(0.08, 90), down(90),
          // Hops up and rolls again: three bounces as it settles.
          withDelay(gap, withSequence(up(0.6, 260), down(300), up(0.15, 110), down(110), up(0.04, 60), down(60))),
        ),
      ),
    );
    const settle = { duration: ROLL_MS, easing: Easing.out(Easing.cubic) };
    spin.set(withDelay(throwIn.at, withSequence(withTiming(side * 10, settle), withDelay(gap, withTiming(side * 730, settle)))));
    slide.set(withDelay(throwIn.at, withTiming(side * 0.62, { duration: ROLL_MS * 0.9, easing: Easing.out(Easing.cubic) })));
    const [firstLanding, secondLanding] = DICE_LANDINGS;
    ripple.set(
      withSequence(
        withDelay(firstLanding, withTiming(1, { duration: RIPPLE_MS, easing: Easing.out(Easing.quad) })),
        withTiming(0, { duration: 0 }),
        withDelay(secondLanding - firstLanding - RIPPLE_MS, withTiming(1, { duration: RIPPLE_MS, easing: Easing.out(Easing.quad) })),
      ),
    );
  }, [lift, spin, slide, ripple, side]);

  const dieStyle = useAnimatedStyle(() => ({
    opacity: lift.get() > 0.98 ? 0 : 1,
    transform: [
      { translateX: slide.get() * size },
      { translateY: -lift.get() * height * 1.25 },
      { rotate: `${spin.get()}deg` },
      // A little bigger the higher it is, as if nearer the eye.
      { scale: 1 + lift.get() * 0.3 },
    ],
  }));
  const shadowStyle = useAnimatedStyle(() => ({
    opacity: lift.get() > 0.98 ? 0 : (1 - lift.get()) * 0.5,
    transform: [{ translateX: slide.get() * size }, { scaleX: 1 - lift.get() * 0.6 }, { scaleY: 1 - lift.get() * 0.6 }],
  }));
  const rippleStyle = useAnimatedStyle(() => ({
    opacity: ripple.get() > 0 ? 1 - ripple.get() : 0,
    transform: [{ translateX: slide.get() * size }, { scale: 0.5 + ripple.get() * 1.2 }],
  }));
  return (
    <>
      <Animated.View
        pointerEvents="none"
        className="absolute rounded-full bg-black"
        style={[{ left: cx - size * 0.55, top: cy - size * 0.16, width: size * 1.1, height: size * 0.32 }, shadowStyle]}
      />
      <Animated.View pointerEvents="none" className="absolute" style={[{ left: cx - size * 0.8, top: cy - size * 0.24, width: size * 1.6, height: size * 0.48 }, rippleStyle]}>
        <Svg width="100%" height="100%" viewBox="0 0 160 48">
          <Ellipse cx={80} cy={24} rx={76} ry={20} stroke={ringColor} strokeWidth={3} fill="none" />
        </Svg>
      </Animated.View>
      <Animated.View pointerEvents="none" className="absolute" style={[{ left: cx - size / 2, top: cy - size * 1.02 }, dieStyle]}>
        <Dice value={face} size={size} />
      </Animated.View>
    </>
  );
}

/**
 * The splash hero: a gold-rimmed board rises into place and four crowned pawns drop onto their corners one by
 * one. Then two dice are thrown onto the board, tumble and land, and roll once more to a double six; each
 * landing makes the pawns hop in turn. Streaks of gold light race round the board throughout.
 */
export function SplashArena({ width }: { width: number }) {
  const colors = useBoardColors();
  const { goldPale, goldLight, gold, goldDark, goldDeep, stone, stoneDark } = colors;
  const projector = projectorFor(SPLASH_BOARD);
  const { project } = projector;
  const near = { left: project(0, GRID), right: project(GRID, GRID) };
  const unit = width / VIEW_WIDTH;
  const height = width * SPLASH_ARENA_ASPECT;
  const dieSize = width * 0.1;
  const centre = project(GRID / 2, GRID / 2);

  const rise = useSharedValue(0);
  useEffect(() => {
    rise.set(withDelay(ARENA_RISE_MS, withTiming(1, { duration: 650, easing: Easing.out(Easing.cubic) })));
  }, [rise]);

  const boardStyle = useAnimatedStyle(() => ({ opacity: rise.get(), transform: [{ translateY: (1 - rise.get()) * height * 0.35 }] }));

  return (
    <View style={{ width, height }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[{ width, height }, boardStyle]}>
        <Svg width={width} height={height} viewBox={`0 0 ${VIEW_WIDTH} ${SPLASH_VIEW_HEIGHT}`}>
          <Defs>
            <LinearGradient id="splash-rim" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={goldLight} />
              <Stop offset="0.45" stopColor={gold} />
              <Stop offset="1" stopColor={goldDeep} />
            </LinearGradient>
            <LinearGradient id="splash-top" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={stoneDark} />
              <Stop offset="1" stopColor={stone} />
            </LinearGradient>
          </Defs>
          <Path
            d={`M${SPLASH_PEDESTAL.cx - SPLASH_PEDESTAL.rx} ${SPLASH_PEDESTAL.cy} V${SPLASH_PEDESTAL.cy + SPLASH_PEDESTAL.depth} A${SPLASH_PEDESTAL.rx} ${SPLASH_PEDESTAL.ry} 0 0 0 ${SPLASH_PEDESTAL.cx + SPLASH_PEDESTAL.rx} ${SPLASH_PEDESTAL.cy + SPLASH_PEDESTAL.depth} V${SPLASH_PEDESTAL.cy} Z`}
            fill="url(#splash-rim)"
          />
          <Ellipse cx={SPLASH_PEDESTAL.cx} cy={SPLASH_PEDESTAL.cy} rx={SPLASH_PEDESTAL.rx} ry={SPLASH_PEDESTAL.ry} fill="url(#splash-top)" stroke={goldLight} strokeWidth={2.5} />
          <Ellipse cx={SPLASH_PEDESTAL.cx} cy={SPLASH_PEDESTAL.cy} rx={SPLASH_PEDESTAL.rx - 8} ry={SPLASH_PEDESTAL.ry - 6} fill="none" stroke={goldDark} strokeWidth={1} opacity={0.8} />
          <Polygon
            points={`${near.left.x},${near.left.y} ${near.right.x},${near.right.y} ${near.right.x},${near.right.y + BOARD_THICKNESS} ${near.left.x},${near.left.y + BOARD_THICKNESS}`}
            fill={goldDark}
          />
          <BoardSurface projector={projector} colors={colors} />
          {/* Gold light racing round the board, two streaks going opposite ways. */}
          <LightRing cx={200} cy={148} rx={196} ry={84} color={goldLight} width={3} periodMs={2600} />
          <LightRing cx={200} cy={148} rx={184} ry={76} color={goldPale} width={2} periodMs={3400} reverse share={0.16} />
        </Svg>

        {SPLASH_PAWNS.map(({ color, col, row, scale, order }) => {
          const { x, y } = project(col, row);
          return <SplashPawn key={color} color={color} scale={scale} order={order} left={x * unit} top={y * unit} unit={unit} colors={colors} />;
        })}
      </Animated.View>

      {/* Two dice thrown onto the middle of the board. */}
      {([0, 1] as const).map((index) => (
        <SplashDie key={index} index={index} size={dieSize} cx={centre.x * unit} cy={centre.y * unit} height={height} ringColor={goldPale} />
      ))}

      {[
        [0.08, 0.3, 6, 0],
        [0.92, 0.26, 7, 400],
        [0.2, 0.08, 5, 800],
        [0.8, 0.1, 5, 1200],
        [0.5, 0.95, 6, 600],
        [0.04, 0.75, 5, 1000],
        [0.96, 0.72, 5, 200],
      ].map(([x, y, size, delay]) => (
        <SplashTwinkle key={`${x}-${y}`} x={x * width} y={y * height} size={size * unit * 1.6} delay={delay} color={goldPale} />
      ))}
    </View>
  );
}

const HUDDLE_WIDTH = 220;
const HUDDLE_HEIGHT = 130;

/** Back pawns first so the front ones overlap them; red stands tallest in the middle. */
const HUDDLE: readonly { color: PlayerColor; x: number; y: number; scale: number }[] = [
  { color: 'blue', x: 66, y: 114, scale: 1.3 },
  { color: 'green', x: 156, y: 114, scale: 1.25 },
  { color: 'red', x: 96, y: 110, scale: 1.55 },
  { color: 'yellow', x: 126, y: 112, scale: 1.4 },
];

/** Four glossy pawns huddled in a soft burst of gold light, a die in front. */
export function PawnHuddle({ width = 176 }: { width?: number }) {
  const colors = useBoardColors();
  const { pawnShades, goldPale, goldLight, gold, ink, shine } = colors;
  const height = width * (HUDDLE_HEIGHT / HUDDLE_WIDTH);
  const scale = width / HUDDLE_WIDTH;
  const beams = [-62, -38, -16, 16, 38, 62];
  return (
    <View style={{ width, height }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={height} viewBox={`0 0 ${HUDDLE_WIDTH} ${HUDDLE_HEIGHT}`}>
        <Defs>
          <PawnGradients idPrefix="huddle" shades={pawnShades} bright />
          <RadialGradient id="huddle-glow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={shine} stopOpacity={1} />
            <Stop offset="0.25" stopColor={goldPale} stopOpacity={0.9} />
            <Stop offset="0.55" stopColor={goldLight} stopOpacity={0.4} />
            <Stop offset="1" stopColor={gold} stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id="huddle-beam" x1="0" y1="1" x2="0" y2="0">
            <Stop offset="0" stopColor={goldPale} stopOpacity={0.6} />
            <Stop offset="1" stopColor={goldPale} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        {beams.map((angle) => (
          <Polygon key={angle} points="104,80 116,80 126,-20 94,-20" fill="url(#huddle-beam)" transform={`rotate(${angle} 110 80)`} />
        ))}
        <Ellipse cx={110} cy={74} rx={110} ry={62} fill="url(#huddle-glow)" />
        {HUDDLE.map(({ color, x, y, scale: s }) => (
          <Pawn key={color} idPrefix="huddle" color={color} x={x} y={y} scale={s} ink={ink} shine={shine} />
        ))}
        <Twinkle x={30} y={40} color={goldPale} size={5} />
        <Twinkle x={192} y={34} color={goldPale} size={4} />
      </Svg>
      {/* Raised clear of the ribbon that overlaps the foot of the art, so the die stays in view. */}
      <View className="absolute rotate-12" style={{ left: 98 * scale, bottom: 14 }}>
        <Dice value={5} size={Math.round(36 * scale)} />
      </View>
    </View>
  );
}

const TABLE_WIDTH = 400;
const TABLE_HEIGHT = 230;

export const ROOM_TABLE_ASPECT = TABLE_HEIGHT / TABLE_WIDTH;

/** A board edge-on at the foot of the screen, running off the bottom. */
const TABLE_BOARD: BoardGeometry = { farY: 150, nearY: 330, farLeft: 60, farRight: 340, nearLeft: -170, nearRight: 570 };

/** Two pawns on each side, leaving the middle for the dice. */
const TABLE_PAWNS: readonly { color: PlayerColor; x: number; y: number; scale: number }[] = [
  { color: 'red', x: 62, y: 178, scale: 1.45 },
  { color: 'yellow', x: 346, y: 180, scale: 1.4 },
  { color: 'blue', x: 104, y: 210, scale: 1.55 },
  { color: 'green', x: 304, y: 208, scale: 1.45 },
];

/** Gold frame sweeping down from the sides into the board, with pawns and dice on it. */
export function RoomTable({ width }: { width: number }) {
  const colors = useBoardColors();
  const { pawnShades, goldPale, goldLight, gold, goldDeep, ink, shine } = colors;
  const projector = projectorFor(TABLE_BOARD);
  const height = width * ROOM_TABLE_ASPECT;
  const diceSize = Math.round(width * 0.12);
  const frame = 'M-4 20 C30 60 20 130 120 142 H280 C380 130 370 60 404 20';

  return (
    <Animated.View entering={enter.fadeUp(3)} style={{ width, height }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={height} viewBox={`0 0 ${TABLE_WIDTH} ${TABLE_HEIGHT}`}>
        <Defs>
          <PawnGradients idPrefix="table" shades={pawnShades} />
          <RadialGradient id="table-glow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={goldLight} stopOpacity={0.65} />
            <Stop offset="0.5" stopColor={gold} stopOpacity={0.2} />
            <Stop offset="1" stopColor={gold} stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id="table-fade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={ink} stopOpacity={0.5} />
            <Stop offset="0.4" stopColor={ink} stopOpacity={0} />
          </LinearGradient>
        </Defs>

        <Ellipse cx={200} cy={150} rx={210} ry={70} fill="url(#table-glow)" />
        <G opacity={0.95}>
          <BoardSurface projector={projector} colors={colors} rimWidth={2.5} />
        </G>
        <Polygon points={projector.quad(0, 0, GRID, GRID)} fill="url(#table-fade)" />

        <Path d={frame} stroke={goldDeep} strokeWidth={7} fill="none" />
        <Path d={frame} stroke={gold} strokeWidth={4} fill="none" />
        <Path d={frame} stroke={goldPale} strokeWidth={1.2} fill="none" opacity={0.85} />
        <Ellipse cx={200} cy={142} rx={60} ry={3} fill={goldPale} opacity={0.7} />

        {TABLE_PAWNS.map(({ color, x, y, scale }) => (
          <Pawn key={color} idPrefix="table" color={color} x={x} y={y} scale={scale} ink={ink} shine={shine} />
        ))}

        {[[30, 120], [372, 116], [150, 128], [252, 126], [200, 222]].map(([x, y]) => (
          <Twinkle key={`${x}-${y}`} x={x} y={y} color={goldPale} size={5} />
        ))}
      </Svg>

      <View className="absolute flex-row items-end self-center" style={{ top: height * 0.62, gap: diceSize * 0.25 }}>
        <View className="-rotate-12">
          <Dice value={5} size={diceSize} />
        </View>
        <View className="rotate-12" style={{ marginBottom: diceSize * 0.15 }}>
          <Dice value={3} size={diceSize} />
        </View>
      </View>
    </Animated.View>
  );
}

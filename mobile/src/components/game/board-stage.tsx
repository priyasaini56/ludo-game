import type { ReactElement } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Polygon, RadialGradient, Stop } from 'react-native-svg';

import { Dice } from '@/components/game/dice';
import { useThemeColors } from '@/hooks/use-theme-color';
import { enter } from '@/theme/motion';
import type { PlayerColor } from '@/types/game';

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

/** One face of the die: an origin corner and two edge vectors, with pips at grid fractions. */
interface DieFace {
  origin: readonly [number, number];
  across: readonly [number, number];
  down: readonly [number, number];
  pips: readonly (readonly [number, number])[];
  fill: string;
}

const DIE_FRONT = { origin: [34, 50], across: [42, 5], down: [-3, 42] } as const;
const DIE_DEPTH = [15, -17] as const;
const ORBIT = { cx: 60, cy: 74, rx: 56, ry: 13, tilt: -10 } as const;

/** Drawn in a 120×120 box; shared by the board stage and the splash. */
function DieArt({ idPrefix }: { idPrefix: string }) {
  const [face, shade, side, pip, goldLight, goldPale] = useThemeColors([
    '--color-dice-face',
    '--color-dice-face-shade',
    '--color-dice-side',
    '--color-night-deep',
    '--color-gold-light',
    '--color-gold-pale',
  ]);
  const { origin, across, down } = DIE_FRONT;
  const frontRight: readonly [number, number] = [origin[0] + across[0], origin[1] + across[1]];
  const faces: DieFace[] = [
    { origin, across, down, pips: [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]], fill: face },
    { origin, across, down: DIE_DEPTH, pips: [[0.3, 0.5], [0.7, 0.5]], fill: shade },
    { origin: frontRight, across: DIE_DEPTH, down, pips: [[0.3, 0.2], [0.5, 0.5], [0.7, 0.8]], fill: side },
  ];
  const orbitTransform = `rotate(${ORBIT.tilt} ${ORBIT.cx} ${ORBIT.cy})`;
  // The ring's far half is drawn behind the die and its near half in front, so the die sits inside it.
  const farArc = `M${ORBIT.cx - ORBIT.rx} ${ORBIT.cy} A${ORBIT.rx} ${ORBIT.ry} 0 0 1 ${ORBIT.cx + ORBIT.rx} ${ORBIT.cy}`;
  const nearArc = `M${ORBIT.cx - ORBIT.rx} ${ORBIT.cy} A${ORBIT.rx} ${ORBIT.ry} 0 0 0 ${ORBIT.cx + ORBIT.rx} ${ORBIT.cy}`;

  return (
    <Svg width="100%" height="100%" viewBox="0 0 120 120">
      <Defs>
        <RadialGradient id={`${idPrefix}-glow`} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={goldLight} stopOpacity={0.8} />
          <Stop offset="0.5" stopColor={goldLight} stopOpacity={0.22} />
          <Stop offset="1" stopColor={goldLight} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={60} cy={62} r={58} fill={`url(#${idPrefix}-glow)`} />
      <Path d={farArc} transform={orbitTransform} stroke={goldLight} strokeWidth={1.8} fill="none" opacity={0.7} />
      {faces.map(({ origin: o, across: a, down: d, pips, fill }) => {
        const at = (u: number, v: number) => [o[0] + a[0] * u + d[0] * v, o[1] + a[1] * u + d[1] * v] as const;
        const corners = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)];
        return (
          <G key={`${o[0]}-${o[1]}-${d[1]}`}>
            <Polygon points={corners.map(([x, y]) => `${x},${y}`).join(' ')} fill={fill} stroke={fill} strokeWidth={5} strokeLinejoin="round" />
            {pips.map(([u, v]) => {
              const [x, y] = at(u, v);
              return <Ellipse key={`${u}-${v}`} cx={x} cy={y} rx={3.8} ry={3.6} fill={pip} />;
            })}
          </G>
        );
      })}
      <Path d={nearArc} transform={orbitTransform} stroke={goldPale} strokeWidth={2.2} fill="none" />
      <Path d="M8 62 C20 30 70 18 112 40" stroke={goldLight} strokeWidth={1.2} fill="none" strokeLinecap="round" opacity={0.6} />
      <Path d="M102 14 L104 21 L111 23 L104 25 L102 32 L100 25 L93 23 L100 21 Z" fill={goldPale} />
      <Path d="M16 26 L17.5 30.5 L22 32 L17.5 33.5 L16 38 L14.5 33.5 L10 32 L14.5 30.5 Z" fill={goldPale} opacity={0.85} />
      <Circle cx={96} cy={96} r={1.6} fill={goldPale} />
      <Circle cx={24} cy={98} r={1.3} fill={goldPale} opacity={0.8} />
    </Svg>
  );
}

export function GlowingDice({ size }: { size: number }) {
  return (
    <Animated.View entering={enter.fade(2)} style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <DieArt idPrefix="glowing-die" />
    </Animated.View>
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
  const diceSize = width * 0.25;

  return (
    <Animated.View entering={enter.fade(1)} style={{ width, height }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={height} viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}>
        <Defs>
          <RadialGradient id="stage-glow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={goldLight} stopOpacity={0.55} />
            <Stop offset="0.6" stopColor={gold} stopOpacity={0.12} />
            <Stop offset="1" stopColor={gold} stopOpacity={0} />
          </RadialGradient>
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

        <Ellipse cx={200} cy={130} rx={200} ry={110} fill="url(#stage-glow)" />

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

      {showDice && (
        <View className="absolute self-center" style={{ top: -diceSize * 0.22 }}>
          <GlowingDice size={diceSize} />
        </View>
      )}
    </Animated.View>
  );
}

const LINEUP_WIDTH = 400;
const LINEUP_HEIGHT = 250;

export const PAWN_LINEUP_ASPECT = LINEUP_HEIGHT / LINEUP_WIDTH;

/** A board seen from low down, running off the bottom of the screen, so the pawns tower over it. */
const LOW_BOARD: BoardGeometry = { farY: 120, nearY: 330, farLeft: 70, farRight: 330, nearLeft: -150, nearRight: 550 };

/** Pawns side by side across the front of the board: outer ones nearer and bigger. */
const LINEUP: readonly { color: PlayerColor; x: number; y: number; scale: number }[] = [
  { color: 'blue', x: 152, y: 150, scale: 1.55 },
  { color: 'yellow', x: 248, y: 150, scale: 1.55 },
  { color: 'red', x: 86, y: 196, scale: 2 },
  { color: 'green', x: 314, y: 196, scale: 2 },
];

export function PawnLineup({ width }: { width: number }) {
  const colors = useBoardColors();
  const { pawnShades, goldPale, goldLight, gold, ink, shine } = colors;
  const projector = projectorFor(LOW_BOARD);
  const height = width * PAWN_LINEUP_ASPECT;

  return (
    <Animated.View entering={enter.fadeUp(3)} style={{ width, height }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={height} viewBox={`0 0 ${LINEUP_WIDTH} ${LINEUP_HEIGHT}`}>
        <Defs>
          <PawnGradients idPrefix="lineup" shades={pawnShades} />
          <RadialGradient id="lineup-glow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={goldLight} stopOpacity={0.6} />
            <Stop offset="0.5" stopColor={gold} stopOpacity={0.18} />
            <Stop offset="1" stopColor={gold} stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id="lineup-beam" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={goldLight} stopOpacity={0} />
            <Stop offset="0.6" stopColor={goldLight} stopOpacity={0.35} />
            <Stop offset="1" stopColor={goldPale} stopOpacity={0.05} />
          </LinearGradient>
          <LinearGradient id="lineup-fade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={ink} stopOpacity={0.55} />
            <Stop offset="0.35" stopColor={ink} stopOpacity={0} />
          </LinearGradient>
        </Defs>

        <G opacity={0.92}>
          <BoardSurface projector={projector} colors={colors} rimWidth={2.5} />
        </G>
        {/* Darken the far edge so the board melts into the hall, then light the centre. */}
        <Polygon points={projector.quad(0, 0, GRID, GRID)} fill="url(#lineup-fade)" />
        <Ellipse cx={200} cy={150} rx={190} ry={80} fill="url(#lineup-glow)" />

        <Polygon points="180,0 220,0 300,250 100,250" fill="url(#lineup-beam)" />

        {/* Reflections first, so the pawns draw over them. */}
        {LINEUP.map(({ color, x, y, scale }) => (
          <G key={`reflection-${color}`} opacity={0.2} transform={`translate(0 ${y * 2 + 4}) scale(1 -1)`}>
            <Pawn idPrefix="lineup" color={color} x={x} y={y} scale={scale} ink={ink} shine={shine} />
          </G>
        ))}
        {LINEUP.map(({ color, x, y, scale }) => (
          <Pawn key={color} idPrefix="lineup" color={color} x={x} y={y} scale={scale} ink={ink} shine={shine} />
        ))}

        {[[26, 120], [380, 110], [200, 128], [120, 236], [292, 240]].map(([x, y]) => (
          <Twinkle key={`${x}-${y}`} x={x} y={y} color={goldPale} size={5} />
        ))}
      </Svg>
    </Animated.View>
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

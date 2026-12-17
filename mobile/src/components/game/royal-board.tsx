import { useId, type ReactNode } from 'react';
import { Circle, ClipPath, Ellipse, G, Line, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';

import { TrackDecor, YardPlate } from '@/components/game/board-face-designs';
import { HOME_COLUMNS, TRACK, YARD_ORIGINS, startCell } from '@/game/ludo-board-geometry';
import { isSafeCell } from '@/game/ludo-rules';
import { useThemeColors, type ColorToken } from '@/hooks/use-theme-color';
import type { BoardEmblem, BoardItem, BoardMetal, BoardPattern } from '@/services/shop-service';
import { PLAYER_COLORS, type PlayerColor } from '@/types/game';

/** The board face is drawn on a 15×15 grid of 10-unit cells: a 150-unit square. */
const CELL = 10;
export const ROYAL_BOARD_VIEW = 15 * CELL;
const YARD = 6 * CELL;
/** Star cells on the shared track (safe cells that aren't a start cell). */
const STAR_CELLS = TRACK.flatMap((cell, index) => (isSafeCell(index) && index % 13 !== 0 ? [cell] : []));
const TOKEN_SPOTS = [
  [2, 2],
  [2, 4],
  [4, 2],
  [4, 4],
] as const;

const METAL_TOKENS: Record<BoardMetal, readonly [pale: ColorToken, light: ColorToken, mid: ColorToken, dark: ColorToken]> = {
  gold: ['--color-gold-pale', '--color-gold-light', '--color-gold', '--color-gold-dark'],
  silver: ['--color-white', '--color-silver-light', '--color-silver', '--color-silver-dark'],
  bronze: ['--color-gold-pale', '--color-bronze-light', '--color-bronze', '--color-bronze-dark'],
};

const PLAYER_TOKENS: Record<PlayerColor, readonly [ColorToken, ColorToken, ColorToken]> = {
  red: ['--color-player-red-light', '--color-player-red', '--color-player-red-dark'],
  green: ['--color-player-green-light', '--color-player-green', '--color-player-green-dark'],
  yellow: ['--color-player-yellow-light', '--color-player-yellow', '--color-player-yellow-dark'],
  blue: ['--color-player-blue-light', '--color-player-blue', '--color-player-blue-dark'],
};

/** Extra colours the board designs and their shop scenery paint with. */
const DESIGN_TOKENS = {
  goldLight: '--color-gold-light',
} as const satisfies Record<string, ColorToken>;
const DESIGN_KEYS = Object.keys(DESIGN_TOKENS) as (keyof typeof DESIGN_TOKENS)[];
export type DesignColors = Record<keyof typeof DESIGN_TOKENS, string>;

export interface RoyalPalette {
  id: string;
  item: BoardItem;
  rimLight: string;
  rimDark: string;
  metal: readonly [pale: string, light: string, mid: string, dark: string];
  stud: string;
  path: string;
  line: string;
  glow: string;
  white: string;
  night: string;
  shades: Record<PlayerColor, readonly [light: string, base: string, dark: string]>;
  /** Fixed colours for the design's ornaments. */
  c: DesignColors;
  /** url(#…) fills for the shared gradients. */
  trimFill: string;
  rimFill: string;
}

/** Resolves a board skin's colours; pass the result to RoyalBoardDefs once per <Svg>. */
export function useRoyalPalette(item: BoardItem): RoyalPalette {
  const id = `royal-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const [rimLight, rimDark, stud, path, line, glow, white, night, ...rest] = useThemeColors([
    ...item.rim,
    item.stud,
    item.path,
    item.line,
    item.glow,
    '--color-white',
    '--color-night-deep',
    ...METAL_TOKENS[item.metal],
    ...PLAYER_COLORS.flatMap((color) => PLAYER_TOKENS[color]),
    ...DESIGN_KEYS.map((key) => DESIGN_TOKENS[key]),
  ]);
  const metal = [rest[0], rest[1], rest[2], rest[3]] as const;
  const players = rest.slice(4, 4 + PLAYER_COLORS.length * 3);
  const extras = rest.slice(4 + PLAYER_COLORS.length * 3);
  const c = Object.fromEntries(DESIGN_KEYS.map((key, i) => [key, extras[i]])) as DesignColors;
  const shades = Object.fromEntries(PLAYER_COLORS.map((color, i) => [color, [players[i * 3], players[i * 3 + 1], players[i * 3 + 2]] as const])) as RoyalPalette['shades'];
  return { id, item, rimLight, rimDark, metal, stud, path, line, glow, white, night, shades, c, trimFill: `url(#${id}-trim)`, rimFill: `url(#${id}-rim)` };
}

/** Gradients and clip paths the board and frame share; render inside <Defs>. */
export function RoyalBoardDefs({ pal }: { pal: RoyalPalette }) {
  const { id, metal, shades, item } = pal;
  return (
    <>
      <LinearGradient id={`${id}-trim`} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={metal[0]} />
        <Stop offset="0.35" stopColor={metal[1]} />
        <Stop offset="0.7" stopColor={metal[2]} />
        <Stop offset="1" stopColor={metal[3]} />
      </LinearGradient>
      <LinearGradient id={`${id}-rim`} x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0" stopColor={pal.rimLight} />
        <Stop offset="0.3" stopColor={pal.rimDark} />
        <Stop offset="0.55" stopColor={pal.rimLight} />
        <Stop offset="1" stopColor={pal.rimDark} />
      </LinearGradient>
      {PLAYER_COLORS.map((color) => {
        const [light, base, dark] = shades[color];
        const [row, col] = YARD_ORIGINS[color];
        return (
          <G key={color}>
            {item.finish === 'lacquer' ? (
              <LinearGradient id={`${id}-yard-${color}`} x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor={base} />
                <Stop offset="0.55" stopColor={dark} />
                <Stop offset="1" stopColor={dark} />
              </LinearGradient>
            ) : (
              <RadialGradient id={`${id}-yard-${color}`} cx="50%" cy="50%" r={item.finish === 'jewel' ? '75%' : '65%'}>
                <Stop offset="0" stopColor={light} />
                <Stop offset="0.5" stopColor={base} />
                <Stop offset="1" stopColor={dark} />
              </RadialGradient>
            )}
            <ClipPath id={`${id}-clip-${color}`}>
              <Rect x={col * CELL} y={row * CELL} width={YARD} height={YARD} />
            </ClipPath>
          </G>
        );
      })}
    </>
  );
}

function starPoints(cx: number, cy: number, outer: number, inner: number, points: number, turn = -Math.PI / 2): string {
  return Array.from({ length: points * 2 }, (_, i) => {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = (Math.PI * i) / points + turn;
    return `${cx + Math.cos(angle) * radius},${cy + Math.sin(angle) * radius}`;
  }).join(' ');
}

const range = (from: number, to: number, step: number) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);

/** The inlay worked into a home base, drawn in its 60-unit square (clipped by the caller). */
function PatternInlay({ pattern, ink }: { pattern: BoardPattern; ink: string }) {
  const thin = { stroke: ink, strokeWidth: 0.6, fill: 'none' };
  switch (pattern) {
    case 'none':
      return null;
    case 'damask':
      return (
        <G>
          {range(7.5, 60, 15).flatMap((x) =>
            range(7.5, 60, 15).map((y) => (
              <G key={`${x}-${y}`}>
                {[
                  [0, -2.4],
                  [2.4, 0],
                  [0, 2.4],
                  [-2.4, 0],
                ].map(([dx, dy]) => (
                  <Circle key={`${dx}-${dy}`} cx={x + dx} cy={y + dy} r={2} {...thin} />
                ))}
                <Circle cx={x} cy={y} r={0.8} fill={ink} />
              </G>
            )),
          )}
        </G>
      );
    case 'lattice':
      return (
        <G>
          {range(-60, 60, 8).map((k) => (
            <G key={k}>
              <Line x1={k} y1={0} x2={k + 60} y2={60} {...thin} />
              <Line x1={k + 60} y1={0} x2={k} y2={60} {...thin} />
            </G>
          ))}
        </G>
      );
    case 'blossom':
      return (
        <G>
          {range(6, 60, 12).flatMap((x, i) =>
            range(6 + (i % 2) * 6, 60, 12).map((y) => (
              <G key={`${x}-${y}`}>
                {[0, 72, 144, 216, 288].map((angle) => (
                  <Circle key={angle} cx={x + Math.sin((angle * Math.PI) / 180) * 1.7} cy={y - Math.cos((angle * Math.PI) / 180) * 1.7} r={1.2} fill={ink} />
                ))}
              </G>
            )),
          )}
        </G>
      );
    case 'stars':
      return (
        <G>
          {range(5, 60, 10).flatMap((x, i) =>
            range(5 + (i % 2) * 5, 60, 10).map((y, j) => <Polygon key={`${x}-${y}`} points={starPoints(x, y, (i + j) % 3 === 0 ? 2.4 : 1.4, 0.45, 4)} fill={ink} />),
          )}
        </G>
      );
    case 'rays':
      return (
        <G>
          {Array.from({ length: 32 }, (_, i) => {
            const angle = (i / 32) * Math.PI * 2;
            return <Line key={i} x1={30} y1={30} x2={30 + Math.cos(angle) * 44} y2={30 + Math.sin(angle) * 44} stroke={ink} strokeWidth={i % 2 === 0 ? 1 : 0.45} />;
          })}
        </G>
      );
    case 'scales':
      return (
        <G>
          {range(0, 66, 6).flatMap((y, row) =>
            range(row % 2 === 0 ? 0 : -4, 64, 8).map((x) => <Path key={`${x}-${y}`} d={`M${x} ${y} A4 4 0 0 0 ${x + 8} ${y}`} {...thin} />),
          )}
        </G>
      );
    case 'laurel':
      return (
        <G>
          <Circle cx={30} cy={30} r={26} {...thin} />
          {Array.from({ length: 24 }, (_, i) => {
            const angle = (i / 24) * 360;
            return (
              <G key={angle} transform={`rotate(${angle} 30 30)`}>
                <Ellipse cx={30} cy={4.5} rx={1.3} ry={3} fill={ink} transform={`rotate(${i % 2 === 0 ? 30 : -30} 30 4.5)`} />
              </G>
            );
          })}
        </G>
      );
    case 'mandala':
      return (
        <G>
          {[8, 14, 22, 28].map((r) => (
            <Circle key={r} cx={30} cy={30} r={r} {...thin} />
          ))}
          {Array.from({ length: 16 }, (_, i) => (
            <Ellipse key={i} cx={30} cy={12} rx={2} ry={4.5} {...thin} transform={`rotate(${(i / 16) * 360} 30 30)`} />
          ))}
          {Array.from({ length: 8 }, (_, i) => (
            <Circle key={i} cx={30} cy={3.5} r={1.3} fill={ink} transform={`rotate(${(i / 8) * 360 + 22.5} 30 30)`} />
          ))}
        </G>
      );
    case 'frost':
      return (
        <G>
          {range(7.5, 60, 15).flatMap((x, i) =>
            range(7.5, 60, 15).map((y) => (
              <G key={`${x}-${y}`} transform={`rotate(${i * 15} ${x} ${y})`}>
                {[0, 60, 120].map((angle) => (
                  <Line key={angle} x1={x - 3.6} y1={y} x2={x + 3.6} y2={y} stroke={ink} strokeWidth={0.6} transform={`rotate(${angle} ${x} ${y})`} />
                ))}
                <Circle cx={x} cy={y} r={0.8} fill={ink} />
              </G>
            )),
          )}
        </G>
      );
    case 'chevron':
      return (
        <G>
          {range(3, 63, 7).map((y) => (
            <Path key={y} d={`M0 ${y} ${range(0, 60, 7.5).map((x, i) => `L${x} ${y + (i % 2 === 0 ? 0 : 3.5)}`).join(' ')}`} {...thin} />
          ))}
        </G>
      );
    case 'waves':
      return (
        <G>
          {range(3, 63, 6).map((y) => (
            <Path key={y} d={`M0 ${y} ${range(0, 60, 10).map((x) => `Q${x + 2.5} ${y - 2.4} ${x + 5} ${y} T${x + 10} ${y}`).join(' ')}`} {...thin} />
          ))}
        </G>
      );
    case 'planks':
      return (
        <G>
          {range(7.5, 60, 7.5).map((y, row) => (
            <G key={y}>
              <Line x1={0} y1={y} x2={60} y2={y} stroke={ink} strokeWidth={0.7} />
              {range(row % 2 === 0 ? 12 : 26, 60, 28).map((x) => (
                <Line key={x} x1={x} y1={y - 7.5} x2={x} y2={y} stroke={ink} strokeWidth={0.5} />
              ))}
            </G>
          ))}
        </G>
      );
    case 'checker':
      return (
        <G>
          {range(0, 54, 6).flatMap((x, i) =>
            range(0, 54, 6).map((y, j) => ((i + j) % 2 === 0 ? <Rect key={`${x}-${y}`} x={x + 0.6} y={y + 0.6} width={4.8} height={4.8} fill={ink} transform={`rotate(45 ${x + 3} ${y + 3})`} /> : null)),
          )}
        </G>
      );
  }
}

/** A crest drawn in a `size`-wide box centred on (cx, cy). */
export function Emblem({ kind, cx, cy, size, pal }: { kind: BoardEmblem; cx: number; cy: number; size: number; pal: RoyalPalette }) {
  const fill = pal.trimFill;
  const edge = { stroke: pal.metal[3], strokeWidth: 0.4, strokeLinejoin: 'round' as const };
  const line = { stroke: fill, strokeWidth: 1, fill: 'none', strokeLinecap: 'round' as const };
  let shape: ReactNode;
  switch (kind) {
    case 'none':
      return null;
    case 'crown':
      shape = (
        <G>
          <Path d="M1 8.6 L0.8 3 L3.3 5.4 L5 1.2 L6.7 5.4 L9.2 3 L9 8.6 Z" fill={fill} {...edge} />
          <Circle cx={5} cy={6.6} r={0.9} fill={pal.stud} />
        </G>
      );
      break;
    case 'gem':
      shape = (
        <G>
          <Polygon points="1,3.8 3.2,1 6.8,1 9,3.8 5,9.4" fill={pal.stud} stroke={pal.white} strokeWidth={0.4} />
          <Polygon points="1,3.8 9,3.8 5,9.4" fill={pal.white} opacity={0.25} />
          <Polygon points="3.2,1 5,3.8 6.8,1" fill={pal.white} opacity={0.55} />
        </G>
      );
      break;
    case 'lotus':
      shape = (
        <G>
          <Path d="M5 1 C6.6 3 6.6 5.6 5 7.8 C3.4 5.6 3.4 3 5 1 Z" fill={fill} {...edge} />
          <Path d="M5 7.8 C3.4 7 1.2 5.6 0.8 3.4 C2.8 3.6 4.4 5.2 5 7.8 Z" fill={fill} {...edge} />
          <Path d="M5 7.8 C6.6 7 8.8 5.6 9.2 3.4 C7.2 3.6 5.6 5.2 5 7.8 Z" fill={fill} {...edge} />
          <Path d="M1.6 8.8 H8.4" {...line} />
        </G>
      );
      break;
    case 'planet':
      shape = (
        <G>
          <Circle cx={5} cy={5} r={2.9} fill={fill} {...edge} />
          <Ellipse cx={5} cy={5} rx={4.8} ry={1.4} {...line} transform="rotate(-22 5 5)" />
          <Circle cx={4} cy={4} r={0.8} fill={pal.white} opacity={0.7} />
        </G>
      );
      break;
    case 'sun':
      shape = (
        <G>
          <Polygon points={starPoints(5, 5, 4.9, 2.9, 12)} fill={fill} {...edge} />
          <Circle cx={5} cy={5} r={2.2} fill={pal.stud} stroke={pal.metal[3]} strokeWidth={0.4} />
        </G>
      );
      break;
    case 'shield':
      shape = (
        <G>
          <Path d="M1.4 1.2 H8.6 V4.6 C8.6 7 6.8 8.4 5 9.2 C3.2 8.4 1.4 7 1.4 4.6 Z" fill={fill} {...edge} />
          <Path d="M5 2.2 V8 M2.6 4.4 H7.4" stroke={pal.stud} strokeWidth={1} />
        </G>
      );
      break;
    case 'fleur':
      shape = (
        <G>
          <Path d="M5 0.6 C6.5 2.2 6.5 4.6 5 6.2 C3.5 4.6 3.5 2.2 5 0.6 Z" fill={fill} {...edge} />
          <Path d="M4.8 6 C3.8 3.6 0.6 3.4 0.7 5.6 C0.8 7 2.4 7.4 3.2 6.4 C3.6 6.2 4.2 6.1 4.8 6 Z" fill={fill} {...edge} />
          <Path d="M5.2 6 C6.2 3.6 9.4 3.4 9.3 5.6 C9.2 7 7.6 7.4 6.8 6.4 C6.4 6.2 5.8 6.1 5.2 6 Z" fill={fill} {...edge} />
          <Rect x={2.6} y={6.3} width={4.8} height={1} rx={0.3} fill={fill} />
          <Path d="M4.3 7.3 L5 9.4 L5.7 7.3 Z" fill={fill} />
        </G>
      );
      break;
    case 'flame':
      shape = (
        <G>
          <Path d="M5 0.6 C7.8 3.4 8.6 5.8 7.4 7.8 C6.6 9.2 3.4 9.2 2.6 7.8 C1.4 5.8 2.2 3.4 5 0.6 Z" fill={fill} {...edge} />
          <Path d="M5 4 C6.2 5.4 6.4 6.6 5.8 7.6 C5.4 8.2 4.6 8.2 4.2 7.6 C3.6 6.6 3.8 5.4 5 4 Z" fill={pal.stud} />
        </G>
      );
      break;
    case 'snowflake':
      shape = (
        <G>
          {[0, 60, 120].map((angle) => (
            <G key={angle} transform={`rotate(${angle} 5 5)`}>
              <Line x1={5} y1={0.6} x2={5} y2={9.4} stroke={fill} strokeWidth={1} strokeLinecap="round" />
              <Path d="M3.8 1.8 L5 3 L6.2 1.8 M3.8 8.2 L5 7 L6.2 8.2" stroke={fill} strokeWidth={0.7} fill="none" />
            </G>
          ))}
          <Circle cx={5} cy={5} r={1} fill={pal.stud} />
        </G>
      );
      break;
    case 'leaf':
      shape = (
        <G>
          <Path d="M5 0.6 C8.6 2.8 8.8 6.6 5 9.4 C1.2 6.6 1.4 2.8 5 0.6 Z" fill={fill} {...edge} />
          <Path d="M5 2 V8.6 M5 4.4 L3.2 3.2 M5 4.4 L6.8 3.2 M5 6.4 L3.4 5.2 M5 6.4 L6.6 5.2" stroke={pal.metal[3]} strokeWidth={0.45} fill="none" />
        </G>
      );
      break;
    case 'anchor':
      shape = (
        <G>
          <Circle cx={5} cy={1.8} r={1.1} {...line} />
          <Path d="M5 2.9 V8.8 M3 4.2 H7 M1.4 6 Q1.8 8.8 5 8.8 Q8.2 8.8 8.6 6" {...line} />
        </G>
      );
      break;
    case 'compass':
      shape = (
        <G>
          <Circle cx={5} cy={5} r={4.3} {...line} strokeWidth={0.6} />
          <Polygon points={starPoints(5, 5, 4.6, 1.1, 4)} fill={fill} {...edge} />
          <Polygon points="5,0.4 5.9,5 5,5 " fill={pal.stud} />
        </G>
      );
      break;
    case 'star':
      shape = (
        <G>
          <Polygon points={starPoints(5, 5, 4.8, 2.4, 8)} fill={fill} {...edge} />
          <Circle cx={5} cy={5} r={1.3} fill={pal.stud} />
        </G>
      );
      break;
  }
  return <G transform={`translate(${cx - size / 2} ${cy - size / 2}) scale(${size / 10})`}>{shape}</G>;
}

function cellStar(row: number, col: number, outer: number): string {
  return starPoints((col + 0.5) * CELL, (row + 0.5) * CELL, outer, outer * 0.42, 5);
}

/**
 * The full board face (track, homes, centre) in a 150-unit square; tokens are drawn on top by the caller. `lite` leaves out fine texture that can't be seen in small thumbnails.
 */
export function RoyalBoardFace({ pal, lite = false }: { pal: RoyalPalette; lite?: boolean }) {
  const { id, item, shades, path, line, white, trimFill } = pal;
  const lo = 6 * CELL;
  const hi = 9 * CELL;
  const mid = ROYAL_BOARD_VIEW / 2;
  return (
    <G>
      <Rect width={ROYAL_BOARD_VIEW} height={ROYAL_BOARD_VIEW} fill={path} />
      {TRACK.map(([row, col]) => (
        <Rect key={`t-${row}-${col}`} x={col * CELL} y={row * CELL} width={CELL} height={CELL} fill={path} stroke={line} strokeWidth={0.5} />
      ))}
      {!lite && <TrackDecor pal={pal} />}
      {PLAYER_COLORS.map((color) => {
        const [startRow, startCol] = startCell(color);
        const [, base, dark] = shades[color];
        return (
          <G key={`lane-${color}`}>
            {[...HOME_COLUMNS[color], [startRow, startCol] as const].map(([row, col]) => (
              <G key={`${row}-${col}`}>
                <Rect x={col * CELL} y={row * CELL} width={CELL} height={CELL} fill={base} stroke={dark} strokeWidth={0.5} />
                <Rect x={col * CELL + 1} y={row * CELL + 1} width={CELL - 2} height={CELL * 0.35} rx={1} fill={white} opacity={0.18} />
              </G>
            ))}
            <Polygon points={cellStar(startRow, startCol, 3.6)} fill={white} stroke={pal.metal[3]} strokeWidth={0.4} />
          </G>
        );
      })}
      {STAR_CELLS.map(([row, col]) => (
        <Polygon key={`s-${row}-${col}`} points={cellStar(row, col, 3.6)} fill={trimFill} stroke={pal.metal[3]} strokeWidth={0.4} />
      ))}

      {PLAYER_COLORS.map((color) => {
        const [row, col] = YARD_ORIGINS[color];
        const x = col * CELL;
        const y = row * CELL;
        const [light, base, dark] = shades[color];
        return (
          <G key={`yard-${color}`}>
            <G clipPath={`url(#${id}-clip-${color})`}>
              <Rect x={x} y={y} width={YARD} height={YARD} fill={`url(#${id}-yard-${color})`} />
              {item.finish === 'jewel' && (
                <G>
                  <Polygon points={`${x},${y} ${x + YARD},${y} ${x + YARD / 2},${y + YARD / 2}`} fill={white} opacity={0.14} />
                  <Polygon points={`${x},${y} ${x},${y + YARD} ${x + YARD / 2},${y + YARD / 2}`} fill={white} opacity={0.06} />
                  <Polygon points={`${x + YARD},${y} ${x + YARD},${y + YARD} ${x + YARD / 2},${y + YARD / 2}`} fill={dark} opacity={0.25} />
                  <Polygon points={`${x},${y + YARD} ${x + YARD},${y + YARD} ${x + YARD / 2},${y + YARD / 2}`} fill={dark} opacity={0.35} />
                </G>
              )}
              {item.finish === 'lacquer' && <Polygon points={`${x},${y + YARD * 0.38} ${x + YARD * 0.38},${y} ${x + YARD * 0.56},${y} ${x},${y + YARD * 0.56}`} fill={white} opacity={0.16} />}
              {!lite && (
                <G transform={`translate(${x} ${y})`} opacity={0.38}>
                  <PatternInlay pattern={item.pattern} ink={light} />
                </G>
              )}
            </G>
            <Rect x={x} y={y} width={YARD} height={YARD} fill="none" stroke={dark} strokeWidth={0.6} />
            <Rect x={x + 3} y={y + 3} width={YARD - 6} height={YARD - 6} rx={3} fill="none" stroke={trimFill} strokeWidth={0.9} />
            <YardPlate pal={pal} x={x} y={y} dark={dark} />
            {[
              [0.9, 0.9],
              [5.1, 0.9],
              [0.9, 5.1],
              [5.1, 5.1],
            ].map(([dx, dy]) => (
              <Polygon key={`${dx}-${dy}`} points={starPoints(x + dx * CELL, y + dy * CELL, 2.2, 0.8, 4)} fill={trimFill} />
            ))}
            {TOKEN_SPOTS.map(([dr, dc]) => (
              <G key={`${dr}-${dc}`}>
                <Circle cx={x + dc * CELL} cy={y + dr * CELL} r={CELL * 0.64} fill={dark} stroke={trimFill} strokeWidth={0.9} />
                <Circle cx={x + dc * CELL} cy={y + dr * CELL} r={CELL * 0.44} fill={base} opacity={0.55} />
              </G>
            ))}
            {item.emblem !== 'none' && (
              <G>
                <Circle cx={x + 3 * CELL} cy={y + 3 * CELL} r={4.8} fill={dark} stroke={trimFill} strokeWidth={0.8} />
                <Emblem kind={item.emblem} cx={x + 3 * CELL} cy={y + 3 * CELL} size={6.6} pal={pal} />
              </G>
            )}
          </G>
        );
      })}

      <Polygon points={`${lo},${lo} ${lo},${hi} ${mid},${mid}`} fill={shades.red[1]} />
      <Polygon points={`${lo},${lo} ${hi},${lo} ${mid},${mid}`} fill={shades.green[1]} />
      <Polygon points={`${hi},${lo} ${hi},${hi} ${mid},${mid}`} fill={shades.yellow[1]} />
      <Polygon points={`${lo},${hi} ${hi},${hi} ${mid},${mid}`} fill={shades.blue[1]} />
      <Path d={`M${lo} ${lo} L${hi} ${hi} M${hi} ${lo} L${lo} ${hi}`} stroke={trimFill} strokeWidth={0.8} />
      <Rect x={lo} y={lo} width={3 * CELL} height={3 * CELL} fill="none" stroke={trimFill} strokeWidth={1.2} />
      {item.emblem !== 'none' && (
        <G>
          <Circle cx={mid} cy={mid} r={5.6} fill={pal.rimDark} stroke={trimFill} strokeWidth={1} />
          <Emblem kind={item.emblem} cx={mid} cy={mid} size={7.4} pal={pal} />
        </G>
      )}
    </G>
  );
}

/** A gem set in a metal bezel, with a glint. */
function Stud({ cx, cy, r, pal }: { cx: number; cy: number; r: number; pal: RoyalPalette }) {
  return (
    <G>
      <Circle cx={cx} cy={cy} r={r} fill={pal.trimFill} stroke={pal.metal[3]} strokeWidth={0.4} />
      <Circle cx={cx} cy={cy} r={r * 0.68} fill={pal.stud} />
      <Circle cx={cx - r * 0.25} cy={cy - r * 0.28} r={r * 0.24} fill={pal.white} opacity={0.85} />
    </G>
  );
}

/** The skin's square frame at (offset, offset): two-tone material, metal trim lines, gem studs and corner fittings, `width` thick. */
export function RoyalFrame({ pal, offset, size, width, radius }: { pal: RoyalPalette; offset: number; size: number; width: number; radius: number }) {
  const x = offset;
  const inset = (n: number) => ({ x: offset + n, y: offset + n, width: size - n * 2, height: size - n * 2 });
  const studR = Math.max(1.4, width * 0.3);
  const mid = x + size / 2;
  const far = x + size - width / 2;
  const near = x + width / 2;
  return (
    <G>
      <Rect {...inset(0)} rx={radius} fill={pal.rimFill} />
      <Rect {...inset(0)} rx={radius} fill="none" stroke={pal.trimFill} strokeWidth={Math.max(0.8, width * 0.12)} />
      <Rect {...inset(width * 0.32)} rx={Math.max(1, radius - width * 0.32)} fill="none" stroke={pal.metal[0]} strokeWidth={Math.max(0.4, width * 0.05)} opacity={0.55} />
      <Rect {...inset(width - Math.max(0.6, width * 0.1))} rx={2} fill="none" stroke={pal.trimFill} strokeWidth={Math.max(0.8, width * 0.14)} />
      {[
        [near, near],
        [far, near],
        [near, far],
        [far, far],
      ].map(([cx, cy]) => (
        <G key={`c-${cx}-${cy}`}>
          <Polygon points={starPoints(cx, cy, width * 0.62, width * 0.2, 4, 0)} fill={pal.trimFill} stroke={pal.metal[3]} strokeWidth={0.3} />
          <Stud cx={cx} cy={cy} r={studR * 0.85} pal={pal} />
        </G>
      ))}
      {[
        [mid, near],
        [mid, far],
        [near, mid],
        [far, mid],
      ].map(([cx, cy]) => (
        <Stud key={`m-${cx}-${cy}`} cx={cx} cy={cy} r={studR} pal={pal} />
      ))}
      {[0.27, 0.73].flatMap((t) => [
        [x + size * t, near],
        [x + size * t, far],
        [near, x + size * t],
        [far, x + size * t],
      ]).map(([cx, cy]) => (
        <Circle key={`d-${cx}-${cy}`} cx={cx} cy={cy} r={studR * 0.45} fill={pal.trimFill} />
      ))}
    </G>
  );
}

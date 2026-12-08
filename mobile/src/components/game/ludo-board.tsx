import Svg, { Polygon } from 'react-native-svg';

import { useThemeColors } from '@/hooks/use-theme-color';

/** Board height as a fraction of its width. */
export const BOARD_ASPECT = 0.46;
const ROWS = 4;
const COLUMNS = 8;
const TOP_INSET = 0.2;
const THICKNESS = 0.12;

type CellColor = 'red' | 'blue' | 'green' | 'yellow' | 'path';

function cellColor(row: number, column: number): CellColor {
  if (column < 2) return row < 2 ? 'red' : 'blue';
  if (column >= COLUMNS - 2) return row < 2 ? 'green' : 'yellow';
  if (row === 1) return column < COLUMNS / 2 ? 'red' : 'yellow';
  if (row === 2) return column < COLUMNS / 2 ? 'blue' : 'green';
  return 'path';
}

/** A Ludo board seen in perspective, used as the stage the mascots stand on. */
export function LudoBoard({ width }: { width: number }) {
  const [red, blue, green, yellow, path, edge, side] = useThemeColors([
    '--color-player-red',
    '--color-player-blue',
    '--color-player-green',
    '--color-player-yellow',
    '--color-board-path',
    '--color-board-edge',
    '--color-board-side',
  ]);
  const fills: Record<CellColor, string> = { red, blue, green, yellow, path };

  const height = width * BOARD_ASPECT;
  const topHeight = height * (1 - THICKNESS);
  const point = (u: number, v: number): string => {
    const left = width * TOP_INSET * (1 - v);
    const right = width - left;
    return `${left + (right - left) * u},${v * topHeight}`;
  };

  const cells = [];
  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) {
      const u0 = column / COLUMNS;
      const u1 = (column + 1) / COLUMNS;
      const v0 = row / ROWS;
      const v1 = (row + 1) / ROWS;
      cells.push(
        <Polygon
          key={`${row}-${column}`}
          points={`${point(u0, v0)} ${point(u1, v0)} ${point(u1, v1)} ${point(u0, v1)}`}
          fill={fills[cellColor(row, column)]}
          stroke={edge}
          strokeWidth={1.5}
        />,
      );
    }
  }

  return (
    <Svg width={width} height={height}>
      <Polygon points={`0,${topHeight} ${width},${topHeight} ${width},${height} 0,${height}`} fill={side} />
      <Polygon points={`${point(0, 0)} ${point(1, 0)} ${point(1, 1)} ${point(0, 1)}`} fill={edge} />
      {cells}
    </Svg>
  );
}

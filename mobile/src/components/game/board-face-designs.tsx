import { G, Rect } from 'react-native-svg';

import type { RoyalPalette } from '@/components/game/royal-board';
import { TRACK } from '@/game/ludo-board-geometry';

/** Matches royal-board: the face is a 15×15 grid of 10-unit cells. */
const CELL = 10;

/** Royal Classic's fine gold bevel on every track tile; the plain Classic board has none. */
export function TrackDecor({ pal }: { pal: RoyalPalette }) {
  if (pal.item.design !== 'royal') return null;
  return (
    <G>
      {TRACK.map(([row, col]) => (
        <Rect key={`${row}-${col}`} x={col * CELL + 1.2} y={row * CELL + 1.2} width={CELL - 2.4} height={CELL - 2.4} rx={0.8} fill="none" stroke={pal.metal[2]} strokeWidth={0.35} opacity={0.6} />
      ))}
    </G>
  );
}

/** The rounded plate the four tokens rest on in a home base; the token spots are drawn on top. */
export function YardPlate({ pal, x, y, dark }: { pal: RoyalPalette; x: number; y: number; dark: string }) {
  return (
    <G>
      <Rect x={x + CELL * 0.9} y={y + CELL * 0.9} width={CELL * 4.2} height={CELL * 4.2} rx={6} fill={dark} opacity={0.5} />
      <Rect x={x + CELL * 0.9} y={y + CELL * 0.9} width={CELL * 4.2} height={CELL * 4.2} rx={6} fill="none" stroke={pal.trimFill} strokeWidth={1.1} />
    </G>
  );
}

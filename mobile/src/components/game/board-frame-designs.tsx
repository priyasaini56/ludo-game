import { Circle, G } from 'react-native-svg';

import { Emblem, RoyalFrame, type RoyalPalette } from '@/components/game/royal-board';
import type { BoardEmblem } from '@/services/shop-service';

/** The ornament set at the middle of every side of the frame, per design. */
const SIDE_ORNAMENT: Partial<Record<RoyalPalette['item']['design'], BoardEmblem>> = {
  royal: 'crown',
};

/** The skin's jewelled frame at (offset, offset), `width` thick, with the design's ornament on each side. */
export function DesignFrame({ pal, offset, size, width, radius }: { pal: RoyalPalette; offset: number; size: number; width: number; radius: number }) {
  const ornament = SIDE_ORNAMENT[pal.item.design];
  const mid = offset + size / 2;
  const band = offset + width / 2;
  return (
    <G>
      <RoyalFrame pal={pal} offset={offset} size={size} width={width} radius={radius} />
      {ornament &&
        [0, 90, 180, 270].map((angle) => (
          <G key={angle} transform={`rotate(${angle} ${mid} ${mid})`}>
            <Circle cx={mid} cy={band} r={width * 0.5} fill={pal.rimDark} stroke={pal.trimFill} strokeWidth={width * 0.07} />
            <Emblem kind={ornament} cx={mid} cy={band} size={width * 0.8} pal={pal} />
          </G>
        ))}
    </G>
  );
}

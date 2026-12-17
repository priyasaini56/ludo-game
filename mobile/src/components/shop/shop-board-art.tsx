import Svg, { Defs, Ellipse, G, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { DesignFrame } from '@/components/game/board-frame-designs';
import { ROYAL_BOARD_VIEW, RoyalBoardDefs, RoyalBoardFace, useRoyalPalette } from '@/components/game/royal-board';
import { SceneryBack, SceneryFront } from '@/components/shop/shop-board-scenery';
import type { BoardItem } from '@/services/shop-service';

const VIEW_WIDTH = 120;
const VIEW_HEIGHT = 100;
export const BOARD_ART_ASPECT = VIEW_HEIGHT / VIEW_WIDTH;

/** The board is drawn flat in a 100×100 box, then squashed to look tilted back toward the viewer. */
const BOARD_X = 10;
const BOARD_Y = 20;
const TILT = 0.6;
const THICKNESS = 7;
const FRAME_SIZE = 94;
const FRAME_WIDTH = 8;
const FACE_INSET = 3 + FRAME_WIDTH;
const FACE_SIZE = FRAME_SIZE - FRAME_WIDTH * 2;

/** The skin's board, tilted on a gold-edged plinth in its own glow and set among its design's scenery; the same face and frame the match board uses. */
export function BoardArt({ item, width }: { item: BoardItem; width: number }) {
  const pal = useRoyalPalette(item);
  const { id } = pal;
  const frontY = BOARD_Y + 97 * TILT;
  return (
    <Svg width={width} height={width * BOARD_ART_ASPECT} viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}>
      <Defs>
        <RoyalBoardDefs pal={pal} />
        <RadialGradient id={`${id}-glow`} cx="50%" cy="52%" r="50%">
          <Stop offset="0.35" stopColor={pal.glow} stopOpacity={0.6} />
          <Stop offset="1" stopColor={pal.glow} stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id={`${id}-side`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={pal.rimDark} />
          <Stop offset="1" stopColor={pal.night} />
        </LinearGradient>
        <LinearGradient id={`${id}-plinth`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={pal.rimDark} />
          <Stop offset="1" stopColor={pal.night} />
        </LinearGradient>
      </Defs>

      <Ellipse cx={60} cy={50} rx={62} ry={46} fill={`url(#${id}-glow)`} />
      <SceneryBack pal={pal} />
      {/* A low plinth under the board, rimmed in the skin's metal. */}
      <Ellipse cx={60} cy={frontY + THICKNESS + 2} rx={56} ry={10} fill={`url(#${id}-plinth)`} stroke={pal.trimFill} strokeWidth={1.2} />
      <Ellipse cx={60} cy={frontY + THICKNESS + 2} rx={51} ry={7.6} fill="none" stroke={pal.metal[0]} strokeWidth={0.4} opacity={0.5} />

      {/* The frame's thickness: the same outline dropped a few units, shaded darker. */}
      <G transform={`translate(${BOARD_X} ${BOARD_Y + THICKNESS}) scale(1 ${TILT})`}>
        <Rect x={3} y={3} width={FRAME_SIZE} height={FRAME_SIZE} rx={9} fill={`url(#${id}-side)`} stroke={pal.trimFill} strokeWidth={1} />
      </G>
      <G transform={`translate(${BOARD_X} ${BOARD_Y}) scale(1 ${TILT})`}>
        <DesignFrame pal={pal} offset={3} size={FRAME_SIZE} width={FRAME_WIDTH} radius={9} />
        <G transform={`translate(${FACE_INSET} ${FACE_INSET}) scale(${FACE_SIZE / ROYAL_BOARD_VIEW})`}>
          <RoyalBoardFace pal={pal} lite={width < 180} />
        </G>
      </G>
      <SceneryFront pal={pal} />
    </Svg>
  );
}

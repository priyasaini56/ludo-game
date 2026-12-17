import { Circle, G, Path, Rect } from 'react-native-svg';

import type { RoyalPalette } from '@/components/game/royal-board';

/*
 * Set pieces around a board in the shop art's 120×100 box. The tilted board's top face runs from x 13 to 107, its back
 * edge at y ≈ 22 and its front edge at y ≈ 78; its plinth sits around y 87. "Back" pieces are drawn before the board
 * (so it hides their lower parts), "front" pieces after it.
 */


/** A glowing halo behind a light. */
function Glow({ x, y, r, color }: { x: number; y: number; r: number; color: string }) {
  return (
    <G>
      <Circle cx={x} cy={y} r={r} fill={color} opacity={0.16} />
      <Circle cx={x} cy={y} r={r * 0.55} fill={color} opacity={0.22} />
    </G>
  );
}

/** A metal post topped with an orb. */
function Finial({ x, y, r, pal }: { x: number; y: number; r: number; pal: RoyalPalette }) {
  return (
    <G>
      <Rect x={x - r * 0.35} y={y - r * 0.4} width={r * 0.7} height={r * 1.4} fill={pal.trimFill} stroke={pal.metal[3]} strokeWidth={0.3} />
      <Circle cx={x} cy={y - r} r={r} fill={pal.trimFill} stroke={pal.metal[3]} strokeWidth={0.35} />
      <Circle cx={x - r * 0.3} cy={y - r * 1.3} r={r * 0.3} fill={pal.white} opacity={0.75} />
    </G>
  );
}




/** Scenery standing behind the board. */
export function SceneryBack({ pal }: { pal: RoyalPalette }) {
  const { c, metal, trimFill, white } = pal;
  switch (pal.item.design) {
    case 'classic':
      return null;

    case 'royal':
      return (
        <G>
          <Glow x={60} y={12} r={20} color={c.goldLight} />
          <Path d="M41 24 L38 8 L48.5 15 L60 2.5 L71.5 15 L82 8 L79 24 Z" fill={trimFill} stroke={metal[3]} strokeWidth={0.6} strokeLinejoin="round" />
          <Path d="M41 24 L38 8 L48.5 15 L60 2.5 L60 24 Z" fill={white} opacity={0.12} />
          <Rect x={40} y={18.5} width={40} height={5} rx={1} fill={metal[3]} />
          {[48, 60, 72].map((x) => (
            <Circle key={x} cx={x} cy={21} r={1.5} fill={pal.stud} stroke={trimFill} strokeWidth={0.3} />
          ))}
          {[
            [38, 8],
            [60, 2.5],
            [82, 8],
          ].map(([x, y]) => (
            <Circle key={x} cx={x} cy={y} r={1.9} fill={trimFill} stroke={metal[3]} strokeWidth={0.4} />
          ))}
          <Circle cx={60} cy={12.5} r={2.6} fill={pal.stud} stroke={trimFill} strokeWidth={0.5} />
          <Circle cx={59.2} cy={11.7} r={0.8} fill={white} opacity={0.8} />
        </G>
      );

  }
}

/** Scenery standing in front of the board. */
export function SceneryFront({ pal }: { pal: RoyalPalette }) {
  switch (pal.item.design) {
    case 'classic':
      return null;

    case 'royal':
      return (
        <G>
          <Finial x={12.5} y={23} r={2} pal={pal} />
          <Finial x={107.5} y={23} r={2} pal={pal} />
          <Finial x={11.5} y={80} r={2.8} pal={pal} />
          <Finial x={108.5} y={80} r={2.8} pal={pal} />
        </G>
      );

  }
}

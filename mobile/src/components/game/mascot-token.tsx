import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Polygon, Stop } from 'react-native-svg';

import { useThemeColors } from '@/hooks/use-theme-color';
import type { PlayerColor } from '@/types/game';

export interface MascotTokenProps {
  color: PlayerColor;
  size?: number;
  /** Cartoon eyes and smile, for mascot use outside the board. */
  face?: boolean;
  crown?: boolean;
  /** Raised arms and a big open smile (implies a face). */
  cheer?: boolean;
}

const BODY_HEIGHT = 50;
const CROWN_HEIGHT = 14;

function Face({ eye, pupil, cheek, open }: { eye: string; pupil: string; cheek: string; open: boolean }) {
  return (
    <G>
      <Ellipse cx={16.2} cy={15.2} rx={2.7} ry={3.3} fill={eye} />
      <Ellipse cx={23.8} cy={15.2} rx={2.7} ry={3.3} fill={eye} />
      <Circle cx={16.8} cy={15.9} r={1.5} fill={pupil} />
      <Circle cx={24.4} cy={15.9} r={1.5} fill={pupil} />
      <Ellipse cx={13.2} cy={20} rx={1.9} ry={1.2} fill={cheek} />
      <Ellipse cx={26.8} cy={20} rx={1.9} ry={1.2} fill={cheek} />
      {open ? (
        <G>
          <Path d="M15.6 19.6 Q20 27.5 24.4 19.6 Z" fill={pupil} />
          <Ellipse cx={20} cy={23.2} rx={2.4} ry={1.3} fill={cheek} />
        </G>
      ) : (
        <Path d="M16.8 20.2 Q20 23.6 23.2 20.2" stroke={pupil} strokeWidth={1.5} strokeLinecap="round" fill="none" />
      )}
    </G>
  );
}

function Arms({ fill, shade }: { fill: string; shade: string }) {
  return (
    <G>
      {[
        { arm: 'M14 33 Q6 29 5 19', hand: { cx: 5, cy: 18 } },
        { arm: 'M26 33 Q34 29 35 19', hand: { cx: 35, cy: 18 } },
      ].map(({ arm, hand }) => (
        <G key={arm}>
          <Path d={arm} stroke={shade} strokeWidth={6.5} strokeLinecap="round" fill="none" />
          <Path d={arm} stroke={fill} strokeWidth={4} strokeLinecap="round" fill="none" />
          <Circle cx={hand.cx} cy={hand.cy} r={3.4} fill={fill} stroke={shade} strokeWidth={1.4} />
        </G>
      ))}
    </G>
  );
}

function Crown({ gold, goldDark, gem }: { gold: string; goldDark: string; gem: string }) {
  return (
    <G>
      <Polygon
        points="11,8 12.5,-4 17,2 20,-8 23,2 27.5,-4 29,8"
        fill={gold}
        stroke={goldDark}
        strokeWidth={1.2}
        strokeLinejoin="round"
      />
      <Circle cx={20} cy={3.5} r={1.8} fill={gem} />
      <Circle cx={12.5} cy={-4} r={1.3} fill={gold} />
      <Circle cx={20} cy={-8} r={1.4} fill={gold} />
      <Circle cx={27.5} cy={-4} r={1.3} fill={gold} />
    </G>
  );
}

/** Player pawn with glossy volume shading; optionally a mascot with a face and crown. */
export function MascotToken({ color, size = 36, face = false, crown = false, cheer = false }: MascotTokenProps) {
  const [fill, shade, shine, shadow, eye, pupil, cheek, gold, goldDark, gem] = useThemeColors([
    `--color-player-${color}`,
    `--color-player-${color}-dark`,
    '--color-highlight',
    '--color-shadow',
    '--color-face-eye',
    '--color-face-pupil',
    '--color-face-cheek',
    '--color-gold',
    '--color-gold-dark',
    '--color-ribbon',
  ]);
  const gradientId = `token-body-${color}`;
  const top = crown ? -CROWN_HEIGHT : 0;
  const viewHeight = BODY_HEIGHT - top;

  return (
    <Svg
      width={size}
      height={(size * viewHeight) / 40}
      viewBox={`0 ${top} 40 ${viewHeight}`}
      accessibilityRole="image"
      accessibilityLabel={`${color} token`}>
      <Defs>
        <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={fill} />
          <Stop offset="1" stopColor={shade} />
        </LinearGradient>
      </Defs>
      <Ellipse cx={20} cy={46} rx={14} ry={3.5} fill={shadow} />
      {cheer && <Arms fill={fill} shade={shade} />}
      <Path
        d="M7 43 C7 37 13 33 15.5 28 L24.5 28 C27 33 33 37 33 43 Z"
        fill={`url(#${gradientId})`}
        stroke={shade}
        strokeWidth={1.5}
      />
      <Ellipse cx={20} cy={28} rx={7.5} ry={2.6} fill={shade} />
      <Circle cx={20} cy={16.5} r={10.5} fill={`url(#${gradientId})`} stroke={shade} strokeWidth={1.5} />
      <Ellipse cx={15.5} cy={10.5} rx={3.6} ry={2.2} fill={shine} />
      <Path d="M11 41 C12 37 15 34.5 17 31.5" stroke={shine} strokeWidth={2} strokeLinecap="round" fill="none" />
      {(face || cheer) && <Face eye={eye} pupil={pupil} cheek={cheek} open={cheer} />}
      {crown && <Crown gold={gold} goldDark={goldDark} gem={gem} />}
    </Svg>
  );
}

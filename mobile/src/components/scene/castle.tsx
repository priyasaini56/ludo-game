import Svg, { Path, Polygon, Rect } from 'react-native-svg';

import { useColorTokens, type ColorToken } from '@/hooks/use-color-token';

export interface CastleProps {
  width: number;
  wall: ColorToken;
  roof: ColorToken;
  opacity?: number;
}

const ASPECT = 156 / 120;

/** Storybook castle silhouette with cone-roof towers, lit windows and a flag. */
export function Castle({ width, wall, roof, opacity = 1 }: CastleProps) {
  const [wallColor, roofColor, windowColor, flagColor, shade] = useColorTokens([
    wall,
    roof,
    '--color-window',
    '--color-gold',
    '--color-shadow',
  ]);

  return (
    <Svg width={width} height={width * ASPECT} viewBox="0 -16 120 156" opacity={opacity}>
      <Path d="M60 0 L60 -14" stroke={flagColor} strokeWidth={2} />
      <Polygon points="60,-14 72,-9 60,-4" fill={flagColor} />
      <Rect x={18} y={42} width={22} height={98} fill={wallColor} />
      <Rect x={80} y={42} width={22} height={98} fill={wallColor} />
      <Rect x={30} y={66} width={60} height={74} fill={wallColor} />
      <Rect x={48} y={30} width={24} height={50} fill={wallColor} />
      {[30, 42, 54, 66, 78].map((x) => (
        <Rect key={x} x={x} y={60} width={7} height={8} fill={wallColor} />
      ))}
      <Polygon points="13,44 29,8 45,44" fill={roofColor} />
      <Polygon points="75,44 91,8 107,44" fill={roofColor} />
      <Polygon points="44,32 60,0 76,32" fill={roofColor} />
      <Rect x={25} y={60} width={8} height={12} rx={4} fill={windowColor} />
      <Rect x={87} y={60} width={8} height={12} rx={4} fill={windowColor} />
      <Rect x={56} y={42} width={8} height={12} rx={4} fill={windowColor} />
      <Path d="M50 140 V112 A10 10 0 0 1 70 112 V140 Z" fill={shade} />
    </Svg>
  );
}

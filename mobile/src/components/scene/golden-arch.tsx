import { useWindowDimensions, View } from 'react-native';
import Svg, { Circle, G, Path, Polygon, Rect } from 'react-native-svg';

import { useThemeColors } from '@/hooks/use-theme-color';

const VIEW_WIDTH = 400;
const VIEW_HEIGHT = 520;
const ARCH_PATH = 'M20 520 V170 C20 72 104 22 200 22 C296 22 380 72 380 170 V520';
const STUD_ANGLES = [200, 220, 240, 260, 280, 300, 320, 340];
/** Horizontal centres of the two hanging crown banners. */
const BANNER_CENTERS = [66, 334] as const;

interface BannerColors {
  cloth: string;
  clothDark: string;
  gold: string;
  goldDeep: string;
}

/** Swallow-tailed red pennant on a gold rod, with a crown emblem. */
function CrownBanner({ cx, colors }: { cx: number; colors: BannerColors }) {
  return (
    <G transform={`translate(${cx - 20} 0)`}>
      <Path d="M0 112 H40 V206 L20 192 L0 206 Z" fill={colors.cloth} stroke={colors.clothDark} strokeWidth={2.5} strokeLinejoin="round" />
      <Path d="M5 116 H35 V198 L20 187 L5 198 Z" fill="none" stroke={colors.gold} strokeWidth={1.5} opacity={0.7} />
      <Polygon
        points="9,162 7,140 15,149 20,136 25,149 33,140 31,162"
        fill={colors.gold}
        stroke={colors.goldDeep}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      <Rect x={-6} y={106} width={52} height={7} rx={3.5} fill={colors.gold} stroke={colors.goldDeep} strokeWidth={1.5} />
    </G>
  );
}

/** Ornate gold castle-gate arch with hanging crown banners that frames auth screens. */
export function GoldenArch({ top }: { top: number }) {
  const { width } = useWindowDimensions();
  const [goldDeep, gold, goldLight, stud, clothDark] = useThemeColors([
    '--color-gold-deep',
    '--color-gold',
    '--color-gold-light',
    '--color-ribbon',
    '--color-ribbon-dark',
  ]);
  const bannerColors = { cloth: stud, clothDark, gold, goldDeep };
  const height = (width * VIEW_HEIGHT) / VIEW_WIDTH;

  return (
    <View pointerEvents="none" className="absolute inset-x-0" style={{ top }}>
      <Svg width={width} height={height} viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}>
        {BANNER_CENTERS.map((cx) => (
          <CrownBanner key={cx} cx={cx} colors={bannerColors} />
        ))}
        <Path d={ARCH_PATH} stroke={goldDeep} strokeWidth={22} fill="none" />
        <Path d={ARCH_PATH} stroke={gold} strokeWidth={14} fill="none" />
        <Path d={ARCH_PATH} stroke={goldLight} strokeWidth={4} fill="none" transform="translate(-3 -3)" />
        {STUD_ANGLES.map((angle) => {
          const radians = (angle * Math.PI) / 180;
          return (
            <Circle
              key={angle}
              cx={200 + 180 * Math.cos(radians)}
              cy={170 + 148 * Math.sin(radians)}
              r={4}
              fill={stud}
              stroke={goldDeep}
              strokeWidth={1.5}
            />
          );
        })}
        <Rect x={6} y={300} width={28} height={16} rx={4} fill={gold} stroke={goldDeep} strokeWidth={3} />
        <Rect x={366} y={300} width={28} height={16} rx={4} fill={gold} stroke={goldDeep} strokeWidth={3} />
      </Svg>
    </View>
  );
}

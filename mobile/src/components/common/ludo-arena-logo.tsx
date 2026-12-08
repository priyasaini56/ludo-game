import Animated from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Polygon, Stop, Text as SvgText } from 'react-native-svg';

import { useThemeColors } from '@/hooks/use-theme-color';
import { DISPLAY_FONT_FAMILY, HEADING_FONT_FAMILY } from '@/theme/fonts';
import { enter } from '@/theme/motion';

const VIEW_WIDTH = 300;
const VIEW_HEIGHT = 196;

/** Logo height as a fraction of its width. */
export const LOGO_ASPECT = VIEW_HEIGHT / VIEW_WIDTH;

const WORD_Y = 120;
const RIBBON = 'M64 134 H236 L230 149 L236 164 H64 L70 149 Z';
const RIBBON_FOLD_LEFT = 'M40 141 H76 L76 170 H40 L50 155.5 Z';
const RIBBON_FOLD_RIGHT = 'M260 141 H224 L224 170 H260 L250 155.5 Z';
const LAUREL_STEM = 'M66 176 C30 166 14 134 22 92';

// Leaves along the left branch, bottom to top; the right branch mirrors them.
const LAUREL_LEAVES = [
  { cx: 58, cy: 176, rotate: -150 },
  { cx: 42, cy: 170, rotate: -135 },
  { cx: 30, cy: 158, rotate: -118 },
  { cx: 22, cy: 143, rotate: -104 },
  { cx: 18, cy: 127, rotate: -92 },
  { cx: 18, cy: 111, rotate: -80 },
  { cx: 22, cy: 96, rotate: -66 },
] as const;

export interface LudoArenaLogoProps {
  width?: number;
}

/** Ludo Arena wordmark: jewelled crown, polished-gold serif "LUDO", burgundy "ARENA" ribbon and gold laurels. Pops in once. */
export function LudoArenaLogo({ width = 260 }: LudoArenaLogoProps) {
  const [outline, goldPale, goldLight, gold, goldDark, goldDeep, burgundyLight, burgundy, burgundyDark, ruby, sapphire] = useThemeColors([
    '--color-night-deep',
    '--color-gold-pale',
    '--color-gold-light',
    '--color-gold',
    '--color-gold-dark',
    '--color-gold-deep',
    '--color-burgundy-light',
    '--color-burgundy',
    '--color-burgundy-dark',
    '--color-player-red',
    '--color-player-blue',
  ]);

  const word = { fontFamily: DISPLAY_FONT_FAMILY, fontSize: 76, letterSpacing: 1, textAnchor: 'middle' as const, x: 150 };

  return (
    <Animated.View entering={enter.pop()} accessibilityRole="header" accessibilityLabel="Ludo Arena">
      <Svg width={width} height={width * LOGO_ASPECT} viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}>
        <Defs>
          <LinearGradient id="logo-gold" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={goldPale} />
            <Stop offset="0.4" stopColor={goldLight} />
            <Stop offset="0.62" stopColor={gold} />
            <Stop offset="1" stopColor={goldDark} />
          </LinearGradient>
          <LinearGradient id="logo-ribbon" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={burgundyLight} />
            <Stop offset="1" stopColor={burgundy} />
          </LinearGradient>
        </Defs>

        {/* Crown */}
        <G>
          <Polygon
            points="120,48 112,14 132,32 150,4 168,32 188,14 180,48"
            fill="url(#logo-gold)"
            stroke={goldDeep}
            strokeWidth={2.5}
            strokeLinejoin="round"
          />
          <Path d="M118 48 H182 V55 H118 Z" fill={goldDark} stroke={goldDeep} strokeWidth={2} />
          <Circle cx={150} cy={36} r={5} fill={ruby} stroke={goldDeep} strokeWidth={1.5} />
          <Circle cx={131} cy={41} r={3.4} fill={sapphire} stroke={goldDeep} strokeWidth={1} />
          <Circle cx={169} cy={41} r={3.4} fill={sapphire} stroke={goldDeep} strokeWidth={1} />
          <Circle cx={112} cy={13} r={3} fill={goldPale} />
          <Circle cx={150} cy={4} r={3.4} fill={goldPale} />
          <Circle cx={188} cy={13} r={3} fill={goldPale} />
        </G>

        {/* Laurels */}
        {[1, -1].map((side) => (
          <G key={side} transform={side === 1 ? undefined : `translate(${VIEW_WIDTH} 0) scale(-1 1)`}>
            <Path d={LAUREL_STEM} stroke={goldDark} strokeWidth={2.2} fill="none" strokeLinecap="round" />
            {LAUREL_LEAVES.map(({ cx, cy, rotate }) => (
              <Ellipse
                key={cy}
                cx={cx}
                cy={cy}
                rx={9.5}
                ry={4.4}
                fill="url(#logo-gold)"
                stroke={goldDeep}
                strokeWidth={1}
                transform={`rotate(${rotate} ${cx} ${cy})`}
              />
            ))}
          </G>
        ))}

        {/* LUDO: dark drop outline, deep-gold rim, then polished gold face. */}
        <SvgText {...word} y={WORD_Y + 4} fill={outline} stroke={outline} strokeWidth={9} strokeLinejoin="round">
          LUDO
        </SvgText>
        <SvgText {...word} y={WORD_Y} fill={goldDeep} stroke={goldDeep} strokeWidth={6} strokeLinejoin="round">
          LUDO
        </SvgText>
        <SvgText {...word} y={WORD_Y} fill="url(#logo-gold)" stroke={goldPale} strokeWidth={0.8}>
          LUDO
        </SvgText>

        {/* ARENA ribbon */}
        <Path d={RIBBON_FOLD_LEFT} fill={burgundyDark} stroke={goldDark} strokeWidth={1.5} strokeLinejoin="round" />
        <Path d={RIBBON_FOLD_RIGHT} fill={burgundyDark} stroke={goldDark} strokeWidth={1.5} strokeLinejoin="round" />
        <Path d={RIBBON} fill="url(#logo-ribbon)" stroke={gold} strokeWidth={2} strokeLinejoin="round" />
        <SvgText
          fontFamily={HEADING_FONT_FAMILY}
          fontSize={21}
          letterSpacing={6}
          textAnchor="middle"
          x={153}
          y={157}
          fill="url(#logo-gold)">
          ARENA
        </SvgText>
      </Svg>
    </Animated.View>
  );
}

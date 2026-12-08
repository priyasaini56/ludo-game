import { useEffect } from 'react';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, G, LinearGradient, Path, Polygon, Stop, Text as SvgText } from 'react-native-svg';

import { useColorTokens } from '@/hooks/use-color-token';
import { DISPLAY_FONT_FAMILY } from '@/theme/fonts';
import { duration, easing, enter } from '@/theme/motion';

const VIEW_WIDTH = 300;
const VIEW_HEIGHT = 200;

const LETTERS = [
  { char: 'L', x: 62, rotate: -8 },
  { char: 'U', x: 122, rotate: -3 },
  { char: 'D', x: 182, rotate: 3 },
  { char: 'O', x: 242, rotate: 8 },
] as const;

const LETTER_Y = 132;
const RIBBON_PATH = 'M58 142 H242 L232 160 L242 178 H58 L68 160 Z';
const RIBBON_FOLD_LEFT = 'M30 150 H70 L62 164 L70 178 H30 L40 164 Z';
const RIBBON_FOLD_RIGHT = 'M230 150 H270 L260 164 L270 178 H230 L238 164 Z';

export interface LogoProps {
  width?: number;
  /** Bobs gently after popping in. */
  animated?: boolean;
}

/** Ludo Arena wordmark: gold crown, chunky outlined letters and a ribbon banner. */
export function Logo({ width = 280, animated = true }: LogoProps) {
  const [outline, inner, goldLight, gold, goldDark, ribbon, ribbonDark, gem] = useColorTokens([
    '--color-royal-deep',
    '--color-white',
    '--color-gold-light',
    '--color-gold',
    '--color-gold-dark',
    '--color-ribbon',
    '--color-ribbon-dark',
    '--color-player-blue',
  ]);
  const float = useSharedValue(0);

  useEffect(() => {
    if (!animated) return;
    float.set(withRepeat(withTiming(1, { duration: duration.float, easing: easing.inOut }), -1, true));
  }, [animated, float]);

  const floatStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -6 * float.get() }, { rotate: `${(float.get() - 0.5) * 2}deg` }],
  }));

  const letterProps = { fontFamily: DISPLAY_FONT_FAMILY, fontSize: 84, textAnchor: 'middle' as const };

  return (
    <Animated.View entering={enter.pop()} accessibilityRole="header" accessibilityLabel="Ludo Arena">
      <Animated.View style={floatStyle}>
        <Svg width={width} height={(width * VIEW_HEIGHT) / VIEW_WIDTH} viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}>
          <Defs>
            <LinearGradient id="logo-letter" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={goldLight} />
              <Stop offset="0.55" stopColor={gold} />
              <Stop offset="1" stopColor={goldDark} />
            </LinearGradient>
          </Defs>

          <G>
            <Polygon
              points="118,52 112,14 135,34 150,6 165,34 188,14 182,52"
              fill={gold}
              stroke={outline}
              strokeWidth={5}
              strokeLinejoin="round"
            />
            <Polygon points="122,46 118,24 136,40 150,16 164,40 182,24 178,46" fill={goldLight} />
            <Circle cx={150} cy={38} r={6} fill={ribbon} stroke={outline} strokeWidth={2} />
            <Circle cx={128} cy={44} r={4} fill={gem} />
            <Circle cx={172} cy={44} r={4} fill={gem} />
          </G>

          {LETTERS.map(({ char, x, rotate }) => (
            <G key={char} transform={`rotate(${rotate} ${x} ${LETTER_Y - 30})`}>
              <SvgText {...letterProps} x={x} y={LETTER_Y} stroke={outline} strokeWidth={16} strokeLinejoin="round" fill={outline}>
                {char}
              </SvgText>
              <SvgText {...letterProps} x={x} y={LETTER_Y} stroke={inner} strokeWidth={7} strokeLinejoin="round" fill={inner}>
                {char}
              </SvgText>
              <SvgText {...letterProps} x={x} y={LETTER_Y} fill="url(#logo-letter)">
                {char}
              </SvgText>
            </G>
          ))}

          <Path d={RIBBON_FOLD_LEFT} fill={ribbonDark} stroke={outline} strokeWidth={3} strokeLinejoin="round" />
          <Path d={RIBBON_FOLD_RIGHT} fill={ribbonDark} stroke={outline} strokeWidth={3} strokeLinejoin="round" />
          <Path d={RIBBON_PATH} fill={ribbon} stroke={outline} strokeWidth={3.5} strokeLinejoin="round" />
          <SvgText
            fontFamily={DISPLAY_FONT_FAMILY}
            fontSize={26}
            letterSpacing={4}
            textAnchor="middle"
            x={150}
            y={170}
            fill={inner}
            stroke={outline}
            strokeWidth={1}>
            ARENA
          </SvgText>
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

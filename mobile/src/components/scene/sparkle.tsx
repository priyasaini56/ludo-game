import { useEffect } from 'react';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { useThemeColor, type ColorToken } from '@/hooks/use-theme-color';
import { duration, easing } from '@/theme/motion';

const SPARKLE_PATH = 'M12 0 C13 8 16 11 24 12 C16 13 13 16 12 24 C11 16 8 13 0 12 C8 11 11 8 12 0 Z';

export interface SparkleProps {
  size: number;
  color: ColorToken;
  delay?: number;
  className?: string;
}

/** Four-point star that twinkles on a loop. */
export function Sparkle({ size, color, delay = 0, className }: SparkleProps) {
  const fill = useThemeColor(color);
  const twinkle = useSharedValue(0);

  useEffect(() => {
    twinkle.set(
      withDelay(
        delay,
        withRepeat(
          withSequence(
            withTiming(1, { duration: duration.float, easing: easing.inOut }),
            withTiming(0.2, { duration: duration.float, easing: easing.inOut }),
          ),
          -1,
        ),
      ),
    );
  }, [delay, twinkle]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: twinkle.get(),
    transform: [{ scale: 0.6 + twinkle.get() * 0.5 }, { rotate: `${twinkle.get() * 45}deg` }],
  }));

  return (
    <Animated.View pointerEvents="none" className={className} style={animatedStyle}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d={SPARKLE_PATH} fill={fill} />
      </Svg>
    </Animated.View>
  );
}

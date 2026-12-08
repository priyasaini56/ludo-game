import { useEffect } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Ellipse, Line, Path, Rect } from 'react-native-svg';

import { useThemeColors } from '@/hooks/use-theme-color';
import { duration, easing } from '@/theme/motion';
import { cn } from '@/utils/class-names';

/** Striped hot-air balloon that floats up and down. */
export function HotAirBalloon({ size = 44, className }: { size?: number; className?: string }) {
  const [envelope, stripe, basket, rope] = useThemeColors([
    '--color-ribbon',
    '--color-gold',
    '--color-board-side',
    '--color-gold-deep',
  ]);
  const float = useSharedValue(0);

  useEffect(() => {
    float.set(withRepeat(withTiming(1, { duration: duration.float * 2, easing: easing.inOut }), -1, true));
  }, [float]);

  const floatStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -10 * float.get() }, { rotate: `${(float.get() - 0.5) * 6}deg` }],
  }));

  return (
    <Animated.View pointerEvents="none" className={cn('absolute', className)} style={floatStyle}>
      <Svg width={size} height={size * 1.4} viewBox="0 0 40 56">
        <Ellipse cx={20} cy={18} rx={17} ry={18} fill={envelope} />
        <Path d="M20 0 C12 8 12 28 20 36 C28 28 28 8 20 0 Z" fill={stripe} />
        <Line x1={10} y1={33} x2={15} y2={46} stroke={rope} strokeWidth={1.2} />
        <Line x1={30} y1={33} x2={25} y2={46} stroke={rope} strokeWidth={1.2} />
        <Rect x={14} y={45} width={12} height={9} rx={2} fill={basket} />
      </Svg>
    </Animated.View>
  );
}

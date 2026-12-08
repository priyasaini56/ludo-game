import { useEffect } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Ellipse, G } from 'react-native-svg';

import { useThemeColors } from '@/hooks/use-theme-color';
import { duration, easing } from '@/theme/motion';
import { cn } from '@/utils/class-names';

const LEAVES = [
  { cx: 30, cy: 40, rotate: -30, dark: true },
  { cx: 62, cy: 24, rotate: 10, dark: false },
  { cx: 18, cy: 78, rotate: -70, dark: false },
  { cx: 92, cy: 30, rotate: 40, dark: true },
  { cx: 50, cy: 62, rotate: -20, dark: false },
  { cx: 26, cy: 112, rotate: -100, dark: true },
  { cx: 118, cy: 18, rotate: 70, dark: false },
  { cx: 80, cy: 58, rotate: 20, dark: true },
] as const;

export interface CornerLeavesProps {
  side: 'left' | 'right';
  size?: number;
  className?: string;
}

/** Leafy branch that frames a screen corner and sways gently. */
export function CornerLeaves({ side, size = 150, className }: CornerLeavesProps) {
  const [leaf, leafDark] = useThemeColors(['--color-leaf', '--color-leaf-dark']);
  const sway = useSharedValue(0);

  useEffect(() => {
    sway.set(withRepeat(withTiming(1, { duration: duration.float * 1.5, easing: easing.inOut }), -1, true));
  }, [sway]);

  const swayStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: side === 'left' ? 1 : -1 }, { rotate: `${(sway.get() - 0.5) * 6}deg` }],
  }));

  return (
    <Animated.View pointerEvents="none" className={cn('absolute', className)} style={swayStyle}>
      <Svg width={size} height={size} viewBox="0 0 140 140">
        {LEAVES.map(({ cx, cy, rotate, dark }) => (
          <G key={`${cx}-${cy}`} transform={`rotate(${rotate} ${cx} ${cy})`}>
            <Ellipse cx={cx} cy={cy} rx={24} ry={11} fill={dark ? leafDark : leaf} />
            <Ellipse cx={cx - 4} cy={cy - 3} rx={12} ry={3} fill={leaf} opacity={0.6} />
          </G>
        ))}
      </Svg>
    </Animated.View>
  );
}

import { useEffect } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Rect } from 'react-native-svg';

import { useColorTokens } from '@/hooks/use-color-token';
import { duration as motionDuration, easing } from '@/theme/motion';

export interface CloudProps {
  width: number;
  drift?: number;
  delay?: number;
  opacity?: number;
  className?: string;
}

/** Puffy cartoon cloud that drifts slowly side to side. */
export function Cloud({ width, drift = 30, delay = 0, opacity = 1, className }: CloudProps) {
  const [fill, shade] = useColorTokens(['--color-cloud', '--color-cloud-shade']);
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.set(
      withDelay(
        delay,
        withRepeat(withTiming(1, { duration: motionDuration.ambient * 1.6, easing: easing.inOut }), -1, true),
      ),
    );
  }, [delay, progress]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: drift * (progress.get() - 0.5) * 2 }],
  }));

  return (
    <Animated.View pointerEvents="none" className={className} style={[{ opacity }, animatedStyle]}>
      <Svg width={width} height={width * 0.5} viewBox="0 0 100 50">
        <Ellipse cx={50} cy={44} rx={44} ry={6} fill={shade} />
        <Rect x={10} y={28} width={80} height={16} rx={8} fill={fill} />
        <Circle cx={30} cy={28} r={14} fill={fill} />
        <Circle cx={52} cy={20} r={18} fill={fill} />
        <Circle cx={73} cy={29} r={12} fill={fill} />
      </Svg>
    </Animated.View>
  );
}

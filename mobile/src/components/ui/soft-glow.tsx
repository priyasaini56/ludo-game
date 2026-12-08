import { useEffect } from 'react';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { useThemeColor, type ColorToken } from '@/hooks/use-theme-color';
import { duration as motionDuration, easing } from '@/theme/motion';

export interface SoftGlowProps {
  /** Unique per screen: SVG gradient ids are global on web. */
  id: string;
  color: ColorToken;
  size: number;
  intensity?: number;
  /** Drift distance in px; 0 keeps the orb still and only breathes. */
  drift?: number;
  duration?: number;
  delay?: number;
  className?: string;
}

/** Soft radial light that slowly drifts and breathes, used for ambient depth and glows. */
export function SoftGlow({
  id,
  color,
  size,
  intensity = 0.55,
  drift = 24,
  duration = motionDuration.ambient,
  delay = 0,
  className,
}: SoftGlowProps) {
  const fill = useThemeColor(color);
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.set(
      withDelay(
        delay,
        withRepeat(withTiming(1, { duration, easing: easing.inOut }), -1, true),
      ),
    );
  }, [delay, duration, progress]);

  const animatedStyle = useAnimatedStyle(() => {
    const t = progress.get();
    return {
      transform: [
        { translateX: drift * (t - 0.5) },
        { translateY: -drift * 0.6 * (t - 0.5) },
        { scale: 0.92 + t * 0.16 },
      ],
    };
  });

  const radius = size / 2;
  const gradientId = `glow-${id}`;

  return (
    <Animated.View pointerEvents="none" className={className} style={animatedStyle}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={gradientId} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={fill} stopOpacity={intensity} />
            <Stop offset="0.45" stopColor={fill} stopOpacity={intensity * 0.35} />
            <Stop offset="1" stopColor={fill} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={radius} cy={radius} r={radius} fill={`url(#${gradientId})`} />
      </Svg>
    </Animated.View>
  );
}

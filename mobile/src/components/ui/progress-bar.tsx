import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { duration, easing } from '@/theme/motion';

export interface ProgressBarProps {
  /** 0 to 1. */
  progress: number;
  accessibilityLabel?: string;
}

/** Glossy gold progress bar in a recessed track. */
export function ProgressBar({ progress, accessibilityLabel }: ProgressBarProps) {
  const clamped = Math.min(1, Math.max(0, progress));
  const fill = useSharedValue(clamped);

  useEffect(() => {
    fill.set(withTiming(clamped, { duration: duration.base, easing: easing.standard }));
  }, [clamped, fill]);

  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.get() * 100}%` }));

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      className="h-5 overflow-hidden rounded-full border-2 border-royal-dark bg-royal-deep p-0.5">
      <Animated.View className="h-full overflow-hidden rounded-full bg-gradient-progress" style={fillStyle}>
        <View className="absolute inset-x-1 top-0.5 h-1/3 rounded-full bg-highlight" />
      </Animated.View>
    </View>
  );
}

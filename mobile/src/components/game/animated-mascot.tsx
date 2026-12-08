import { useEffect } from 'react';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { MascotToken } from '@/components/game/mascot-token';
import { duration, easing, enter } from '@/theme/motion';
import type { PlayerColor } from '@/types/game';

const HOP_HEIGHT = 8;
const STAGGER_MS = 160;
/** Wait for the pop-in to settle before the single hop. */
const HOP_DELAY_MS = 600;

export interface AnimatedMascotProps {
  color: PlayerColor;
  size: number;
  crown?: boolean;
  cheer?: boolean;
  /** Staggers the pop-in and the hop so mascots don't move in unison. */
  index?: number;
}

/** Mascot token that pops in, hops once, then stays still. */
export function AnimatedMascot({ color, size, crown = false, cheer = false, index = 0 }: AnimatedMascotProps) {
  const hop = useSharedValue(0);

  useEffect(() => {
    hop.set(
      withDelay(
        HOP_DELAY_MS + index * STAGGER_MS,
        withSequence(
          withTiming(1, { duration: duration.base, easing: easing.standard }),
          withTiming(0, { duration: duration.base, easing: easing.inOut }),
        ),
      ),
    );
  }, [hop, index]);

  const hopStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -HOP_HEIGHT * hop.get() }],
  }));

  return (
    <Animated.View entering={enter.pop(index + 1)}>
      <Animated.View style={hopStyle}>
        <MascotToken color={color} size={size} face crown={crown} cheer={cheer} />
      </Animated.View>
    </Animated.View>
  );
}

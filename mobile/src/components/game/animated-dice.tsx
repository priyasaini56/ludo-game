import { useEffect, useState } from 'react';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { Dice } from '@/components/game/dice';
import { duration, easing, enter, spring } from '@/theme/motion';
import type { DiceValue } from '@/types/game';

/** Wait for the pop-in to settle before the single roll. */
const ROLL_DELAY_MS = 900;

export interface AnimatedDiceProps {
  size: number;
  /** Resting tilt in degrees. */
  tilt?: number;
  index?: number;
}

/** Decorative die that pops in, rolls once to a five, then stays still. */
export function AnimatedDice({ size, tilt = -12, index = 0 }: AnimatedDiceProps) {
  const [value, setValue] = useState<DiceValue>(2);
  const spin = useSharedValue(tilt - 360);
  const punch = useSharedValue(1);

  useEffect(() => {
    spin.set(withDelay(ROLL_DELAY_MS, withTiming(tilt, { duration: duration.slow * 2, easing: easing.overshoot })));
    punch.set(
      withDelay(ROLL_DELAY_MS, withSequence(withTiming(0.85, { duration: duration.fast }), withSpring(1, spring.gentle))),
    );
    const land = setTimeout(() => setValue(5), ROLL_DELAY_MS + duration.slow);
    return () => clearTimeout(land);
  }, [punch, spin, tilt]);

  const diceStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.get()}deg` }, { scale: punch.get() }],
  }));

  return (
    <Animated.View entering={enter.pop(index + 1)}>
      <Animated.View style={diceStyle}>
        <Dice value={value} size={size} />
      </Animated.View>
    </Animated.View>
  );
}

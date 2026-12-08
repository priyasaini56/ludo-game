import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { Dice } from '@/components/game/dice';
import { Token } from '@/components/game/token';
import { duration, easing, enter, spring } from '@/theme/motion';
import type { DiceValue, PlayerColor } from '@/types/game';

interface MascotSlot {
  color: PlayerColor;
  scale: number;
  crown?: boolean;
  lift: number;
}

const MASCOTS: readonly MascotSlot[] = [
  { color: 'blue', scale: 0.85, lift: 0 },
  { color: 'red', scale: 1.25, crown: true, lift: 10 },
  { color: 'yellow', scale: 0.8, lift: 4 },
  { color: 'green', scale: 0.9, lift: 0 },
];

const BOB_HEIGHT = 8;

function BouncingMascot({ slot, index, baseSize }: { slot: MascotSlot; index: number; baseSize: number }) {
  const bob = useSharedValue(0);

  useEffect(() => {
    bob.set(
      withDelay(
        index * 160,
        withRepeat(
          withSequence(
            withTiming(1, { duration: duration.float / 2, easing: easing.inOut }),
            withTiming(0, { duration: duration.float / 2, easing: easing.inOut }),
          ),
          -1,
        ),
      ),
    );
  }, [bob, index]);

  const bobStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -BOB_HEIGHT * bob.get() },
      { scaleY: 1 - bob.get() * 0.04 },
      { rotate: `${(bob.get() - 0.5) * (index % 2 === 0 ? 6 : -6)}deg` },
    ],
  }));

  return (
    <Animated.View entering={enter.pop(index + 1)} style={{ marginBottom: slot.lift, zIndex: slot.crown ? 2 : 1 }}>
      <Animated.View style={bobStyle}>
        <Token color={slot.color} size={baseSize * slot.scale} face crown={slot.crown} />
      </Animated.View>
    </Animated.View>
  );
}

function RollingDice({ size }: { size: number }) {
  const [value, setValue] = useState<DiceValue>(5);
  const spin = useSharedValue(-12);
  const punch = useSharedValue(1);

  useEffect(() => {
    const roll = setInterval(() => {
      setValue((current) => (((current % 6) + 1) as DiceValue));
      spin.set(withTiming(spin.get() + 360, { duration: duration.slow * 2, easing: easing.overshoot }));
      punch.set(withSequence(withTiming(0.8, { duration: duration.fast }), withSpring(1, spring.bouncy)));
    }, duration.diceRoll);
    return () => clearInterval(roll);
  }, [punch, spin]);

  const diceStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.get()}deg` }, { scale: punch.get() }],
  }));

  return (
    <Animated.View entering={enter.pop(MASCOTS.length + 1)}>
      <Animated.View style={diceStyle}>
        <Dice value={value} size={size} />
      </Animated.View>
    </Animated.View>
  );
}

export interface MascotParadeProps {
  /** Base token width; the crowned leader is drawn larger. */
  size?: number;
  showDice?: boolean;
}

/** The four player mascots bouncing in a row, led by the crowned red token, with a tumbling die. */
export function MascotParade({ size = 56, showDice = true }: MascotParadeProps) {
  return (
    <View
      className="flex-row items-end justify-center"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {MASCOTS.map((slot, index) => (
        <BouncingMascot key={slot.color} slot={slot} index={index} baseSize={size} />
      ))}
      {showDice && (
        <View className="-ml-2 mb-1">
          <RollingDice size={size * 0.7} />
        </View>
      )}
    </View>
  );
}

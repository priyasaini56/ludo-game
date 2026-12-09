import {
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { playSound } from '@/services/game-sounds';
import { pressScale, spring } from '@/theme/motion';
import { tapFeedback } from '@/utils/vibration-feedback';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface BouncyPressableProps extends Omit<PressableProps, 'style'> {
  className?: string;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  haptic?: boolean;
  /** Soft click on press; turn off where the press has its own sound (the dice). */
  sound?: boolean;
}

/** Base for every tappable surface: springy press-in scale, a light haptic tap and a soft click. */
export function BouncyPressable({
  className,
  style,
  scaleTo = pressScale.button,
  haptic = true,
  sound = true,
  disabled,
  onPressIn,
  onPressOut,
  onPress,
  children,
  ...rest
}: BouncyPressableProps) {
  const pressed = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - pressed.get() * (1 - scaleTo) }],
  }));

  const handlePressIn = (event: GestureResponderEvent) => {
    pressed.set(withSpring(1, spring.press));
    onPressIn?.(event);
  };

  const handlePressOut = (event: GestureResponderEvent) => {
    pressed.set(withSpring(0, spring.bouncy));
    onPressOut?.(event);
  };

  const handlePress = (event: GestureResponderEvent) => {
    if (haptic) tapFeedback();
    if (sound) playSound('tap');
    onPress?.(event);
  };

  return (
    <AnimatedPressable
      {...rest}
      className={className}
      disabled={disabled}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={handlePress}
      style={[animatedStyle, style]}>
      {children}
    </AnimatedPressable>
  );
}

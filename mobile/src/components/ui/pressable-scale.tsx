import {
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { pressScale, spring } from '@/theme/motion';
import { tapFeedback } from '@/utils/haptics';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface PressableScaleProps extends Omit<PressableProps, 'style'> {
  className?: string;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  haptic?: boolean;
}

/** Base for every tappable surface: springy press-in scale plus a light haptic tap. */
export function PressableScale({
  className,
  style,
  scaleTo = pressScale.button,
  haptic = true,
  disabled,
  onPressIn,
  onPressOut,
  onPress,
  children,
  ...rest
}: PressableScaleProps) {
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

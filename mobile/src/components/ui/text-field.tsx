import { CircleAlert, Eye, EyeOff, type LucideIcon } from 'lucide-react-native';
import { useEffect, useState, type Ref } from 'react';
import {
  Pressable,
  TextInput,
  View,
  type TextInputFocusEvent,
  type TextInputInstance,
  type TextInputProps,
} from 'react-native';
import Animated, {
  FadeInDown,
  FadeOut,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { AppText } from '@/components/ui/app-text';
import { useColorTokens } from '@/hooks/use-color-token';
import { duration, easing } from '@/theme/motion';
import { cn } from '@/utils/cn';

export interface TextFieldProps
  extends Omit<TextInputProps, 'style' | 'className' | 'placeholderTextColor' | 'secureTextEntry'> {
  /** Used as the accessibility label; shown above the field only when showLabel is set. */
  label: string;
  showLabel?: boolean;
  icon?: LucideIcon;
  error?: string;
  /** Renders the value hidden with a show/hide toggle. */
  secure?: boolean;
  className?: string;
  ref?: Ref<TextInputInstance>;
}

const ICON_SIZE = 20;
const SHAKE_DISTANCE = 7;

export function TextField({
  label,
  showLabel = false,
  icon: Icon,
  error,
  secure = false,
  className,
  ref,
  onFocus,
  onBlur,
  ...inputProps
}: TextFieldProps) {
  const [isFocused, setIsFocused] = useState(false);
  const [isHidden, setIsHidden] = useState(secure);
  const [borderIdle, borderFocus, borderError, iconIdle, iconActive, placeholder] = useColorTokens([
    '--color-input-border',
    '--color-gold',
    '--color-error',
    '--color-text-muted',
    '--color-gold-light',
    '--color-text-muted',
  ]);

  const focus = useSharedValue(0);
  const shake = useSharedValue(0);
  const hasError = Boolean(error);

  useEffect(() => {
    if (!error) return;
    shake.set(
      withSequence(
        withTiming(-SHAKE_DISTANCE, { duration: duration.instant / 2 }),
        withRepeat(withTiming(SHAKE_DISTANCE, { duration: duration.instant }), 3, true),
        withTiming(0, { duration: duration.instant / 2 }),
      ),
    );
  }, [error, shake]);

  const containerStyle = useAnimatedStyle(() => ({
    borderColor: hasError
      ? borderError
      : interpolateColor(focus.get(), [0, 1], [borderIdle, borderFocus]),
    transform: [{ translateX: shake.get() }],
  }));

  const ringStyle = useAnimatedStyle(() => ({
    opacity: hasError ? 0 : focus.get(),
    transform: [{ scale: 0.97 + focus.get() * 0.03 }],
  }));

  const handleFocus = (event: TextInputFocusEvent) => {
    setIsFocused(true);
    focus.set(withTiming(1, { duration: duration.base, easing: easing.standard }));
    onFocus?.(event);
  };

  const handleBlur = (event: TextInputFocusEvent) => {
    setIsFocused(false);
    focus.set(withTiming(0, { duration: duration.base, easing: easing.standard }));
    onBlur?.(event);
  };

  const iconColor = hasError ? borderError : isFocused ? iconActive : iconIdle;
  const ToggleIcon = isHidden ? Eye : EyeOff;

  return (
    <View className={cn('gap-2', className)}>
      {showLabel && (
        <AppText variant="label" tone={hasError ? 'error' : isFocused ? 'gold' : 'soft'}>
          {label}
        </AppText>
      )}

      <View>
        <Animated.View
          pointerEvents="none"
          className="absolute -inset-1 rounded-input border-2 border-gold-glow"
          style={ringStyle}
        />
        <Animated.View
          className="h-13 flex-row items-center gap-3 rounded-input border-2 bg-input px-4"
          style={containerStyle}>
          {Icon && <Icon size={ICON_SIZE} color={iconColor} strokeWidth={2.4} />}
          <TextInput
            {...inputProps}
            ref={ref}
            accessibilityLabel={label}
            secureTextEntry={isHidden}
            placeholderTextColor={placeholder}
            selectionColor={borderFocus}
            onFocus={handleFocus}
            onBlur={handleBlur}
            className="h-full flex-1 py-0 font-sans-bold text-body text-text web:outline-none"
          />
          {secure && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isHidden ? 'Show password' : 'Hide password'}
              hitSlop={12}
              onPress={() => setIsHidden((hidden) => !hidden)}
              className="active:opacity-60">
              <ToggleIcon size={ICON_SIZE} color={iconColor} strokeWidth={2.4} />
            </Pressable>
          )}
        </Animated.View>
      </View>

      {error && (
        <Animated.View
          entering={FadeInDown.duration(duration.base)}
          exiting={FadeOut.duration(duration.fast)}
          accessibilityLiveRegion="polite"
          className="flex-row items-center gap-1.5 px-1">
          <CircleAlert size={14} color={borderError} strokeWidth={2.5} />
          <AppText variant="caption" tone="error">
            {error}
          </AppText>
        </Animated.View>
      )}
    </View>
  );
}

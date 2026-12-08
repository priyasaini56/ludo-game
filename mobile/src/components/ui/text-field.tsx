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
import { useThemeColors, type ColorToken } from '@/hooks/use-theme-color';
import { duration, easing } from '@/theme/motion';
import { cn } from '@/utils/class-names';

export type TextFieldAppearance = 'dark' | 'light';

export interface TextFieldProps
  extends Omit<TextInputProps, 'style' | 'className' | 'placeholderTextColor' | 'secureTextEntry'> {
  /** Accessibility label; the visible hint is the placeholder. */
  label: string;
  icon?: LucideIcon;
  error?: string;
  /** Renders the value hidden with a show/hide toggle. */
  secure?: boolean;
  appearance?: TextFieldAppearance;
  compact?: boolean;
  className?: string;
  ref?: Ref<TextInputInstance>;
}

interface AppearanceStyle {
  field: string;
  input: string;
  tokens: readonly [border: ColorToken, icon: ColorToken, placeholder: ColorToken];
}

const APPEARANCES: Record<TextFieldAppearance, AppearanceStyle> = {
  dark: {
    field: 'bg-input',
    input: 'text-text',
    tokens: ['--color-input-border', '--color-text-muted', '--color-text-muted'],
  },
  light: {
    field: 'bg-input-light',
    input: 'text-text-dark',
    tokens: ['--color-input-light-border', '--color-royal', '--color-placeholder-light'],
  },
};

const ICON_SIZE = 19;
const SHAKE_DISTANCE = 7;

export function TextField({
  label,
  icon: Icon,
  error,
  secure = false,
  appearance = 'dark',
  compact = false,
  className,
  ref,
  onFocus,
  onBlur,
  ...inputProps
}: TextFieldProps) {
  const style = APPEARANCES[appearance];
  const [isHidden, setIsHidden] = useState(secure);
  const [borderIdle, iconIdle, placeholder, borderFocus, borderError] = useThemeColors([
    ...style.tokens,
    '--color-gold',
    '--color-error',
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
    focus.set(withTiming(1, { duration: duration.base, easing: easing.standard }));
    onFocus?.(event);
  };

  const handleBlur = (event: TextInputFocusEvent) => {
    focus.set(withTiming(0, { duration: duration.base, easing: easing.standard }));
    onBlur?.(event);
  };

  const iconColor = hasError ? borderError : iconIdle;
  const ToggleIcon = isHidden ? EyeOff : Eye;

  return (
    <View className={cn('gap-1', className)}>
      <View>
        <Animated.View
          pointerEvents="none"
          className="absolute -inset-1 rounded-input border-2 border-gold-glow"
          style={ringStyle}
        />
        <Animated.View
          className={cn(
            'flex-row items-center gap-3 rounded-input border-2 px-4',
            compact ? 'h-11' : 'h-13',
            style.field,
          )}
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
            className={cn('h-full flex-1 py-0 font-sans-bold text-body web:outline-none', style.input)}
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
          <CircleAlert size={13} color={borderError} strokeWidth={2.5} />
          <AppText variant="caption" tone="error">
            {error}
          </AppText>
        </Animated.View>
      )}
    </View>
  );
}

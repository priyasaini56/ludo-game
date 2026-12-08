import type { LucideIcon } from 'lucide-react-native';
import { useEffect, type ReactNode } from 'react';
import { ActivityIndicator, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { AppText, type TextTone, type TextVariant } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { useThemeColor, type ColorToken } from '@/hooks/use-theme-color';
import { duration, easing, pressScale, spring } from '@/theme/motion';
import { cn } from '@/utils/class-names';

export type ButtonVariant = 'gold' | 'royal' | 'light';
export type ButtonSize = 'md' | 'lg';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Leading visual, e.g. a brand logo for social sign-in. */
  icon?: ReactNode;
  trailingIcon?: LucideIcon;
  /** Shows only the icon; the label is still announced to screen readers. */
  iconOnly?: boolean;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  accessibilityHint?: string;
  className?: string;
}

interface VariantStyle {
  face: string;
  edge: string;
  tone: TextTone;
  iconColor: ColorToken;
  shine: boolean;
}

const VARIANTS: Record<ButtonVariant, VariantStyle> = {
  gold: {
    face: 'bg-gradient-gold border-2 border-gold-light',
    edge: 'bg-gold-dark',
    tone: 'onGold',
    iconColor: '--color-text-on-gold',
    shine: true,
  },
  royal: {
    face: 'bg-gradient-royal-button border-2 border-royal-glow',
    edge: 'bg-royal-deep',
    tone: 'default',
    iconColor: '--color-text',
    shine: false,
  },
  light: {
    face: 'bg-gradient-light border-2 border-light',
    edge: 'bg-light-edge',
    tone: 'onLight',
    iconColor: '--color-text-on-light',
    shine: false,
  },
};

const SIZES: Record<ButtonSize, { height: number; padding: string; text: TextVariant; icon: number }> = {
  md: { height: 46, padding: 'px-4 gap-2', text: 'label', icon: 18 },
  lg: { height: 56, padding: 'px-6 gap-2.5', text: 'h3', icon: 22 },
};

const EDGE_DEPTH = 5;
const SHINE_WIDTH = 60;

function Shine({ width }: { width: SharedValue<number> }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.set(
      withRepeat(
        withSequence(
          withTiming(0, { duration: 0 }),
          withTiming(1, { duration: duration.shimmer, easing: easing.standard }),
          withDelay(duration.shimmerPause, withTiming(1, { duration: 0 })),
        ),
        -1,
      ),
    );
  }, [progress]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: -SHINE_WIDTH + progress.get() * (width.get() + SHINE_WIDTH * 2) },
      { skewX: '-20deg' },
    ],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      className="absolute inset-y-0 left-0 bg-highlight-soft"
      style={[{ width: SHINE_WIDTH }, animatedStyle]}
    />
  );
}

/** Chunky 3D game button: gradient face over a darker edge that sinks when pressed. */
export function Button({
  label,
  onPress,
  variant = 'gold',
  size = 'lg',
  icon,
  trailingIcon: TrailingIcon,
  iconOnly = false,
  loading = false,
  disabled = false,
  fullWidth = true,
  accessibilityHint,
  className,
}: ButtonProps) {
  const style = VARIANTS[variant];
  const sizing = SIZES[size];
  const iconColor = useThemeColor(style.iconColor);
  const width = useSharedValue(0);
  const sink = useSharedValue(0);
  const isInactive = disabled || loading;

  const faceStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sink.get() * (EDGE_DEPTH - 1) }],
  }));

  const handleLayout = (event: LayoutChangeEvent) => {
    width.set(event.nativeEvent.layout.width);
  };

  return (
    <BouncyPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isInactive, busy: loading }}
      disabled={isInactive}
      scaleTo={pressScale.subtle}
      onPress={onPress}
      onPressIn={() => sink.set(withTiming(1, { duration: duration.instant }))}
      onPressOut={() => sink.set(withSpring(0, spring.bouncy))}
      onLayout={handleLayout}
      className={cn(fullWidth && 'self-stretch', disabled && 'opacity-50', className)}
      style={{ height: sizing.height + EDGE_DEPTH }}>
      <View
        className={cn('absolute inset-x-0 bottom-0 rounded-button', style.edge)}
        style={{ height: sizing.height }}
      />
      <Animated.View
        className={cn(
          'flex-row items-center justify-center overflow-hidden rounded-button',
          style.face,
          sizing.padding,
        )}
        style={[{ height: sizing.height }, faceStyle]}>
        <View pointerEvents="none" className="absolute inset-x-2 top-1 h-2/5 rounded-full bg-gradient-gloss" />
        {style.shine && !isInactive && <Shine width={width} />}
        {loading ? (
          <ActivityIndicator color={iconColor} />
        ) : (
          <>
            {icon}
            {!iconOnly && (
              <AppText variant={sizing.text} tone={style.tone}>
                {label}
              </AppText>
            )}
            {TrailingIcon && <TrailingIcon size={sizing.icon} color={iconColor} strokeWidth={3} />}
          </>
        )}
      </Animated.View>
    </BouncyPressable>
  );
}

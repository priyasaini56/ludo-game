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

export type ButtonVariant = 'gold' | 'outline';
export type ButtonSize = 'md' | 'lg';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Leading visual, e.g. an icon before the label. */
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
    face: 'bg-gradient-gold border border-gold-pale',
    edge: 'bg-gold-dark shadow-glow-gold',
    tone: 'onGold',
    iconColor: '--color-text-on-gold',
    shine: true,
  },
  outline: {
    face: 'bg-input border border-gold-line',
    edge: 'bg-transparent',
    tone: 'default',
    iconColor: '--color-gold-light',
    shine: false,
  },
};

const SIZES: Record<ButtonSize, { height: number; padding: string; text: TextVariant; icon: number }> = {
  md: { height: 44, padding: 'px-4 gap-2', text: 'label', icon: 18 },
  lg: { height: 52, padding: 'px-6 gap-2.5', text: 'h3', icon: 20 },
};

const EDGE_DEPTH = 3;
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

/** Polished gold (or gold-outlined) button: gradient face over a thin darker edge that sinks when pressed. */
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
        {variant === 'gold' && (
          <View pointerEvents="none" className="absolute inset-x-3 top-0.5 h-2/5 rounded-full bg-gradient-gloss" />
        )}
        {style.shine && !isInactive && <Shine width={width} />}
        {loading ? (
          <ActivityIndicator color={iconColor} />
        ) : (
          <>
            {icon}
            {!iconOnly && (
              // Gold buttons always use the serif heading face; outline buttons keep the sans label.
              <AppText variant={variant === 'gold' ? 'h3' : sizing.text} tone={style.tone} numberOfLines={1} adjustsFontSizeToFit>
                {label}
              </AppText>
            )}
            {/* Pinned to the right edge so the label stays centred, as on the reference design. */}
            {TrailingIcon && (
              <View className="absolute right-5">
                <TrailingIcon size={sizing.icon} color={iconColor} strokeWidth={2.75} />
              </View>
            )}
          </>
        )}
      </Animated.View>
    </BouncyPressable>
  );
}

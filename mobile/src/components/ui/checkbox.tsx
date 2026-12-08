import { Check } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { ZoomIn, ZoomOut } from 'react-native-reanimated';

import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { useThemeColor } from '@/hooks/use-theme-color';
import { duration, pressScale } from '@/theme/motion';
import { cn } from '@/utils/class-names';

export interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  accessibilityLabel: string;
  /** Inline content next to the box, e.g. text with links. */
  children?: ReactNode;
  invalid?: boolean;
}

/** Chunky gold checkbox with a pop-in tick. */
export function Checkbox({ checked, onChange, accessibilityLabel, children, invalid = false }: CheckboxProps) {
  const tickColor = useThemeColor('--color-text-on-gold');

  return (
    <View className="flex-row items-center gap-2.5">
      <BouncyPressable
        accessibilityRole="checkbox"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ checked }}
        hitSlop={10}
        scaleTo={pressScale.button}
        onPress={() => onChange(!checked)}
        className={cn(
          'size-6 items-center justify-center rounded-sm border-2',
          checked ? 'border-gold-light bg-gradient-gold' : 'bg-input-light',
          !checked && (invalid ? 'border-error' : 'border-input-light-border'),
        )}>
        {checked && (
          <Animated.View entering={ZoomIn.duration(duration.fast)} exiting={ZoomOut.duration(duration.instant)}>
            <Check size={16} color={tickColor} strokeWidth={3.5} />
          </Animated.View>
        )}
      </BouncyPressable>
      <View className="flex-1 flex-row flex-wrap items-center">{children}</View>
    </View>
  );
}

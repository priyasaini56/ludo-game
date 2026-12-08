import type { ReactNode } from 'react';
import { View, type ViewProps } from 'react-native';
import Animated, { type AnimatedProps } from 'react-native-reanimated';

import { cn } from '@/utils/class-names';

export interface CardProps extends Pick<AnimatedProps<ViewProps>, 'entering' | 'exiting'> {
  children: ReactNode;
  className?: string;
  contentClassName?: string;
}

/** Small gold diamond that marks the middle of a frame's top and bottom edges. */
function FrameJewel({ className }: { className: string }) {
  return <View className={cn('absolute h-2.5 w-2.5 rotate-45 self-center border border-gold-pale bg-gold', className)} />;
}

/** Dark glass panel inside a thin polished-gold frame; use for forms and game panels. */
export function Card({ children, className, contentClassName, entering, exiting }: CardProps) {
  return (
    <Animated.View
      entering={entering}
      exiting={exiting}
      className={cn('rounded-card border border-gold-line bg-gold-faint p-0.5 shadow-card', className)}>
      <View
        className={cn(
          'gap-4 overflow-hidden rounded-card-inner border border-gold-faint bg-gradient-glass p-5',
          contentClassName,
        )}>
        <View pointerEvents="none" className="absolute inset-x-0 top-0 h-16 bg-gradient-gloss opacity-10" />
        {children}
      </View>
      <FrameJewel className="-top-1.5" />
      <FrameJewel className="-bottom-1.5" />
    </Animated.View>
  );
}

import type { ReactNode } from 'react';
import { View, type ViewProps } from 'react-native';
import Animated, { type AnimatedProps } from 'react-native-reanimated';

import { cn } from '@/utils/class-names';

export interface CardProps extends Pick<AnimatedProps<ViewProps>, 'entering' | 'exiting'> {
  children: ReactNode;
  className?: string;
  contentClassName?: string;
}

/** Royal panel framed by a glossy gold rim; use for forms, rewards and game panels. */
export function Card({ children, className, contentClassName, entering, exiting }: CardProps) {
  return (
    <Animated.View
      entering={entering}
      exiting={exiting}
      className={cn('rounded-card bg-gradient-gold-rim p-1 shadow-card', className)}>
      <View
        className={cn(
          'gap-4 overflow-hidden rounded-card-inner border-2 border-royal-glow bg-gradient-card p-5',
          contentClassName,
        )}>
        <View pointerEvents="none" className="absolute inset-x-0 top-0 h-24 bg-gradient-gloss opacity-40" />
        {children}
      </View>
    </Animated.View>
  );
}

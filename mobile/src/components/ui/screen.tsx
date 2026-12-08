import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SceneBackground, type SceneVariant } from '@/components/scene/scene-background';
import { cn } from '@/utils/cn';

export interface ScreenProps {
  children: ReactNode;
  scene?: SceneVariant;
  /** Scrollable content for forms and long pages; keyboard-aware either way. */
  scroll?: boolean;
  contentClassName?: string;
}

/** Root wrapper for every screen: storybook scene backdrop, safe-area padding and keyboard handling. */
export function Screen({ children, scene = 'royal', scroll = false, contentClassName }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const safeAreaStyle = { paddingTop: insets.top, paddingBottom: insets.bottom };
  const contentClasses = cn('w-full max-w-md self-center px-5', contentClassName);

  return (
    <View className="flex-1 bg-royal-deep">
      <SceneBackground variant={scene} />
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {scroll ? (
          <ScrollView
            className="flex-1"
            contentContainerClassName="flex-grow"
            contentContainerStyle={safeAreaStyle}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            <View className={cn('flex-1', contentClasses)}>{children}</View>
          </ScrollView>
        ) : (
          <View className={cn('flex-1', contentClasses)} style={safeAreaStyle}>
            {children}
          </View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

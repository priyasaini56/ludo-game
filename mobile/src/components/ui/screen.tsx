import type { ReactNode, RefObject } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SceneBackground } from '@/components/scene/scene-background';
import { cn } from '@/utils/class-names';

export interface ScreenProps {
  children: ReactNode;
  /** Top of the palace's hanging banners as a fraction of screen height; omit for no banners. */
  bannerTop?: number;
  /** Just the glowing night sky, without the palace arch and pillars. */
  plainBackdrop?: boolean;
  /** Absolute-positioned scenery drawn above the backdrop and behind the content. */
  decor?: ReactNode;
  /** Scrollable content for forms and long pages; keyboard-aware either way. */
  scroll?: boolean;
  /** With `scroll`, lets the screen scroll itself (e.g. to jump to a section). */
  scrollRef?: RefObject<ScrollViewInstance | null>;
  contentClassName?: string;
  /** Pinned below the content; it must pad itself for the bottom safe area, which the content then skips. */
  footer?: ReactNode;
}

export function Screen({ children, bannerTop, plainBackdrop = false, decor, scroll = false, scrollRef, contentClassName, footer }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const safeAreaStyle = { paddingTop: insets.top, paddingBottom: footer ? 0 : insets.bottom };
  const contentClasses = cn('w-full max-w-md self-center px-5', contentClassName);

  return (
    <View className="flex-1 bg-night-deep">
      <SceneBackground bannerTop={bannerTop} plain={plainBackdrop} />
      {decor}
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {scroll ? (
          <ScrollView
            ref={scrollRef}
            className="flex-1"
            contentContainerClassName="flex-grow"
            contentContainerStyle={safeAreaStyle}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            <View className={cn('flex-1', contentClasses)}>{children}</View>
          </ScrollView>
        ) : (
          // Safe-area insets live on the outer view so screens can still add their own padding.
          <View className="flex-1" style={safeAreaStyle}>
            <View className={cn('flex-1', contentClasses)}>{children}</View>
          </View>
        )}
      </KeyboardAvoidingView>
      {footer}
    </View>
  );
}

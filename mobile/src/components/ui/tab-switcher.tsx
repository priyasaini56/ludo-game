import { useEffect, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { pressScale, spring } from '@/theme/motion';

export interface TabOption<T extends string> {
  value: T;
  label: string;
}

export interface TabSwitcherProps<T extends string> {
  tabs: readonly TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

const TRACK_PADDING = 4;

/** Pill tab switcher with a gold thumb that springs between options. */
export function TabSwitcher<T extends string>({ tabs, value, onChange }: TabSwitcherProps<T>) {
  const [trackWidth, setTrackWidth] = useState(0);
  const activeIndex = Math.max(0, tabs.findIndex((tab) => tab.value === value));
  const tabWidth = tabs.length > 0 ? (trackWidth - TRACK_PADDING * 2) / tabs.length : 0;
  const position = useSharedValue(activeIndex);

  useEffect(() => {
    position.set(withSpring(activeIndex, spring.press));
  }, [activeIndex, position]);

  const thumbStyle = useAnimatedStyle(() => ({
    width: tabWidth,
    transform: [{ translateX: position.get() * tabWidth }],
  }));

  const handleLayout = (event: LayoutChangeEvent) => {
    setTrackWidth(event.nativeEvent.layout.width);
  };

  return (
    <View
      accessibilityRole="tablist"
      onLayout={handleLayout}
      className="h-12 flex-row rounded-full border-2 border-royal-glow bg-tab-track"
      style={{ padding: TRACK_PADDING }}>
      {trackWidth > 0 && (
        <Animated.View
          className="absolute rounded-full border-2 border-gold-light bg-gradient-gold shadow-glow-gold"
          style={[{ top: TRACK_PADDING, bottom: TRACK_PADDING, left: TRACK_PADDING }, thumbStyle]}
        />
      )}
      {tabs.map((tab, index) => {
        const isActive = index === activeIndex;
        return (
          <BouncyPressable
            key={tab.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            scaleTo={pressScale.subtle}
            onPress={() => onChange(tab.value)}
            className="flex-1 items-center justify-center">
            <AppText variant="h3" tone={isActive ? 'onGold' : 'soft'}>
              {tab.label}
            </AppText>
          </BouncyPressable>
        );
      })}
    </View>
  );
}

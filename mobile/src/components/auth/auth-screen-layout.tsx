import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LudoArenaLogo } from '@/components/common/ludo-arena-logo';
import { MASCOTS_ON_BOARD_ASPECT, MascotsOnBoard } from '@/components/game/splash-artwork';
import { GoldenArch } from '@/components/scene/golden-arch';
import { AppText } from '@/components/ui/app-text';
import { Card } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { TabSwitcher, type TabOption } from '@/components/ui/tab-switcher';
import { useIsSmallScreen } from '@/hooks/use-small-screen';
import { enter } from '@/theme/motion';
import { cn } from '@/utils/class-names';

/** Hero mascots are skipped when the free space would make them smaller than this. */
const MIN_HERO_WIDTH = 120;
const MAX_HERO_WIDTH = 340;
/** How far the board tucks behind the card's top edge. */
const HERO_TUCK = 14;

export type AuthTab = 'login' | 'signup';

const AUTH_TABS: readonly TabOption<AuthTab>[] = [
  { value: 'login', label: 'Login' },
  { value: 'signup', label: 'Sign Up' },
];

export interface AuthScreenLayoutProps {
  activeTab: AuthTab;
  title: string;
  subtitle: string;
  children: ReactNode;
  /** Tighter card and smaller logo, for longer forms that still need room for the mascot hero. */
  dense?: boolean;
  /** Mascots and dice standing at the bottom-left and bottom-right of the screen. */
  cornerLeft?: ReactNode;
  cornerRight?: ReactNode;
}

/** Fixed (non-scrolling) auth layout: castle arch with banners, logo, mascot hero (when it fits) and a gold-rimmed card with tabs. */
export function AuthScreenLayout({
  activeTab,
  title,
  subtitle,
  children,
  dense = false,
  cornerLeft,
  cornerRight,
}: AuthScreenLayoutProps) {
  const insets = useSafeAreaInsets();
  const compact = useIsSmallScreen();
  const tight = compact || dense;
  const { width } = useWindowDimensions();
  const [heroSpace, setHeroSpace] = useState(0);
  const heroWidth = Math.min((heroSpace + HERO_TUCK) / MASCOTS_ON_BOARD_ASPECT, width * 0.8, MAX_HERO_WIDTH);

  const handleHeroLayout = (event: LayoutChangeEvent) => {
    setHeroSpace(event.nativeEvent.layout.height);
  };

  const handleTabChange = (tab: AuthTab) => {
    if (tab === activeTab) return;
    router.replace(tab === 'login' ? '/login' : '/signup');
  };

  return (
    <Screen
      scene="royal"
      decor={<GoldenArch top={insets.top + (compact ? 18 : 30)} />}
      contentClassName="px-6">
      <View className="items-center">
        <LudoArenaLogo width={compact ? 160 : dense ? 175 : 230} />
      </View>

      {/* Free space between logo and card; filled by the mascot hero when it fits. */}
      <View className="-mt-3 flex-1 items-center justify-end" onLayout={handleHeroLayout}>
        {heroWidth >= MIN_HERO_WIDTH && (
          <View style={{ marginBottom: -HERO_TUCK }}>
            <MascotsOnBoard width={heroWidth} />
          </View>
        )}
      </View>

      <View>
        <Card entering={enter.fadeUp(2)} contentClassName={compact ? 'gap-3 p-4 pb-9' : dense ? 'gap-3 p-5 pb-10' : 'gap-4 p-6 pb-11'}>
          <TabSwitcher tabs={AUTH_TABS} value={activeTab} onChange={handleTabChange} />
          <View className="items-center gap-0.5">
            <AppText variant={tight ? 'h1' : 'display'} align="center" raised>
              {title}
            </AppText>
            <AppText variant="caption" tone="soft" align="center">
              {subtitle}
            </AppText>
          </View>
          {children}
        </Card>
      </View>

      {/* Mascots stand on the ground at the very bottom, overlapping the card's lower corners. */}
      <View pointerEvents="none" className={cn('-mx-2 flex-row items-end justify-between', compact ? '-mt-8' : '-mt-10')}>
        <View className="flex-row items-end">{cornerLeft}</View>
        <View className="flex-row items-end">{cornerRight}</View>
      </View>
    </Screen>
  );
}

import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';

import { BottomNav, type NavTab } from '@/components/common/bottom-nav';
import { HomeHero, heroWidthFor } from '@/components/home/home-arena';
import {
  GameModeGrid,
  HomeTopBar,
  PromoCards,
  RewardsRow,
  type GameMode,
  type PlayerStats,
  type Promo,
  type Reward,
  type TopBarAction,
} from '@/components/home/home-sections';
import { FormMessage } from '@/components/ui/form-message';
import { Screen } from '@/components/ui/screen';
import { useThemeColor } from '@/hooks/use-theme-color';
import { getCachedUser, logOut, restoreSession, type User } from '@/services/auth-service';

const NOTICE_MS = 2500;
const MAX_HERO_WIDTH = 420;
/** Below this the arena would be too small to read, so short phones scroll instead of shrinking it further. */
const MIN_HERO_WIDTH = 280;
/** Horizontal padding of the home content (`px-3`). */
const CONTENT_PADDING = 12;
/** Rough share of the window left for the arena once the bars, cards and rows take their space. */
const HERO_SHARE_OF_SCREEN = 0.42;
/** Top of the palace banners, as a fraction of screen height: they hang beside the logo. */
const BANNER_TOP = 0.1;

// The server doesn't track progress or a wallet yet, so every player starts from these honest defaults.
const NEW_PLAYER_STATS: PlayerStats = { level: 1, xp: 0, xpGoal: 1000, coins: 0, gems: 0 };

// Features that aren't built yet announce themselves instead of doing nothing.
const COMING_SOON: Record<'online' | TopBarAction | GameMode | Promo | Reward, string> = {
  online: 'Online matchmaking',
  coins: 'The coin store',
  gems: 'The diamond store',
  gifts: 'Gifts',
  notifications: 'Notifications',
  friends: 'Play with Friends',
  bot: 'Playing with AI',
  tournaments: 'Tournaments',
  season: 'The Season Pass',
  daily: 'Daily rewards',
  missions: 'Missions',
  events: 'Events',
  leaderboard: 'The leaderboard',
  shop: 'The shop',
  achievements: 'Achievements',
};
const TAB_NAMES: Record<Exclude<NavTab, 'home'>, string> = {
  games: 'The Games tab',
  friends: 'The Friends tab',
  profile: 'Your profile',
};

/** Lobby shown after login or sign-up: player bar, the palace arena with Play Online, game modes, promos and rewards. */
export default function HomeScreen() {
  const [user, setUser] = useState<User | null>(getCachedUser);
  const [notice, setNotice] = useState<string | null>(null);
  const [heroSpace, setHeroSpace] = useState(0);
  const { width, height } = useWindowDimensions();
  const spinnerColor = useThemeColor('--color-gold');
  const maxHeroWidth = Math.min(width - CONTENT_PADDING * 2, MAX_HERO_WIDTH);
  // Decided from the window, not the measured space, so switching modes can't cause a layout loop.
  const fitsOnOneScreen = heroWidthFor(height * HERO_SHARE_OF_SCREEN, maxHeroWidth) >= MIN_HERO_WIDTH;
  const heroWidth = fitsOnOneScreen ? heroWidthFor(heroSpace, maxHeroWidth) : maxHeroWidth;

  // Opened without a session in memory (e.g. a web refresh): restore it or send the player to login.
  useEffect(() => {
    if (user) return;
    let active = true;
    void restoreSession().then((restored) => {
      if (!active) return;
      if (restored) setUser(restored);
      else router.replace('/login');
    });
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  const announceComingSoon = (key: keyof typeof COMING_SOON) => setNotice(`${COMING_SOON[key]} is coming soon!`);
  const handleTabSelect = (tab: NavTab) => {
    if (tab !== 'home') setNotice(`${TAB_NAMES[tab]} is coming soon!`);
  };
  const handleHeroLayout = (event: LayoutChangeEvent) => setHeroSpace(event.nativeEvent.layout.height);

  const handleLogOut = async () => {
    await logOut();
    router.replace('/login');
  };

  if (!user) {
    return (
      <Screen>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={spinnerColor} accessibilityLabel="Loading your account" />
        </View>
      </Screen>
    );
  }

  return (
    <Screen
      bannerTop={BANNER_TOP}
      scroll={!fitsOnOneScreen}
      contentClassName="gap-2.5 px-3 pt-2 pb-10"
      footer={
        <View>
          {notice && (
            <View pointerEvents="none" className="absolute inset-x-5 bottom-full mb-12">
              <FormMessage message={notice} tone="info" />
            </View>
          )}
          <BottomNav active="home" onSelect={handleTabSelect} onPlay={() => announceComingSoon('online')} />
        </View>
      }>
      <HomeTopBar name={user.name} stats={NEW_PLAYER_STATS} onAction={announceComingSoon} onLogOut={handleLogOut} />

      {/* Whatever height is left after the fixed sections goes to the arena, so the screen never scrolls. */}
      <View className={fitsOnOneScreen ? 'flex-1 items-center justify-center' : 'items-center'} onLayout={handleHeroLayout}>
        {heroWidth > 0 && <HomeHero width={heroWidth} onPlayOnline={() => announceComingSoon('online')} />}
      </View>

      <GameModeGrid onSelect={announceComingSoon} />
      <PromoCards seasonLevel={NEW_PLAYER_STATS.level} onSelect={announceComingSoon} />
      <RewardsRow onSelect={announceComingSoon} />
    </Screen>
  );
}

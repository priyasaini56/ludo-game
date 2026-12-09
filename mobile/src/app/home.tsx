import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';

import { BottomNav, goToTab } from '@/components/common/bottom-nav';
import { HomeHero, heroWidthFor } from '@/components/home/home-arena';
import {
  GameModeGrid,
  HomeTopBar,
  PromoCards,
  RewardsRow,
  type PlayerStats,
  type Promo,
  type Reward,
  type TopBarAction,
} from '@/components/home/home-sections';
import { FormMessage } from '@/components/ui/form-message';
import { Screen } from '@/components/ui/screen';
import { useThemeColor } from '@/hooks/use-theme-color';
import { getCachedUser, restoreSession, type User } from '@/services/auth-service';
import { fetchMyRecord, goOnline, type PlayerRecord } from '@/services/player-service';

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

/** Wins and wallet for the top bar, from the player's saved totals (all zero until they load). */
function toHomeStats(record: PlayerRecord | null): PlayerStats {
  return { wins: record?.wins ?? 0, coins: record?.coins ?? 0, gems: record?.gems ?? 0 };
}

// Features that aren't built yet announce themselves instead of doing nothing.
const COMING_SOON: Record<'online' | TopBarAction | Promo | Exclude<Reward, 'leaderboard'>, string> = {
  online: 'Online matchmaking',
  coins: 'The coin store',
  gems: 'The diamond store',
  gifts: 'Gifts',
  notifications: 'Notifications',
  tournaments: 'Tournaments',
  season: 'The Season Pass',
  daily: 'Daily rewards',
  missions: 'Missions',
  events: 'Events',
  shop: 'The shop',
  achievements: 'Achievements',
};

/** Lobby shown after login or sign-up: player bar, the palace arena with Play Online, game modes, promos and rewards. */
export default function HomeScreen() {
  const [user, setUser] = useState<User | null>(getCachedUser);
  const [notice, setNotice] = useState<string | null>(null);
  const [heroSpace, setHeroSpace] = useState(0);
  const [record, setRecord] = useState<PlayerRecord | null>(null);
  const stats = toHomeStats(record);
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

  // Show this player as online to friends, and refresh wins and wallet whenever home comes back into view (e.g. after a game).
  useEffect(() => {
    if (user) goOnline(user.id);
  }, [user]);
  useFocusEffect(
    useCallback(() => {
      if (!user) return;
      let active = true;
      fetchMyRecord().then(
        (loaded) => active && setRecord(loaded),
        () => undefined, // Keep the last numbers shown; the Profile page reports load errors.
      );
      return () => {
        active = false;
      };
    }, [user]),
  );

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  const announceComingSoon = (key: keyof typeof COMING_SOON) => setNotice(`${COMING_SOON[key]} is coming soon!`);
  const handleHeroLayout = (event: LayoutChangeEvent) => setHeroSpace(event.nativeEvent.layout.height);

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
          <BottomNav active="home" onSelect={(tab) => goToTab(tab, 'home')} onPlay={() => router.push('/play/game-modes')} />
        </View>
      }>
      <HomeTopBar
        name={user.name}
        stats={stats}
        onAction={announceComingSoon}
        onOpenProfile={() => goToTab('profile', 'home')}
        onOpenSettings={() => router.push('/settings')}
      />

      {/* Whatever height is left after the fixed sections goes to the arena, so the screen never scrolls. */}
      <View className={fitsOnOneScreen ? 'flex-1 items-center justify-center' : 'items-center'} onLayout={handleHeroLayout}>
        {heroWidth > 0 && <HomeHero width={heroWidth} onPlayOnline={() => announceComingSoon('online')} />}
      </View>

      <GameModeGrid onSelect={(mode) => router.push(mode === 'friends' ? '/play/with-friends' : '/play/with-ai')} />
      <PromoCards onSelect={announceComingSoon} />
      <RewardsRow onSelect={(reward) => (reward === 'leaderboard' ? router.push('/leaderboard') : announceComingSoon(reward))} />
    </Screen>
  );
}

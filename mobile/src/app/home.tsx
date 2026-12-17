import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';

import { BottomNav, goToTab } from '@/components/common/bottom-nav';
import { HomeHero, heroWidthFor } from '@/components/home/home-arena';
import {
  GameModeGrid,
  HomeTopBar,
  RejoinBanner,
  RewardsRow,
  WelcomeKitModal,
  type GameMode,
  type PlayerStats,
  type TopBarAction,
} from '@/components/home/home-sections';
import { FormMessage } from '@/components/ui/form-message';
import { Screen } from '@/components/ui/screen';
import { useThemeColor } from '@/hooks/use-theme-color';
import { getCachedUser, restoreSession, verifySession, type User } from '@/services/auth-service';
import { takePendingInvite } from '@/services/invite-service';
import { fetchMyRecord, goOnline, markWelcomeKitSeen, shouldShowWelcomeKit, type PlayerRecord } from '@/services/player-service';
import { fetchMyRooms, type MyRoom, type Room } from '@/services/room-service';

const NOTICE_MS = 2500;
const MAX_HERO_WIDTH = 420;
/** Below this the arena would be too small to read, so short phones scroll instead of shrinking it further. */
const MIN_HERO_WIDTH = 280;
/** Must match the content's `px-3` class. */
const CONTENT_PADDING = 12;
/** Rough share of the window left for the arena once the bars, cards and rows take their space. */
const HERO_SHARE_OF_SCREEN = 0.42;
/** Top of the palace banners, as a fraction of screen height: they hang beside the logo. */
const BANNER_TOP = 0.1;

const GAME_MODE_ROUTES = {
  friends: '/play/with-friends',
  'team-up': '/play/team-up',
  'multi-color': '/play/multi-color',
  'pass-and-play': '/play/pass-and-play',
} as const satisfies Record<GameMode, string>;

/** All zero until the player's saved totals load. */
function toHomeStats(record: PlayerRecord | null): PlayerStats {
  return { score: record?.score ?? 0, coins: record?.coins ?? 0, gems: record?.gems ?? 0 };
}

/** Home offers a way back only into the room this player hosts (one at most); rooms they joined are in With Friends. */
function pickHostedRoom(rooms: readonly MyRoom[]): MyRoom | null {
  return rooms.find((mine) => mine.isHost) ?? null;
}

/** A lobby that hasn't started opens its waiting room; a running game opens the board. */
function rejoinRoom(room: Room) {
  if (room.status === 'waiting') router.push({ pathname: '/play/room/[roomId]', params: { roomId: room.id } });
  else router.push({ pathname: '/game/[roomId]', params: { roomId: room.id } });
}

// Features that aren't built yet announce themselves instead of doing nothing.
const COMING_SOON: Record<TopBarAction, string> = {
  coins: 'The coin store',
  gems: 'The diamond store',
  gifts: 'Gifts',
  notifications: 'Notifications',
};

/** The arena's Play Online button starts a match against the AI. */
export default function HomeScreen() {
  const [user, setUser] = useState<User | null>(getCachedUser);
  const [notice, setNotice] = useState<string | null>(null);
  const [heroSpace, setHeroSpace] = useState(0);
  const [record, setRecord] = useState<PlayerRecord | null>(null);
  const [hostedRoom, setHostedRoom] = useState<MyRoom | null>(null);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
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

  // An invite link opened before logging in waits until now, then goes straight to that room.
  useEffect(() => {
    if (!user) return;
    void takePendingInvite().then((code) => {
      if (code) router.push({ pathname: '/join/[code]', params: { code } });
    });
  }, [user]);

  // Show this player as online, and refresh score and wallet whenever home regains focus (e.g. after a game).
  useEffect(() => {
    if (user) goOnline(user.id);
  }, [user]);
  useFocusEffect(
    useCallback(() => {
      if (!user) return;
      let active = true;
      void verifySession();
      fetchMyRecord()
        .then((loaded) => {
          if (active) setRecord(loaded);
          // Loading the record is what gives a new player their welcome gift, so check for the popup after it.
          return shouldShowWelcomeKit();
        })
        .then(
          (show) => active && show && setWelcomeOpen(true),
          () => undefined, // Keep the last numbers shown; the Profile page reports load errors.
        );
      // The host of a room they stepped away from (but never closed) gets a Rejoin banner.
      fetchMyRooms().then(
        (rooms) => active && setHostedRoom(pickHostedRoom(rooms)),
        () => undefined, // Without the list the banner just stays hidden; With Friends shows the error.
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
        userId={user.id}
        name={user.name}
        stats={stats}
        onAction={announceComingSoon}
        onOpenProfile={() => goToTab('profile', 'home')}
        onOpenSettings={() => router.push('/settings')}
      />

      {hostedRoom && (
        <RejoinBanner
          hostId={hostedRoom.room.hostId}
          roomName={hostedRoom.room.name}
          code={hostedRoom.room.code}
          playing={hostedRoom.room.status === 'playing'}
          onRejoin={() => rejoinRoom(hostedRoom.room)}
        />
      )}

      {/* Whatever height is left after the fixed sections goes to the arena, so the screen never scrolls. */}
      <View className={fitsOnOneScreen ? 'flex-1 items-center justify-center' : 'items-center'} onLayout={handleHeroLayout}>
        {heroWidth > 0 && <HomeHero width={heroWidth} onPlayOnline={() => router.push('/play/with-ai')} />}
      </View>

      <GameModeGrid
        onSelect={(mode) => router.push(GAME_MODE_ROUTES[mode])}
      />
      <RewardsRow
        onSelect={(reward) => {
          if (reward === 'leaderboard') router.push('/leaderboard');
          else if (reward === 'daily') router.push('/rewards');
          else if (reward === 'achievements') router.push('/achievements');
          else router.push('/shop');
        }}
      />
      <WelcomeKitModal
        visible={welcomeOpen}
        name={user.name}
        onCollect={() => {
          setWelcomeOpen(false);
          void markWelcomeKitSeen().catch(() => undefined);
        }}
      />
    </Screen>
  );
}

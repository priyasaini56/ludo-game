import '@/global.css';

import { useFonts } from 'expo-font';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { useThemeColor } from '@/hooks/use-theme-color';
import { watchSession } from '@/services/auth-service';
import { preloadSounds } from '@/services/game-sounds';
import { goOffline } from '@/services/player-service';
import { appFonts } from '@/theme/fonts';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(appFonts);
  const background = useThemeColor('--color-night-deep');
  const isReady = fontsLoaded || fontError !== null;

  useEffect(() => {
    if (isReady) void SplashScreen.hideAsync();
  }, [isReady]);

  // Load sounds once at start-up so the first button tap or dice roll isn't late.
  useEffect(() => {
    preloadSounds();
  }, []);
  useEffect(
    () =>
      watchSession(() => {
        goOffline();
        if (router.canDismiss()) router.dismissAll();
        router.replace('/login');
      }),
    [],
  );

  if (!isReady) return null;

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          contentStyle: { backgroundColor: background },
        }}
      />
    </>
  );
}

import { router } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Logo } from '@/components/common/logo';
import { MascotParade } from '@/components/game/mascot-parade';
import { AppText } from '@/components/ui/app-text';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Screen } from '@/components/ui/screen';
import { useSplashProgress } from '@/hooks/use-splash-progress';
import { enter } from '@/theme/motion';

/** Branded splash: logo, bouncing mascots and a loading bar, then hands off to login. */
export default function SplashScreen() {
  const goToLogin = useCallback(() => router.replace('/login'), []);
  const progress = useSplashProgress(goToLogin);
  const percent = Math.round(progress * 100);

  return (
    <Screen scene="sky" contentClassName="justify-between py-10">
      <View className="items-center pt-6">
        <Logo width={300} />
      </View>

      <MascotParade size={78} />

      <Animated.View entering={enter.fadeUp(6)} className="gap-2 rounded-card bg-tab-track p-4">
        <View className="flex-row items-center justify-between">
          <AppText variant="h3" raised>
            Loading the Arena...
          </AppText>
          <AppText variant="h3" tone="gold" raised>
            {percent}%
          </AppText>
        </View>
        <ProgressBar progress={progress} accessibilityLabel="Loading the arena" />
      </Animated.View>
    </Screen>
  );
}

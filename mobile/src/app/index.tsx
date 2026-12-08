import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Animated from 'react-native-reanimated';

import { LudoArenaLogo } from '@/components/common/ludo-arena-logo';
import { MascotsOnBoard, TrophyOnPedestal } from '@/components/game/splash-artwork';
import { HotAirBalloon } from '@/components/scene/hot-air-balloon';
import { CornerLeaves } from '@/components/scene/corner-leaves';
import { AppText } from '@/components/ui/app-text';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Screen } from '@/components/ui/screen';
import { useIsSmallScreen } from '@/hooks/use-small-screen';
import { useSplashProgress } from '@/hooks/use-splash-progress';
import { enter } from '@/theme/motion';

/** Stage width as a fraction of the screen, leaving breathing room at the edges. */
const STAGE_SCALE = 0.9;
const MAX_STAGE_WIDTH = 420;
const MAX_TROPHY_HEIGHT = 140;
const MIN_TROPHY_HEIGHT = 70;

function SplashDecor() {
  return (
    <>
      <CornerLeaves side="left" className="-top-6 -left-10" size={130} />
      <CornerLeaves side="right" className="-top-6 -right-10" size={130} />
      <HotAirBalloon size={38} className="top-[10%] right-[14%]" />
    </>
  );
}

/** Branded splash: logo, trophy centerpiece, cheering mascots on a Ludo board and a loading bar, then hands off to login. */
export default function SplashScreen() {
  const compact = useIsSmallScreen();
  const { width } = useWindowDimensions();
  const goToLogin = useCallback(() => router.replace('/login'), []);
  const progress = useSplashProgress(goToLogin);
  const stageWidth = Math.min(width * (compact ? 0.86 : STAGE_SCALE), MAX_STAGE_WIDTH);
  const [middleHeight, setMiddleHeight] = useState(0);
  const trophyHeight = Math.min(middleHeight * 0.92, MAX_TROPHY_HEIGHT);

  const handleMiddleLayout = (event: LayoutChangeEvent) => {
    setMiddleHeight(event.nativeEvent.layout.height);
  };

  return (
    <Screen scene="sky" decor={<SplashDecor />} contentClassName="px-6 pt-4 pb-6">
      <View className="items-center">
        <LudoArenaLogo width={compact ? 220 : 260} />
      </View>

      <View className="flex-1 items-center justify-center" onLayout={handleMiddleLayout}>
        {trophyHeight >= MIN_TROPHY_HEIGHT && <TrophyOnPedestal height={trophyHeight} />}
      </View>

      <View className="-mx-6 items-center">
        <MascotsOnBoard width={stageWidth} />
      </View>

      <Animated.View entering={enter.fade(6)} className="mt-4 gap-2 px-6">
        <View className="flex-row items-center justify-between">
          <AppText variant="caption" raised>
            Loading the Arena...
          </AppText>
          <AppText variant="caption" tone="gold" raised>
            {Math.round(progress * 100)}%
          </AppText>
        </View>
        <ProgressBar progress={progress} accessibilityLabel="Loading the arena" />
      </Animated.View>
    </Screen>
  );
}

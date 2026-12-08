import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { LudoArenaLogo } from '@/components/common/ludo-arena-logo';
import { GlowingDice, PAWN_LINEUP_ASPECT, PawnLineup } from '@/components/game/board-stage';
import { AppText } from '@/components/ui/app-text';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Screen } from '@/components/ui/screen';
import { useSplashProgress } from '@/hooks/use-splash-progress';
import { restoreSession } from '@/services/auth-service';
import { enter } from '@/theme/motion';

const MAX_LOGO_WIDTH = 290;
const MAX_LINEUP_WIDTH = 480;
/** Gap above the logo as a share of screen height, keeping it inside the arch and clear of any camera cut-out. */
const LOGO_TOP_SHARE = 0.06;
/** Share of the screen height the pawns and board may take. */
const LINEUP_HEIGHT_SHARE = 0.3;
const BANNER_TOP = 0.12;
/** Where the back pawns' heads are, as a share of the lineup height: the die floats just above them. */
const PAWN_HEADS_SHARE = 0.26;

/**
 * Branded splash: logo in the palace arch, the welcome message, a glowing die floating above the four pawns
 * on their board, and a loading bar. Then it hands off to home (saved login) or login on its own.
 */
export default function SplashScreen() {
  const { width, height } = useWindowDimensions();
  // Checks for a saved login while the loading bar plays, so returning players skip the login screen.
  const [sessionCheck] = useState(restoreSession);
  const goToNextScreen = useCallback(async () => {
    const user = await sessionCheck;
    router.replace(user ? '/home' : '/login');
  }, [sessionCheck]);
  const progress = useSplashProgress(goToNextScreen);
  const logoWidth = Math.min(width * 0.62, MAX_LOGO_WIDTH);
  const lineupWidth = Math.min(width, MAX_LINEUP_WIDTH, (height * LINEUP_HEIGHT_SHARE) / PAWN_LINEUP_ASPECT);
  const lineupHeight = lineupWidth * PAWN_LINEUP_ASPECT;
  const diceSize = Math.min(width * 0.36, height * 0.17);

  return (
    <Screen bannerTop={BANNER_TOP} contentClassName="px-6 pb-6">
      <View style={{ height: height * LOGO_TOP_SHARE }} />

      <View className="items-center">
        <LudoArenaLogo width={logoWidth} />
      </View>

      <Animated.View entering={enter.fade(2)} className="mt-3 items-center gap-1.5">
        <AppText variant="h1" tone="heading" align="center" raised>
          {'Play Ludo\nAnytime, Anywhere'}
        </AppText>
        <AppText variant="body" tone="soft" align="center">
          {'Challenge friends, join tournaments\nand win exciting rewards'}
        </AppText>
      </Animated.View>

      <View className="flex-1" />

      {/* The die hovers in the light between the back pawns, as on the reference. */}
      <View className="-mx-6 items-center" style={{ paddingTop: Math.max(0, diceSize * 0.85 - lineupHeight * PAWN_HEADS_SHARE) }}>
        <PawnLineup width={lineupWidth} />
        <View className="absolute top-0 self-center">
          <GlowingDice size={diceSize} />
        </View>
      </View>

      <Animated.View entering={enter.fade(4)} className="mt-2 gap-2 px-4">
        <View className="flex-row items-center justify-between">
          <AppText variant="caption" tone="soft">
            Entering the Arena...
          </AppText>
          <AppText variant="caption" tone="gold">
            {Math.round(progress * 100)}%
          </AppText>
        </View>
        <ProgressBar progress={progress} accessibilityLabel="Loading the arena" />
      </Animated.View>
    </Screen>
  );
}

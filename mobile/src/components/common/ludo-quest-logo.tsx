import { Image } from 'expo-image';
import Animated from 'react-native-reanimated';

import logoArt from '@/assets/images/ludoquest-logo.png';
import { enter } from '@/theme/motion';

/** Size of the artwork in assets/images/ludoquest-logo.png. */
const ART_WIDTH = 694;
const ART_HEIGHT = 388;

export const LOGO_ASPECT = ART_HEIGHT / ART_WIDTH;

export interface LudoQuestLogoProps {
  width?: number;
}

/** The LudoQuest wordmark: crown, gold lettering, red ribbon and dice. */
export function LudoQuestLogo({ width = 260 }: LudoQuestLogoProps) {
  return (
    <Animated.View entering={enter.pop()} accessibilityRole="header" accessibilityLabel="LudoQuest">
      <Image source={logoArt} style={{ width, height: width * LOGO_ASPECT }} contentFit="contain" accessibilityIgnoresInvertColors />
    </Animated.View>
  );
}

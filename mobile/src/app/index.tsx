import { router } from 'expo-router';
import { Crown, Gift, Trophy, Users, type LucideIcon } from 'lucide-react-native';
import { Fragment, useCallback, useEffect, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { LudoQuestLogo } from '@/components/common/ludo-quest-logo';
import { SPLASH_ARENA_ASPECT, SplashArena } from '@/components/game/board-stage';
import { AppText } from '@/components/ui/app-text';
import { Screen } from '@/components/ui/screen';
import { useSplashProgress } from '@/hooks/use-splash-progress';
import { useThemeColor, useThemeColors, type ColorToken } from '@/hooks/use-theme-color';
import { restoreSession } from '@/services/auth-service';
import { BANNER_FONT_FAMILY } from '@/theme/fonts';
import { enter } from '@/theme/motion';

const MAX_LOGO_WIDTH = 260;
const MAX_ARENA_WIDTH = 440;
/** Gap above the logo as a share of screen height, keeping it inside the arch and clear of any camera cut-out. */
const LOGO_TOP_SHARE = 0.05;
const ARENA_HEIGHT_SHARE = 0.32;
const BANNER_TOP = 0.12;

const FEATURES: readonly { icon: LucideIcon; label: string; tint: ColorToken; ring: string }[] = [
  { icon: Users, label: 'Challenge\nFriends', tint: '--color-mode-green', ring: 'border-mode-green' },
  { icon: Trophy, label: 'Join\nTournaments', tint: '--color-gold-light', ring: 'border-gold-light' },
  { icon: Gift, label: 'Win\nRewards', tint: '--color-burgundy-light', ring: 'border-burgundy-light' },
];

/** "Play Ludo" over a tilted gold "Anytime!" plate that swings in, with a gold swoosh and a shine sweeping across it. */
function SplashHeadline({ width }: { width: number }) {
  const [gold, goldPale] = useThemeColors(['--color-gold', '--color-gold-pale']);
  const swing = useSharedValue(0);
  const shine = useSharedValue(0);
  useEffect(() => {
    swing.set(withDelay(450, withTiming(1, { duration: 550, easing: Easing.out(Easing.back(2.2)) })));
    shine.set(withDelay(1200, withRepeat(withSequence(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }), withDelay(1300, withTiming(0, { duration: 0 }))), -1)));
  }, [swing, shine]);
  const plateStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, swing.get() * 2),
    transform: [{ rotate: `${-4 - (1 - swing.get()) * 18}deg` }, { scale: 0.4 + swing.get() * 0.6 }],
  }));
  const shineStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -60 + shine.get() * 260 }, { skewX: '-20deg' }] }));
  const titleSize = Math.min(34, width * 0.09);
  return (
    <Animated.View entering={enter.fadeUp(2)} className="items-center">
      {/* A gold swoosh curling round the headline. */}
      <Svg pointerEvents="none" width={width * 0.9} height={titleSize * 2.6} viewBox="0 0 300 90" style={{ position: 'absolute', top: titleSize * 0.2 }}>
        <Defs>
          <LinearGradient id="splash-swoosh" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={gold} stopOpacity={0} />
            <Stop offset="0.5" stopColor={goldPale} stopOpacity={0.9} />
            <Stop offset="1" stopColor={gold} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Path d="M20 70 C80 96 230 92 282 52 C292 44 286 34 270 34" stroke="url(#splash-swoosh)" strokeWidth={3} fill="none" strokeLinecap="round" />
      </Svg>
      <AppText variant="fancyTitle" tone="heading" align="center" raised style={{ fontSize: titleSize, lineHeight: titleSize * 1.25 }}>
        Play Ludo
      </AppText>
      <Animated.View className="-mt-1 overflow-hidden rounded-input border-2 border-gold-light bg-gradient-gold-rim px-5 shadow-glow-gold" style={plateStyle}>
        <Animated.View pointerEvents="none" className="absolute inset-y-0 left-0 w-10 bg-highlight" style={shineStyle} />
        <AppText
          variant="h1"
          tone="onGold"
          align="center"
          style={{ fontFamily: BANNER_FONT_FAMILY, fontSize: titleSize * 0.9, lineHeight: titleSize * 1.2, textShadowColor: goldPale, textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 1 }}>
          Anytime!
        </AppText>
      </Animated.View>
    </Animated.View>
  );
}

function FeatureItem({ icon: Icon, label, tint, ring, index }: (typeof FEATURES)[number] & { index: number }) {
  const color = useThemeColor(tint);
  return (
    <Animated.View entering={enter.fadeUp(4 + index)} className="flex-1 items-center gap-1">
      <View className={`h-10 w-10 items-center justify-center rounded-full border-2 bg-night-deep ${ring}`}>
        <Icon size={19} color={color} strokeWidth={2.2} />
      </View>
      <AppText variant="micro" tone="soft" align="center">
        {label}
      </AppText>
    </Animated.View>
  );
}

/** The gold loading bar: a light sweeps along the fill, and the percentage sits inside the track. */
function QuestProgress({ progress }: { progress: number }) {
  const gold = useThemeColor('--color-gold-light');
  const sweep = useSharedValue(0);
  useEffect(() => {
    sweep.set(withRepeat(withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.quad) }), -1));
  }, [sweep]);
  const sweepStyle = useAnimatedStyle(() => ({ left: `${-20 + sweep.get() * 120}%` }));
  const percent = Math.round(progress * 100);
  return (
    <Animated.View entering={enter.fade(6)} className="items-center gap-1.5">
      <Crown size={18} color={gold} fill={gold} strokeWidth={1.8} />
      <AppText variant="bodyStrong" tone="heading" style={{ fontFamily: BANNER_FONT_FAMILY }}>
        Starting Your Quest...
      </AppText>
      <View
        accessibilityRole="progressbar"
        accessibilityLabel="Loading LudoQuest"
        accessibilityValue={{ min: 0, max: 100, now: percent }}
        className="h-6 w-full flex-row items-center overflow-hidden rounded-full border-2 border-gold-line bg-night-deep p-0.5">
        <View className="h-full overflow-hidden rounded-full bg-gradient-progress" style={{ width: `${percent}%` }}>
          <View className="absolute inset-x-2 top-0 h-1/2 rounded-full bg-highlight" />
          <Animated.View className="absolute inset-y-0 w-1/5 bg-highlight" style={sweepStyle} />
        </View>
        <AppText variant="micro" tone="heading" className="absolute right-3">
          {percent}%
        </AppText>
      </View>
    </Animated.View>
  );
}

/** Hands off to home (saved login) or login on its own once the loading bar finishes. */
export default function SplashScreen() {
  const { width, height } = useWindowDimensions();
  // Checks for a saved login while the loading bar plays, so returning players skip the login screen.
  const [sessionCheck] = useState(restoreSession);
  const goToNextScreen = useCallback(async () => {
    const user = await sessionCheck;
    router.replace(user ? '/home' : '/login');
  }, [sessionCheck]);
  const progress = useSplashProgress(goToNextScreen);
  const logoWidth = Math.min(width * 0.6, MAX_LOGO_WIDTH);
  const arenaWidth = Math.min(width - 16, MAX_ARENA_WIDTH, (height * ARENA_HEIGHT_SHARE) / SPLASH_ARENA_ASPECT);

  return (
    <Screen bannerTop={BANNER_TOP} contentClassName="px-6 pb-6">
      <View style={{ height: height * LOGO_TOP_SHARE }} />

      <Animated.View entering={enter.pop(0)} className="items-center">
        <LudoQuestLogo width={logoWidth} />
      </Animated.View>

      <View className="mt-2">
        <SplashHeadline width={width - 48} />
      </View>

      <View className="mt-4 flex-row items-stretch px-2">
        {FEATURES.map((feature, index) => (
          <Fragment key={feature.label}>
            {index > 0 && <View className="my-1 w-px bg-gold-line" />}
            <FeatureItem {...feature} index={index} />
          </Fragment>
        ))}
      </View>

      {/* The board sits in the middle of the free space, with room above it for the dice thrown in. */}
      <View className="-mx-6 flex-1 items-center justify-center" style={{ paddingTop: arenaWidth * 0.14 }}>
        <SplashArena width={arenaWidth} />
      </View>

      <View className="mt-3 px-4">
        <QuestProgress progress={progress} />
      </View>
    </Screen>
  );
}

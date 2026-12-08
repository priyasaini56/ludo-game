import { router } from 'expo-router';
import { ArrowLeft, Crown, ShieldCheck, Users, Zap, type LucideIcon } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Defs, Path, RadialGradient, Rect, Stop, Ellipse } from 'react-native-svg';

import { LudoArenaLogo } from '@/components/common/ludo-arena-logo';
import { BOARD_STAGE_ASPECT, BoardStage } from '@/components/game/board-stage';
import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { Card } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { useThemeColor, useThemeColors } from '@/hooks/use-theme-color';
import { useIsSmallScreen } from '@/hooks/use-small-screen';
import { enter } from '@/theme/motion';

/** The board never shrinks below this; on short screens the page scrolls a little instead of hiding it. */
const MIN_HERO_WIDTH = 210;
const MAX_HERO_WIDTH = 330;
/** The die floats above the board, so the hero needs a little more height than the stage itself. */
const HERO_ASPECT = BOARD_STAGE_ASPECT + 0.06;

const FEATURES: readonly { label: string; icon: LucideIcon }[] = [
  { label: 'Fast & Secure\nLogin', icon: Zap },
  { label: 'Fair & Fun\nGameplay', icon: ShieldCheck },
  { label: 'Play with\nFriends', icon: Users },
];

/** Thin gold rule with a crown in the middle. */
function CrownDivider() {
  const gold = useThemeColor('--color-gold-light');
  return (
    <View className="flex-row items-center gap-2 px-16">
      <View className="h-px flex-1 bg-gold-line" />
      <Crown size={16} color={gold} fill={gold} strokeWidth={1.5} />
      <View className="h-px flex-1 bg-gold-line" />
    </View>
  );
}

/** Distant castle silhouette with lit windows, glowing on the horizon behind the feature row. */
function CastleHorizon() {
  const [pillar, pillarDark, gold, goldLight] = useThemeColors([
    '--color-pillar',
    '--color-pillar-dark',
    '--color-gold',
    '--color-gold-light',
  ]);
  return (
    <View pointerEvents="none" className="absolute inset-x-0 -top-6 items-center">
      <Svg width="100%" height={64} viewBox="0 0 360 64" preserveAspectRatio="xMidYMax meet">
        <Defs>
          <RadialGradient id="castle-glow" cx="50%" cy="80%" r="55%">
            <Stop offset="0" stopColor={gold} stopOpacity={0.35} />
            <Stop offset="1" stopColor={gold} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={180} cy={58} rx={170} ry={40} fill="url(#castle-glow)" />
        <Path
          d="M110 64 V44 H120 V36 H126 V44 H140 V28 L146 18 L152 28 V44 H164 V22 L172 8 L180 0 L188 8 L196 22 V44 H208 V28 L214 18 L220 28 V44 H234 V36 H240 V44 H250 V64 Z"
          fill={pillarDark}
        />
        <Path d="M60 64 V52 H72 V46 L78 40 L84 46 V52 H96 V64 Z M264 64 V52 H276 V46 L282 40 L288 46 V52 H300 V64 Z" fill={pillar} />
        {[[176, 26], [146, 34], [214, 34], [180, 44], [124, 50], [236, 50]].map(([x, y]) => (
          <Rect key={`${x}-${y}`} x={x} y={y} width={3.5} height={5} rx={1} fill={goldLight} opacity={0.9} />
        ))}
      </Svg>
    </View>
  );
}

function FeatureRow() {
  const gold = useThemeColor('--color-gold-light');
  return (
    <View className="flex-row items-stretch pt-2">
      {FEATURES.map(({ label, icon: Icon }, index) => (
        <View key={label} className={index > 0 ? 'flex-1 items-center gap-1 border-l border-gold-faint' : 'flex-1 items-center gap-1'}>
          <Icon size={18} color={gold} strokeWidth={2} />
          <AppText variant="micro" tone="soft" align="center">
            {label}
          </AppText>
        </View>
      ))}
    </View>
  );
}

export interface AuthScreenLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  /** Longer forms (sign-up) drop the feature row and use a smaller logo to leave room for the fields. */
  dense?: boolean;
}

/** Palace auth layout: logo, glowing board (when it fits), serif title and a gold-framed glass card, with a castle and feature row at the foot. */
export function AuthScreenLayout({ title, subtitle, children, dense = false }: AuthScreenLayoutProps) {
  const compact = useIsSmallScreen();
  const { width } = useWindowDimensions();
  const backColor = useThemeColor('--color-gold-light');
  const [heroSpace, setHeroSpace] = useState(0);
  const maxHeroWidth = Math.min(width * 0.86, MAX_HERO_WIDTH);
  const heroWidth = Math.max(Math.min(heroSpace / HERO_ASPECT, maxHeroWidth), Math.min(MIN_HERO_WIDTH, maxHeroWidth));
  const canGoBack = router.canGoBack();

  const handleHeroLayout = (event: LayoutChangeEvent) => {
    setHeroSpace(event.nativeEvent.layout.height);
  };

  return (
    <Screen bannerTop={0.07} scroll contentClassName="px-5 pb-3">
      {canGoBack && (
        <BouncyPressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          className="absolute top-2 left-4 z-10 h-10 w-10 items-center justify-center rounded-full border border-gold-line bg-glass">
          <ArrowLeft size={20} color={backColor} strokeWidth={2.5} />
        </BouncyPressable>
      )}

      <View className="items-center pt-1">
        <LudoArenaLogo width={compact || dense ? 160 : 210} />
      </View>

      {/* Free space between the logo and the title, filled by the board; it keeps a minimum size so the dice and pawns always show. */}
      <View
        className="flex-1 items-center justify-end"
        style={{ minHeight: MIN_HERO_WIDTH * HERO_ASPECT }}
        onLayout={handleHeroLayout}>
        {heroSpace > 0 && <BoardStage width={heroWidth} />}
      </View>

      <Animated.View entering={enter.fadeUp(1)} className="items-center gap-0.5 py-2">
        <AppText variant={compact || dense ? 'h1' : 'display'} tone="heading" align="center" raised>
          {title}
        </AppText>
        <AppText variant="body" tone="soft" align="center">
          {subtitle}
        </AppText>
      </Animated.View>

      <Card entering={enter.fadeUp(2)} contentClassName={compact ? 'gap-3 p-4' : 'gap-3.5 p-5'}>
        {children}
      </Card>

      {!dense && (
        <View className="mt-3 gap-3">
          <CrownDivider />
          <View>
            <CastleHorizon />
            <FeatureRow />
          </View>
        </View>
      )}
    </Screen>
  );
}

/** "or" between the main action and the alternative one. */
export function OrDivider() {
  return (
    <View className="flex-row items-center gap-3">
      <View className="h-px flex-1 bg-gold-faint" />
      <AppText variant="caption" tone="muted">
        or
      </AppText>
      <View className="h-px flex-1 bg-gold-faint" />
    </View>
  );
}

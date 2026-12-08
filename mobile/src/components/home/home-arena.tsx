import { ChevronRight, Zap } from 'lucide-react-native';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Defs, Ellipse, LinearGradient, Path, Stop } from 'react-native-svg';

import { LOGO_ASPECT, LudoArenaLogo } from '@/components/common/ludo-arena-logo';
import { BOARD_STAGE_ASPECT, BoardStage } from '@/components/game/board-stage';
import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { useThemeColors } from '@/hooks/use-theme-color';
import { enter } from '@/theme/motion';

/** Logo width as a fraction of the stage width. */
const LOGO_SHARE = 0.52;
/** How far the board tucks up under the logo, as a fraction of the stage width. */
const LOGO_OVERLAP = 0.03;
const PLAY_PANEL_HEIGHT = 70;
/** How far the Play Online panel rises over the front of the pedestal. */
const PLAY_PANEL_OVERLAP = 28;

const HERO_HEIGHT_PER_WIDTH = LOGO_SHARE * LOGO_ASPECT + BOARD_STAGE_ASPECT - LOGO_OVERLAP;
const HERO_FIXED_HEIGHT = PLAY_PANEL_HEIGHT - PLAY_PANEL_OVERLAP;

/** Total hero height for a given stage width. */
function heroHeightFor(stageWidth: number): number {
  return stageWidth * HERO_HEIGHT_PER_WIDTH + HERO_FIXED_HEIGHT;
}

/** The widest stage whose hero fits in `availableHeight`, capped at `maxWidth`. */
export function heroWidthFor(availableHeight: number, maxWidth: number): number {
  return Math.max(0, Math.min((availableHeight - HERO_FIXED_HEIGHT) / HERO_HEIGHT_PER_WIDTH, maxWidth));
}

const LAUREL_LEAVES = [
  { cx: 20, cy: 62, rotate: -140 },
  { cx: 12, cy: 50, rotate: -115 },
  { cx: 9, cy: 37, rotate: -95 },
  { cx: 10, cy: 24, rotate: -75 },
  { cx: 15, cy: 12, rotate: -55 },
] as const;

/** Small gold laurel branch that flanks the Play Online panel; `flip` mirrors it for the right side. */
function Laurel({ flip = false }: { flip?: boolean }) {
  const [goldPale, gold, goldDark, goldDeep] = useThemeColors([
    '--color-gold-pale',
    '--color-gold',
    '--color-gold-dark',
    '--color-gold-deep',
  ]);
  const gradientId = flip ? 'laurel-gold-right' : 'laurel-gold-left';

  return (
    <View style={flip ? { transform: [{ scaleX: -1 }] } : undefined}>
      <Svg width={26} height={72} viewBox="0 0 30 72">
        <Defs>
          <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={goldPale} />
            <Stop offset="1" stopColor={gold} />
          </LinearGradient>
        </Defs>
        <Path d="M26 70 C10 62 4 40 14 6" stroke={goldDark} strokeWidth={1.8} fill="none" strokeLinecap="round" />
        {LAUREL_LEAVES.map(({ cx, cy, rotate }) => (
          <Ellipse
            key={cy}
            cx={cx}
            cy={cy}
            rx={7.5}
            ry={3.4}
            fill={`url(#${gradientId})`}
            stroke={goldDeep}
            strokeWidth={0.8}
            transform={`rotate(${rotate} ${cx} ${cy})`}
          />
        ))}
      </Svg>
    </View>
  );
}

/** Emerald panel in a polished gold frame: the main way into an online match. */
function PlayOnlinePanel({ onPress }: { onPress: () => void }) {
  const [gold, arrow] = useThemeColors(['--color-gold-light', '--color-text-on-gold']);

  return (
    <Animated.View entering={enter.fadeUp(2)} className="flex-row items-center">
      <Laurel />
      <BouncyPressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel="Play Online"
        accessibilityHint="Match with players worldwide"
        className="-mx-1.5 flex-1">
        <View className="rounded-card bg-gradient-gold-rim p-0.5 shadow-glow-gold" style={{ height: PLAY_PANEL_HEIGHT }}>
          <View className="flex-1 flex-row items-center gap-2 overflow-hidden rounded-card-inner border border-gold-dark bg-gradient-play px-3">
            <View pointerEvents="none" className="absolute inset-x-0 top-0 h-1/2 bg-gradient-gloss opacity-20" />
            <Zap size={30} color={gold} fill={gold} strokeWidth={1.2} />
            <View className="flex-1 items-center">
              <AppText variant="fancy" tone="heading" numberOfLines={1} raised>
                Play Online
              </AppText>
              <AppText variant="caption" tone="soft" numberOfLines={1}>
                Match with players worldwide
              </AppText>
            </View>
            <View className="h-9 w-9 items-center justify-center rounded-full border border-gold-pale bg-gradient-gold">
              <ChevronRight size={20} color={arrow} strokeWidth={3} />
            </View>
          </View>
        </View>
        <View className="absolute -top-1.5 h-3 w-3 rotate-45 self-center border border-gold-pale bg-gold" />
      </BouncyPressable>
      <Laurel flip />
    </Animated.View>
  );
}

export interface HomeHeroProps {
  /** Stage width; see heroWidthFor. The Play Online panel always spans the full row. */
  width: number;
  onPlayOnline: () => void;
}

/** Logo over the glowing board on its pedestal, with the Play Online panel across the pedestal's front. */
export function HomeHero({ width, onPlayOnline }: HomeHeroProps) {
  const logoWidth = width * LOGO_SHARE;
  const stageTop = logoWidth * LOGO_ASPECT - width * LOGO_OVERLAP;

  return (
    <View className="self-stretch" style={{ height: heroHeightFor(width) }}>
      <View className="absolute self-center" style={{ top: stageTop }}>
        <BoardStage width={width} />
      </View>
      <View className="absolute top-0 self-center">
        <LudoArenaLogo width={logoWidth} />
      </View>
      <View className="absolute inset-x-0 bottom-0">
        <PlayOnlinePanel onPress={onPlayOnline} />
      </View>
    </View>
  );
}

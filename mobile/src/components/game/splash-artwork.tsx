import type { ReactNode } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Defs, Ellipse, LinearGradient, Path, Polygon, Rect, Stop } from 'react-native-svg';

import { BOARD_ASPECT, LudoBoard } from '@/components/game/ludo-board';
import { AnimatedMascot } from '@/components/game/animated-mascot';
import { AnimatedDice } from '@/components/game/animated-dice';
import { useThemeColors } from '@/hooks/use-theme-color';
import { enter } from '@/theme/motion';
import type { PlayerColor } from '@/types/game';

interface StageSlot {
  color: PlayerColor;
  /** Fraction of stage width. */
  size: number;
  left: number;
  /** Height above the board's front edge, as a fraction of board height. */
  lift: number;
  crown?: boolean;
}

// Back-row mascots first so the leader and dice overlap them.
const SLOTS: readonly StageSlot[] = [
  { color: 'yellow', size: 0.17, left: 0.57, lift: 0.7 },
  { color: 'blue', size: 0.2, left: 0.09, lift: 0.4 },
  { color: 'green', size: 0.19, left: 0.73, lift: 0.38 },
  { color: 'red', size: 0.33, left: 0.3, lift: 0.32, crown: true },
];

/** Room above the board for the tallest (crowned) mascot, as a fraction of stage width. */
const HEADROOM_RATIO = 0.26;

/** Total height of MascotsOnBoard as a fraction of its width. */
export const MASCOTS_ON_BOARD_ASPECT = BOARD_ASPECT + HEADROOM_RATIO;

function Slot({ left, bottom, children }: { left: number; bottom: number; children: ReactNode }) {
  return (
    <View className="absolute" style={{ left, bottom }}>
      {children}
    </View>
  );
}

/** Splash hero: the four mascots cheering on a Ludo board, led by the crowned red token. */
export function MascotsOnBoard({ width }: { width: number }) {
  const boardHeight = width * BOARD_ASPECT;

  return (
    <View
      style={{ width, height: boardHeight + width * HEADROOM_RATIO }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <View className="absolute inset-x-0 bottom-0">
        <LudoBoard width={width} />
      </View>
      {SLOTS.map((slot, index) => (
        <Slot key={slot.color} left={width * slot.left} bottom={boardHeight * slot.lift}>
          <AnimatedMascot color={slot.color} size={width * slot.size} crown={slot.crown} cheer index={index} />
        </Slot>
      ))}
      <Slot left={width * 0.55} bottom={boardHeight * 0.1}>
        <AnimatedDice size={width * 0.2} tilt={14} index={SLOTS.length} />
      </Slot>
    </View>
  );
}

const RAY_COUNT = 14;
const TROPHY_ASPECT = 200 / 180;

/** Soft, still sunburst behind the trophy. */
function SunRays({ size, centerY }: { size: number; centerY: number }) {
  const [ray] = useThemeColors(['--color-ray']);
  const step = 360 / RAY_COUNT;

  return (
    <View pointerEvents="none" className="absolute" style={{ top: centerY - size / 2 }}>
      <Svg width={size} height={size} viewBox="-100 -100 200 200">
        {Array.from({ length: RAY_COUNT }, (_, index) => {
          const from = ((index * step - step / 4) * Math.PI) / 180;
          const to = ((index * step + step / 4) * Math.PI) / 180;
          return (
            <Polygon
              key={index}
              points={`0,0 ${100 * Math.cos(from)},${100 * Math.sin(from)} ${100 * Math.cos(to)},${100 * Math.sin(to)}`}
              fill={ray}
              opacity={index % 2 === 0 ? 0.4 : 0.15}
            />
          );
        })}
      </Svg>
    </View>
  );
}

/** Splash centerpiece: a gold trophy on a stone pedestal under a soft sunburst. */
export function TrophyOnPedestal({ height }: { height: number }) {
  const [gold, goldLight, goldDark, stoneLight, stone, stoneDark, ribbon, ribbonDark] = useThemeColors([
    '--color-gold',
    '--color-gold-light',
    '--color-gold-dark',
    '--color-stone-light',
    '--color-stone',
    '--color-stone-dark',
    '--color-ribbon',
    '--color-ribbon-dark',
  ]);
  const width = height * TROPHY_ASPECT;

  return (
    <Animated.View
      entering={enter.pop(2)}
      className="items-center justify-center"
      style={{ width: width * 1.4, height }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <SunRays size={height * 1.3} centerY={height * 0.3} />

      <View className="z-10">
        <Svg width={width} height={height} viewBox="0 0 200 180">
          <Defs>
            <LinearGradient id="trophy-gold" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={goldLight} />
              <Stop offset="0.5" stopColor={gold} />
              <Stop offset="1" stopColor={goldDark} />
            </LinearGradient>
          </Defs>
          <Ellipse cx={100} cy={170} rx={64} ry={8} fill={stoneDark} opacity={0.5} />
          <Rect x={46} y={146} width={108} height={20} rx={5} fill={stoneDark} />
          <Rect x={54} y={126} width={92} height={24} rx={5} fill={stone} />
          <Rect x={62} y={116} width={76} height={14} rx={4} fill={stoneLight} />
          <Path d="M56 128 L30 134 L38 145 L26 156 L58 150 Z" fill={ribbon} stroke={ribbonDark} strokeWidth={2} />
          <Path d="M144 128 L170 134 L162 145 L174 156 L142 150 Z" fill={ribbon} stroke={ribbonDark} strokeWidth={2} />
          <Path d="M70 34 C44 34 44 70 78 72" stroke={goldDark} strokeWidth={9} fill="none" strokeLinecap="round" />
          <Path d="M130 34 C156 34 156 70 122 72" stroke={goldDark} strokeWidth={9} fill="none" strokeLinecap="round" />
          <Path d="M70 34 C44 34 44 70 78 72" stroke={gold} strokeWidth={5} fill="none" strokeLinecap="round" />
          <Path d="M130 34 C156 34 156 70 122 72" stroke={gold} strokeWidth={5} fill="none" strokeLinecap="round" />
          <Rect x={76} y={104} width={48} height={12} rx={3} fill={goldDark} />
          <Rect x={92} y={84} width={16} height={22} fill="url(#trophy-gold)" />
          <Path d="M64 24 H136 C136 66 120 88 100 88 C80 88 64 66 64 24 Z" fill="url(#trophy-gold)" stroke={goldDark} strokeWidth={3} />
          <Ellipse cx={100} cy={24} rx={36} ry={6} fill={goldDark} />
          <Polygon
            points="100,38 105.3,49.6 118,51 108.5,59.6 111.2,72 100,65.6 88.8,72 91.5,59.6 82,51 94.7,49.6"
            fill={goldLight}
            stroke={goldDark}
            strokeWidth={2}
          />
          <Path d="M76 34 C76 56 82 70 92 78" stroke={goldLight} strokeWidth={4} strokeLinecap="round" fill="none" opacity={0.8} />
        </Svg>
      </View>
    </Animated.View>
  );
}

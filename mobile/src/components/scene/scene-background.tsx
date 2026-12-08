import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import { Castle } from '@/components/scene/castle';
import { Cloud } from '@/components/scene/cloud';
import { Sparkle } from '@/components/scene/sparkle';
import { SoftGlow } from '@/components/ui/soft-glow';
import { useThemeColors, type ColorToken } from '@/hooks/use-theme-color';
import { cn } from '@/utils/class-names';

export type SceneVariant = 'sky' | 'royal';

interface CastlePlacement {
  className: string;
  width: number;
  far: boolean;
}

interface SceneTheme {
  background: string;
  castleWall: ColorToken;
  castleWallFar: ColorToken;
  roof: ColorToken;
  hill: ColorToken;
  hillDark: ColorToken;
  glow: ColorToken;
  cloudOpacity: number;
  castles: readonly CastlePlacement[];
  /** Green ridge with trees that the castles stand on. */
  ridge: boolean;
}

const SCENES: Record<SceneVariant, SceneTheme> = {
  sky: {
    background: 'bg-gradient-sky',
    castleWall: '--color-castle-sky',
    castleWallFar: '--color-castle-sky-far',
    roof: '--color-roof',
    hill: '--color-hill',
    hillDark: '--color-hill-dark',
    glow: '--color-white',
    cloudOpacity: 1,
    castles: [
      { className: 'top-[17%] -left-12', width: 150, far: true },
      { className: 'top-[24%] left-8', width: 104, far: false },
      { className: 'top-[15%] -right-14', width: 164, far: true },
      { className: 'top-[25%] right-6', width: 96, far: false },
    ],
    ridge: true,
  },
  royal: {
    background: 'bg-gradient-royal',
    castleWall: '--color-castle',
    castleWallFar: '--color-castle-far',
    roof: '--color-roof-royal',
    hill: '--color-hill-royal',
    hillDark: '--color-hill-royal-dark',
    glow: '--color-royal-glow',
    cloudOpacity: 0.22,
    castles: [
      { className: 'top-[16%] -left-8', width: 92, far: true },
      { className: 'top-[20%] left-10', width: 70, far: false },
      { className: 'top-[14%] -right-6', width: 104, far: true },
      { className: 'top-[21%] right-12', width: 64, far: false },
    ],
    ridge: false,
  },
};

const BACK_HILL = 'M0 70 C60 30 120 40 180 60 C240 80 300 30 400 50 V160 H0 Z';
const FRONT_HILL = 'M0 100 C80 70 140 90 220 96 C300 102 340 76 400 84 V160 H0 Z';
const RIDGE = 'M0 40 C70 10 130 30 200 22 C270 14 330 34 400 18 V200 H0 Z';
const TREES = [18, 70, 128, 268, 330, 384] as const;
const WINDING_PATH =
  'M190 52 C160 84 250 104 196 140 C160 166 186 186 172 200 H236 C246 182 222 166 246 140 C290 100 210 82 214 52 Z';
const FLOWERS = [
  [40, 110], [92, 150], [58, 182], [140, 96], [300, 104], [350, 150], [270, 176], [326, 88], [22, 160], [384, 186],
] as const;

function Hills({ hill, hillDark }: { hill: ColorToken; hillDark: ColorToken }) {
  const [back, front] = useThemeColors([hillDark, hill]);
  return (
    <Svg width="100%" height={160} viewBox="0 0 400 160" preserveAspectRatio="none">
      <Path d={BACK_HILL} fill={back} />
      <Path d={FRONT_HILL} fill={front} />
    </Svg>
  );
}

/** Rolling green ridge dotted with round trees, the ground for the sky scene's castles. */
function Ridge() {
  const [hill, hillDark, leaf, leafDark, trunk, dirt, flower, flowerCenter] = useThemeColors([
    '--color-hill',
    '--color-hill-dark',
    '--color-leaf',
    '--color-leaf-dark',
    '--color-board-side',
    '--color-dirt',
    '--color-flower',
    '--color-flower-center',
  ]);
  return (
    <Svg width="100%" height={200} viewBox="0 0 400 200" preserveAspectRatio="none">
      <Path d={RIDGE} fill={hillDark} />
      <Path d="M0 60 C90 36 160 54 240 46 C310 40 360 56 400 44 V200 H0 Z" fill={hill} />
      <Path d={WINDING_PATH} fill={dirt} />
      {FLOWERS.map(([x, y]) => (
        <G key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
          {[0, 72, 144, 216, 288].map((angle) => (
            <Circle
              key={angle}
              cx={3.2 * Math.cos((angle * Math.PI) / 180)}
              cy={3.2 * Math.sin((angle * Math.PI) / 180)}
              r={2.6}
              fill={flower}
            />
          ))}
          <Circle r={1.8} fill={flowerCenter} />
        </G>
      ))}
      {TREES.map((x, index) => {
        const y = 34 + (index % 3) * 6;
        return (
          <G key={x} transform={`translate(${x} ${y})`}>
            <Rect x={-2.5} y={8} width={5} height={14} fill={trunk} />
            <Circle cx={0} cy={4} r={13} fill={leafDark} />
            <Circle cx={-6} cy={0} r={8} fill={leaf} />
            <Circle cx={5} cy={-3} r={7} fill={leaf} />
          </G>
        );
      })}
    </Svg>
  );
}

export interface SceneBackgroundProps {
  variant: SceneVariant;
}

/** Storybook backdrop: gradient sky, drifting clouds, castles on the horizon and rolling hills. */
export function SceneBackground({ variant }: SceneBackgroundProps) {
  const scene = SCENES[variant];

  return (
    <View pointerEvents="none" className={cn('absolute inset-0 overflow-hidden', scene.background)}>
      <SoftGlow id={`scene-glow-${variant}`} color={scene.glow} size={420} intensity={0.45} drift={0} className="absolute -top-36 self-center" />

      <Cloud width={130} drift={26} opacity={scene.cloudOpacity} className="absolute top-[6%] -left-6" />
      <Cloud width={96} drift={34} delay={1500} opacity={scene.cloudOpacity} className="absolute top-[12%] right-2" />
      <Cloud width={80} drift={20} delay={800} opacity={scene.cloudOpacity} className="absolute top-[30%] left-[38%]" />

      {scene.castles.map(({ className, width, far }) => (
        <View key={className} className={cn('absolute', className)}>
          <Castle
            width={width}
            wall={far ? scene.castleWallFar : scene.castleWall}
            roof={scene.roof}
            opacity={far ? 0.85 : 1}
          />
        </View>
      ))}

      {scene.ridge && (
        <View className="absolute inset-x-0 top-[36%] bottom-0">
          <Ridge />
          <View className="flex-1 bg-hill" />
        </View>
      )}

      <View className="absolute inset-x-0 bottom-0">
        <Hills hill={scene.hill} hillDark={scene.hillDark} />
      </View>

      <Sparkle size={14} color="--color-gold-light" className="absolute top-[9%] left-[30%]" />
      <Sparkle size={10} color="--color-white" delay={700} className="absolute top-[26%] right-[30%]" />
      <Sparkle size={12} color="--color-gold-light" delay={1300} className="absolute top-[44%] left-[8%]" />
      <Sparkle size={9} color="--color-white" delay={400} className="absolute top-[52%] right-[6%]" />
    </View>
  );
}

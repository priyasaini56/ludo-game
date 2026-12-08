import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Castle } from '@/components/scene/castle';
import { Cloud } from '@/components/scene/cloud';
import { Sparkle } from '@/components/scene/sparkle';
import { GlowOrb } from '@/components/ui/glow-orb';
import { useColorTokens, type ColorToken } from '@/hooks/use-color-token';
import { cn } from '@/utils/cn';

export type SceneVariant = 'sky' | 'royal';

interface SceneTheme {
  background: string;
  castleWall: ColorToken;
  castleWallFar: ColorToken;
  roof: ColorToken;
  hill: ColorToken;
  hillDark: ColorToken;
  glow: ColorToken;
  cloudOpacity: number;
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
  },
};

const BACK_HILL = 'M0 70 C60 30 120 40 180 60 C240 80 300 30 400 50 V160 H0 Z';
const FRONT_HILL = 'M0 100 C80 70 140 90 220 96 C300 102 340 76 400 84 V160 H0 Z';

function Hills({ hill, hillDark }: { hill: ColorToken; hillDark: ColorToken }) {
  const [back, front] = useColorTokens([hillDark, hill]);
  return (
    <Svg width="100%" height={160} viewBox="0 0 400 160" preserveAspectRatio="none">
      <Path d={BACK_HILL} fill={back} />
      <Path d={FRONT_HILL} fill={front} />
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
      <GlowOrb id={`scene-glow-${variant}`} color={scene.glow} size={420} intensity={0.45} drift={0} className="absolute -top-36 self-center" />

      <Cloud width={130} drift={26} opacity={scene.cloudOpacity} className="absolute top-[6%] -left-6" />
      <Cloud width={96} drift={34} delay={1500} opacity={scene.cloudOpacity} className="absolute top-[12%] right-2" />
      <Cloud width={80} drift={20} delay={800} opacity={scene.cloudOpacity} className="absolute top-[30%] left-[38%]" />

      <View className="absolute top-[16%] -left-8">
        <Castle width={92} wall={scene.castleWallFar} roof={scene.roof} opacity={0.8} />
      </View>
      <View className="absolute top-[20%] left-10">
        <Castle width={70} wall={scene.castleWall} roof={scene.roof} />
      </View>
      <View className="absolute top-[14%] -right-6">
        <Castle width={104} wall={scene.castleWallFar} roof={scene.roof} opacity={0.8} />
      </View>
      <View className="absolute top-[21%] right-12">
        <Castle width={64} wall={scene.castleWall} roof={scene.roof} />
      </View>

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

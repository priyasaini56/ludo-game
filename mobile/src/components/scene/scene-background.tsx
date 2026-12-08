import { View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useThemeColors } from '@/hooks/use-theme-color';

const VIEW_WIDTH = 400;
const VIEW_HEIGHT = 860;

/** Where the hall's floor starts, in view-box units. */
const FLOOR_Y = 640;
/** Vanishing point of the floor tiles. */
const VANISH = { x: 200, y: 520 } as const;
const FLOOR_RAYS = [-260, -150, -60, 20, 100, 180, 260, 340, 460, 660] as const;

/** Gold dust drifting in the hall: [x, y, radius, opacity]. */
const DUST = [
  [52, 300, 1.6, 0.7], [118, 210, 1.2, 0.5], [160, 120, 1.8, 0.6], [240, 150, 1.3, 0.55], [292, 236, 1.7, 0.7],
  [350, 330, 1.2, 0.5], [70, 470, 1.4, 0.45], [330, 500, 1.6, 0.55], [140, 560, 1.1, 0.4], [270, 600, 1.3, 0.45],
  [30, 640, 1.8, 0.5], [372, 700, 1.4, 0.5], [212, 72, 1.2, 0.6], [96, 390, 1, 0.5], [312, 410, 1.1, 0.5],
] as const;

/** Big soft light orbs (bokeh): [x, y, radius]. */
const BOKEH = [
  [70, 250, 26], [336, 280, 22], [120, 600, 30], [300, 640, 34], [210, 360, 18],
] as const;

interface Palette {
  pillarLight: string;
  pillar: string;
  pillarDark: string;
  gold: string;
  goldLight: string;
  goldDark: string;
  goldDeep: string;
  goldPale: string;
  burgundyLight: string;
  burgundy: string;
  burgundyDark: string;
}

/** Fluted stone column with a gold-trimmed capital and base. */
function Pillar({ x, width, top, bottom, colors }: { x: number; width: number; top: number; bottom: number; colors: Palette }) {
  const flutes = [0.25, 0.5, 0.75];
  return (
    <G>
      <Rect x={x} y={top} width={width} height={bottom - top} fill="url(#palace-pillar)" />
      {flutes.map((f) => (
        <Line key={f} x1={x + width * f} y1={top + 18} x2={x + width * f} y2={bottom - 16} stroke={colors.pillarDark} strokeWidth={1.4} opacity={0.7} />
      ))}
      <Rect x={x - 6} y={top - 4} width={width + 12} height={14} rx={2} fill={colors.pillarLight} />
      <Rect x={x - 6} y={top + 8} width={width + 12} height={2.5} fill={colors.goldDark} />
      <Rect x={x - 3} y={top - 12} width={width + 6} height={9} rx={2} fill={colors.pillar} />
      <Rect x={x - 6} y={bottom - 6} width={width + 12} height={12} rx={2} fill={colors.pillarLight} />
      <Rect x={x - 6} y={bottom - 8} width={width + 12} height={2} fill={colors.goldDark} />
    </G>
  );
}

/** Long burgundy banner with gold trim, fringe and crown emblem, hanging from a gold rod at `top`. */
function CrownBanner({ cx, top, colors }: { cx: number; top: number; colors: Palette }) {
  const w = 56;
  const h = 168;
  const x = cx - w / 2;
  const tail = `M${x} ${top + 8} H${x + w} V${top + h} L${cx} ${top + h - 22} L${x} ${top + h} Z`;
  const trim = `M${x + 5} ${top + 14} H${x + w - 5} V${top + h - 10} L${cx} ${top + h - 29} L${x + 5} ${top + h - 10} Z`;
  const crownY = top + 66;

  return (
    <G>
      <Path d={tail} fill="url(#palace-banner)" stroke={colors.goldDark} strokeWidth={1.6} strokeLinejoin="round" />
      <Path d={trim} fill="none" stroke={colors.gold} strokeWidth={1.2} opacity={0.85} />
      <Polygon
        points={`${cx - 15},${crownY + 16} ${cx - 18},${crownY - 6} ${cx - 8},${crownY + 3} ${cx},${crownY - 12} ${cx + 8},${crownY + 3} ${cx + 18},${crownY - 6} ${cx + 15},${crownY + 16}`}
        fill="url(#palace-gold)"
        stroke={colors.goldDeep}
        strokeWidth={1}
        strokeLinejoin="round"
      />
      <Rect x={cx - 15} y={crownY + 16} width={30} height={4} rx={1} fill={colors.goldDark} />
      <Circle cx={cx} cy={crownY - 12} r={2.2} fill={colors.goldPale} />
      <Circle cx={cx - 18} cy={crownY - 6} r={1.8} fill={colors.goldPale} />
      <Circle cx={cx + 18} cy={crownY - 6} r={1.8} fill={colors.goldPale} />
      <Path d={`M${cx - 12} ${crownY + 34} H${cx + 12}`} stroke={colors.gold} strokeWidth={1} opacity={0.7} />
      <Rect x={x - 8} y={top} width={w + 16} height={8} rx={4} fill="url(#palace-gold)" stroke={colors.goldDeep} strokeWidth={1} />
      <Circle cx={x - 8} cy={top + 4} r={5} fill={colors.gold} stroke={colors.goldDeep} strokeWidth={1} />
      <Circle cx={x + w + 8} cy={top + 4} r={5} fill={colors.gold} stroke={colors.goldDeep} strokeWidth={1} />
    </G>
  );
}

export interface SceneBackgroundProps {
  /** Top of the hanging banners as a fraction of the screen height; omit to hide them. */
  bannerTop?: number;
}

/** Royal palace hall at night: glowing central archway, fluted pillars, burgundy crown banners, gold dust and a polished floor. */
export function SceneBackground({ bannerTop }: SceneBackgroundProps) {
  const [
    glow, light, mid, night, deep,
    pillarLight, pillar, pillarDark,
    goldPale, goldLight, gold, goldDark, goldDeep,
    burgundyLight, burgundy, burgundyDark, black,
  ] = useThemeColors([
    '--color-night-glow', '--color-night-light', '--color-night-mid', '--color-night', '--color-night-deep',
    '--color-pillar-light', '--color-pillar', '--color-pillar-dark',
    '--color-gold-pale', '--color-gold-light', '--color-gold', '--color-gold-dark', '--color-gold-deep',
    '--color-burgundy-light', '--color-burgundy', '--color-burgundy-dark', '--color-black',
  ]);
  const colors: Palette = { pillarLight, pillar, pillarDark, gold, goldLight, goldDark, goldDeep, goldPale, burgundyLight, burgundy, burgundyDark };
  const bannerY = bannerTop === undefined ? undefined : bannerTop * VIEW_HEIGHT;
  const archPath = 'M84 640 V270 C84 150 140 86 200 86 C260 86 316 150 316 270 V640';

  return (
    <View pointerEvents="none" className="absolute inset-0 overflow-hidden bg-night-deep">
      <Svg width="100%" height="100%" viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`} preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id="palace-sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={light} />
            <Stop offset="0.35" stopColor={mid} />
            <Stop offset="0.72" stopColor={night} />
            <Stop offset="1" stopColor={deep} />
          </LinearGradient>
          <RadialGradient id="palace-arch-glow" cx="50%" cy="38%" r="60%">
            <Stop offset="0" stopColor={goldLight} stopOpacity={0.42} />
            <Stop offset="0.35" stopColor={gold} stopOpacity={0.16} />
            <Stop offset="1" stopColor={glow} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="palace-floor-glow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={gold} stopOpacity={0.3} />
            <Stop offset="1" stopColor={gold} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="palace-bokeh" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={goldLight} stopOpacity={0.22} />
            <Stop offset="1" stopColor={goldLight} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="palace-vignette" cx="50%" cy="45%" r="75%">
            <Stop offset="0.55" stopColor={black} stopOpacity={0} />
            <Stop offset="1" stopColor={black} stopOpacity={0.7} />
          </RadialGradient>
          <LinearGradient id="palace-pillar" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={pillarDark} />
            <Stop offset="0.45" stopColor={pillarLight} />
            <Stop offset="1" stopColor={pillarDark} />
          </LinearGradient>
          <LinearGradient id="palace-banner" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={burgundyDark} />
            <Stop offset="0.5" stopColor={burgundyLight} />
            <Stop offset="1" stopColor={burgundyDark} />
          </LinearGradient>
          <LinearGradient id="palace-gold" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={goldPale} />
            <Stop offset="0.5" stopColor={gold} />
            <Stop offset="1" stopColor={goldDark} />
          </LinearGradient>
          <LinearGradient id="palace-floor" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={mid} />
            <Stop offset="1" stopColor={deep} />
          </LinearGradient>
        </Defs>

        <Rect width={VIEW_WIDTH} height={VIEW_HEIGHT} fill="url(#palace-sky)" />

        {/* Side archways, deeper in the hall. */}
        <Path d="M-60 640 V300 C-60 220 -20 180 30 180 C60 180 84 210 84 250 V640 Z" fill={pillarDark} opacity={0.75} />
        <Path d="M460 640 V300 C460 220 420 180 370 180 C340 180 316 210 316 250 V640 Z" fill={pillarDark} opacity={0.75} />

        {/* Central archway, lit from within. */}
        <Path d={`${archPath} Z`} fill={pillarDark} />
        <Path d={`${archPath} Z`} fill="url(#palace-arch-glow)" />
        {[-150, -90, -35, 35, 90, 150].map((dx) => (
          <Polygon key={dx} points={`200,96 ${200 + dx - 10},640 ${200 + dx + 10},640`} fill={goldLight} opacity={0.035} />
        ))}
        <Path d={archPath} fill="none" stroke={goldDeep} strokeWidth={9} />
        <Path d={archPath} fill="none" stroke={goldDark} strokeWidth={4} />
        <Path d={archPath} fill="none" stroke={goldLight} strokeWidth={1} opacity={0.7} />
        <Polygon points="200,70 210,84 200,98 190,84" fill="url(#palace-gold)" stroke={goldDeep} strokeWidth={1} />

        <Pillar x={66} width={22} top={262} bottom={640} colors={colors} />
        <Pillar x={312} width={22} top={262} bottom={640} colors={colors} />
        <Pillar x={-6} width={40} top={140} bottom={700} colors={colors} />
        <Pillar x={366} width={40} top={140} bottom={700} colors={colors} />

        {/* Polished floor with tiles running to the archway. */}
        <Rect x={0} y={FLOOR_Y} width={VIEW_WIDTH} height={VIEW_HEIGHT - FLOOR_Y} fill="url(#palace-floor)" />
        {FLOOR_RAYS.map((x) => (
          <Line key={x} x1={VANISH.x} y1={VANISH.y} x2={x} y2={VIEW_HEIGHT} stroke={goldDark} strokeWidth={0.8} opacity={0.18} />
        ))}
        {[668, 712, 772, 850].map((y) => (
          <Line key={y} x1={0} y1={y} x2={VIEW_WIDTH} y2={y} stroke={goldDark} strokeWidth={0.8} opacity={0.14} />
        ))}
        <Line x1={0} y1={FLOOR_Y} x2={VIEW_WIDTH} y2={FLOOR_Y} stroke={goldDark} strokeWidth={1.2} opacity={0.5} />
        <Ellipse cx={200} cy={FLOOR_Y + 30} rx={200} ry={70} fill="url(#palace-floor-glow)" />

        {bannerY !== undefined && (
          <>
            <CrownBanner cx={50} top={bannerY} colors={colors} />
            <CrownBanner cx={350} top={bannerY} colors={colors} />
          </>
        )}

        {BOKEH.map(([x, y, r]) => (
          <Circle key={`b-${x}-${y}`} cx={x} cy={y} r={r} fill="url(#palace-bokeh)" />
        ))}
        {DUST.map(([x, y, r, opacity]) => (
          <Circle key={`d-${x}-${y}`} cx={x} cy={y} r={r} fill={goldPale} opacity={opacity} />
        ))}

        <Rect width={VIEW_WIDTH} height={VIEW_HEIGHT} fill="url(#palace-vignette)" />
      </Svg>
    </View>
  );
}

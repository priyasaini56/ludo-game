import { View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useThemeColors } from '@/hooks/use-theme-color';

const VIEW_WIDTH = 400;
const VIEW_HEIGHT = 860;

/** Where the hall's floor starts, in view-box units. */
const FLOOR_Y = 640;
const VANISH = { x: 200, y: 520 } as const;
const FLOOR_RAYS = [-260, -150, -60, 20, 100, 180, 260, 340, 460, 660] as const;

/** Gold dust drifting in the hall: [x, y, radius, opacity]. */
const DUST = [
  [52, 300, 1.6, 0.7], [118, 210, 1.2, 0.5], [160, 120, 1.8, 0.6], [240, 150, 1.3, 0.55], [292, 236, 1.7, 0.7],
  [350, 330, 1.2, 0.5], [70, 470, 1.4, 0.45], [330, 500, 1.6, 0.55], [140, 560, 1.1, 0.4], [270, 600, 1.3, 0.45],
  [30, 640, 1.8, 0.5], [372, 700, 1.4, 0.5], [212, 72, 1.2, 0.6], [96, 390, 1, 0.5], [312, 410, 1.1, 0.5],
] as const;

/** Light rays fanning down from the top of the arch: how far each ray's foot sits from the centre line. */
const ARCH_RAYS = [-110, -66, -24, 24, 66, 110] as const;
/** Four-point sparkles inside the arch: [x, y, size, opacity]. */
const ARCH_SPARKLES = [
  [146, 168, 6, 0.85], [262, 150, 5, 0.75], [116, 268, 4, 0.6], [290, 250, 5, 0.65], [232, 214, 3.5, 0.55], [168, 236, 3, 0.5],
] as const;

/** A four-point star centred on (x, y). */
function sparklePath(x: number, y: number, size: number): string {
  const w = size * 0.22;
  return `M${x} ${y - size} L${x + w} ${y - w} L${x + size} ${y} L${x + w} ${y + w} L${x} ${y + size} L${x - w} ${y + w} L${x - size} ${y} L${x - w} ${y - w} Z`;
}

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

/** Red drapes tied back in the top corners, with a gold rail sweeping down each side. */
export function CornerDrapes() {
  const [burgundyLight, burgundy, burgundyDark, goldPale, gold, goldDeep] = useThemeColors([
    '--color-burgundy-light', '--color-burgundy', '--color-burgundy-dark', '--color-gold-pale', '--color-gold', '--color-gold-deep',
  ]);
  // Upper curtain falls to a gold tie-back, then billows out below it to the screen edge.
  const edge = 'M112 0 C102 34 86 70 66 104 C54 124 50 140 46 156 C58 182 52 230 34 280 C24 310 12 336 0 352';
  const drape = `M0 0 ${edge.slice(1)} Z`;
  const folds = ['M20 0 C24 60 22 120 14 200 C10 260 6 310 0 340', 'M44 0 C48 50 44 110 34 158 C38 200 30 250 16 300', 'M70 0 C70 40 62 80 50 118'];
  const shines = ['M32 0 C36 56 34 112 26 170', 'M58 0 C60 44 54 90 44 132', 'M28 186 C34 220 30 262 18 300'];
  const rail = 'M146 0 C84 20 62 70 58 150 C54 230 30 300 0 372';
  const corner = (side: 'left' | 'right') => (
    <Svg width={96} height={243} viewBox="0 0 150 380" style={side === 'right' ? { transform: [{ scaleX: -1 }] } : undefined}>
      <Defs>
        <LinearGradient id={`drape-${side}`} x1="0" y1="0" x2="1" y2="0.3">
          <Stop offset="0" stopColor={burgundyDark} />
          <Stop offset="0.45" stopColor={burgundy} />
          <Stop offset="0.8" stopColor={burgundyLight} />
          <Stop offset="1" stopColor={burgundy} />
        </LinearGradient>
      </Defs>
      <Path d={rail} stroke={goldDeep} strokeWidth={7} fill="none" strokeLinecap="round" />
      <Path d={rail} stroke={gold} strokeWidth={4} fill="none" strokeLinecap="round" />
      <Path d={rail} stroke={goldPale} strokeWidth={1.2} fill="none" strokeLinecap="round" opacity={0.85} />

      <Path d={drape} fill={`url(#drape-${side})`} />
      {folds.map((d) => (
        <Path key={d} d={d} stroke={burgundyDark} strokeWidth={5} fill="none" strokeLinecap="round" opacity={0.75} />
      ))}
      {shines.map((d) => (
        <Path key={d} d={d} stroke={burgundyLight} strokeWidth={3} fill="none" strokeLinecap="round" opacity={0.6} />
      ))}
      <Path d={edge} stroke={goldDeep} strokeWidth={6} fill="none" />
      <Path d={edge} stroke={gold} strokeWidth={3.5} fill="none" />
      <Path d={edge} stroke={goldPale} strokeWidth={1} fill="none" opacity={0.8} />

      {/* Valance across the top. */}
      <Path d="M0 0 H150 V10 Q135 26 118 12 Q100 28 82 12 Q64 28 46 12 Q28 28 10 12 Q4 20 0 16 Z" fill={burgundyDark} />
      <Path d="M150 10 Q135 26 118 12 Q100 28 82 12 Q64 28 46 12 Q28 28 10 12 Q4 20 0 16" stroke={gold} strokeWidth={2} fill="none" />

      {/* Tie-back with a tassel. */}
      <Path d="M0 146 Q26 150 50 158 L48 168 Q24 162 0 160 Z" fill={gold} stroke={goldDeep} strokeWidth={1.2} />
      <Path d="M2 150 Q26 154 48 161" stroke={goldPale} strokeWidth={1} fill="none" opacity={0.8} />
      <Circle cx={50} cy={164} r={5} fill={gold} stroke={goldDeep} strokeWidth={1.2} />
      <Path d="M50 169 V178 M47 169 L45 186 M53 169 L55 186 M50 169 V188" stroke={gold} strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  );
  return (
    <View pointerEvents="none" className="absolute inset-x-0 top-0 flex-row justify-between">
      {corner('left')}
      {corner('right')}
    </View>
  );
}

export interface SceneBackgroundProps {
  /** Top of the hanging banners as a fraction of the screen height; omit to hide them. */
  bannerTop?: number;
  /** Skips the arch, pillars and tiled floor, leaving the sky and the gold dust. */
  plain?: boolean;
}

export function SceneBackground({ bannerTop, plain = false }: SceneBackgroundProps) {
  const [
    light, mid, night, deep,
    pillarLight, pillar, pillarDark,
    goldPale, goldLight, gold, goldDark, goldDeep,
    burgundyLight, burgundy, burgundyDark, black,
  ] = useThemeColors([
    '--color-night-light', '--color-night-mid', '--color-night', '--color-night-deep',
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
          <LinearGradient id="palace-ray" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={goldPale} stopOpacity={0.2} />
            <Stop offset="1" stopColor={goldLight} stopOpacity={0} />
          </LinearGradient>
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

        {plain ? null : (
          <>
            <Path d="M-60 640 V300 C-60 220 -20 180 30 180 C60 180 84 210 84 250 V640 Z" fill={pillarDark} opacity={0.75} />
            <Path d="M460 640 V300 C460 220 420 180 370 180 C340 180 316 210 316 250 V640 Z" fill={pillarDark} opacity={0.75} />

            <Path d={`${archPath} Z`} fill={pillarDark} />
            {/* Shine, not a gold fill: thin rays from the top of the arch that fade out, and a few sparkles. */}
            {ARCH_RAYS.map((dx) => (
              <Polygon key={dx} points={`200,98 ${200 + dx - 9},420 ${200 + dx + 9},420`} fill="url(#palace-ray)" />
            ))}
            {ARCH_SPARKLES.map(([x, y, size, opacity]) => (
              <Path key={`s-${x}-${y}`} d={sparklePath(x, y, size)} fill={goldPale} opacity={opacity} />
            ))}
            <Path d={archPath} fill="none" stroke={goldDeep} strokeWidth={9} />
            <Path d={archPath} fill="none" stroke={goldDark} strokeWidth={4} />
            <Path d={archPath} fill="none" stroke={goldLight} strokeWidth={1} opacity={0.7} />
            <Polygon points="200,70 210,84 200,98 190,84" fill="url(#palace-gold)" stroke={goldDeep} strokeWidth={1} />

            <Pillar x={66} width={22} top={262} bottom={640} colors={colors} />
            <Pillar x={312} width={22} top={262} bottom={640} colors={colors} />
            <Pillar x={-6} width={40} top={140} bottom={700} colors={colors} />
            <Pillar x={366} width={40} top={140} bottom={700} colors={colors} />

            <Rect x={0} y={FLOOR_Y} width={VIEW_WIDTH} height={VIEW_HEIGHT - FLOOR_Y} fill="url(#palace-floor)" />
            {FLOOR_RAYS.map((x) => (
              <Line key={x} x1={VANISH.x} y1={VANISH.y} x2={x} y2={VIEW_HEIGHT} stroke={goldDark} strokeWidth={0.8} opacity={0.18} />
            ))}
            {[668, 712, 772, 850].map((y) => (
              <Line key={y} x1={0} y1={y} x2={VIEW_WIDTH} y2={y} stroke={goldDark} strokeWidth={0.8} opacity={0.14} />
            ))}
            <Line x1={0} y1={FLOOR_Y} x2={VIEW_WIDTH} y2={FLOOR_Y} stroke={goldDark} strokeWidth={1.2} opacity={0.5} />
            <Ellipse cx={200} cy={FLOOR_Y + 30} rx={200} ry={70} fill="url(#palace-floor-glow)" />
          </>
        )}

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

// Pieces for rooms and colour picks: header art, team cards, player rows and the token colour picker.
import { Check, ChevronDown, Copy, Crown, KeyRound, Share2, User, Users, X, type LucideIcon } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop, Text as SvgText, TextPath } from 'react-native-svg';

import { LudoQuestLogo } from '@/components/common/ludo-quest-logo';
import { GlossyPawn } from '@/components/game/board-stage';
import { Dice } from '@/components/game/dice';
import { PawnPair } from '@/components/play/play-setup-ui';
import { AvatarPhoto } from '@/components/player/avatar-photo';
import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { useThemeColor, useThemeColors, type ColorToken } from '@/hooks/use-theme-color';
import { TEAM_COLORS, TEAM_NAMES, type Team } from '@/services/room-service';
import type { PlayerColor } from '@/types/game';
import { SERIF_TITLE_FONT_FAMILY } from '@/theme/fonts';
import { enter, pressScale } from '@/theme/motion';
import { cn } from '@/utils/class-names';

/** A gold-rimmed dark pill that labels a section, centred above it. */
export function SectionPill({ label, icon: Icon }: { label: string; icon?: LucideIcon }) {
  const gold = useThemeColor('--color-gold-light');
  return (
    <View className="flex-row items-center gap-1.5 self-center rounded-full border-2 border-gold-light bg-night-deep px-6 py-1 shadow-glow-gold">
      {Icon && <Icon size={16} color={gold} fill={gold} fillOpacity={0.3} strokeWidth={2.2} />}
      <AppText variant="title" tone="heading" align="center">
        {label}
      </AppText>
    </View>
  );
}

/** A small pill under the ribbon, e.g. "Online" or the room name. */
export function HeaderBadge({ label, icon: Icon, iconColor = '--color-success' }: { label: string; icon?: LucideIcon; iconColor?: ColorToken }) {
  const color = useThemeColor(iconColor);
  return (
    <View className="flex-row items-center gap-1.5 rounded-full border border-gold-light bg-night-deep px-4 py-0.5">
      {Icon && <Icon size={15} color={color} strokeWidth={2.6} />}
      <AppText variant="label" tone="heading" numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

const FLAG_FACE: Record<'red' | 'blue' | 'green' | 'yellow', readonly [ColorToken, ColorToken, ColorToken]> = {
  red: ['--color-player-red-light', '--color-player-red', '--color-player-red-dark'],
  blue: ['--color-player-blue-light', '--color-player-blue', '--color-player-blue-dark'],
  green: ['--color-player-green-light', '--color-player-green', '--color-player-green-dark'],
  yellow: ['--color-player-yellow-light', '--color-player-yellow', '--color-player-yellow-dark'],
};

/** A waving flag on a gold pole; `mirror` flies it to the left. */
function Flag({ color, size, mirror = false, emblem = false }: { color: keyof typeof FLAG_FACE; size: number; mirror?: boolean; emblem?: boolean }) {
  const [light, base, dark, pale, gold, deep, white] = useThemeColors([
    ...FLAG_FACE[color],
    '--color-gold-pale',
    '--color-gold',
    '--color-gold-deep',
    '--color-white',
  ]);
  const id = `flag-${color}-${mirror ? 'l' : 'r'}`;
  const cloth = 'M8 8 C22 2 36 14 58 7 V44 C36 51 22 39 8 45 Z';
  return (
    <View style={{ width: size, height: size * (72 / 62), transform: mirror ? [{ scaleX: -1 }] : undefined }}>
      <Svg width="100%" height="100%" viewBox="0 0 62 72">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={light} />
            <Stop offset="0.5" stopColor={base} />
            <Stop offset="1" stopColor={dark} />
          </LinearGradient>
          <LinearGradient id={`${id}-pole`} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={deep} />
            <Stop offset="0.5" stopColor={pale} />
            <Stop offset="1" stopColor={gold} />
          </LinearGradient>
        </Defs>
        <Rect x={4} y={4} width={4} height={68} rx={2} fill={`url(#${id}-pole)`} />
        <Circle cx={6} cy={4} r={4} fill={pale} stroke={deep} strokeWidth={0.8} />
        <Path d={cloth} fill={`url(#${id})`} stroke={gold} strokeWidth={2} strokeLinejoin="round" />
        <Path d="M12 12 C24 8 36 17 54 12" stroke={white} strokeWidth={1.4} fill="none" opacity={0.35} />
      </Svg>
      {emblem && (
        <View className="absolute items-center justify-center" style={{ left: size * 0.16, top: size * 0.12, width: size * 0.78, height: size * 0.6 }}>
          <Users size={size * 0.34} color={white} fill={white} strokeWidth={1.6} />
        </View>
      )}
    </View>
  );
}

/** Soft gold burst with beams, filling its parent; drawn behind header art. */
function GoldBurst() {
  const [white, pale, light, gold] = useThemeColors(['--color-white', '--color-gold-pale', '--color-gold-light', '--color-gold']);
  const beams = [-66, -44, -22, 0, 22, 44, 66];
  return (
    <Svg width="100%" height="100%" viewBox="0 0 220 120" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient id="burst-glow" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={white} stopOpacity={0.95} />
          <Stop offset="0.25" stopColor={pale} stopOpacity={0.8} />
          <Stop offset="0.6" stopColor={light} stopOpacity={0.3} />
          <Stop offset="1" stopColor={gold} stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id="burst-beam" x1="0" y1="1" x2="0" y2="0">
          <Stop offset="0" stopColor={pale} stopOpacity={0.55} />
          <Stop offset="1" stopColor={pale} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      {beams.map((angle) => (
        <Polygon key={angle} points="104,66 116,66 128,-30 92,-30" fill="url(#burst-beam)" transform={`rotate(${angle} 110 66)`} />
      ))}
      <Ellipse cx={110} cy={64} rx={100} ry={56} fill="url(#burst-glow)" />
    </Svg>
  );
}

/** The Team Up crests are drawn in a 360×190 box and scaled to the screen. */
const TEAM_CREST_W = 360;
const TEAM_CREST_H = 190;

/** A round gold pedestal seen from above, its top at y = `top`; drawn inside the crest's SVG. */
function GoldPedestal({ cx, top, id }: { cx: number; top: number; id: string }) {
  const [pale, light, gold, deep] = useThemeColors(['--color-gold-pale', '--color-gold-light', '--color-gold', '--color-gold-deep']);
  const rx = 56;
  const ry = 13;
  const depth = 12;
  return (
    <G>
      <Defs>
        <LinearGradient id={`${id}-side`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={deep} />
          <Stop offset="0.3" stopColor={gold} />
          <Stop offset="0.5" stopColor={pale} />
          <Stop offset="0.7" stopColor={gold} />
          <Stop offset="1" stopColor={deep} />
        </LinearGradient>
        <LinearGradient id={`${id}-top`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={light} />
          <Stop offset="1" stopColor={gold} />
        </LinearGradient>
        <RadialGradient id={`${id}-glow`} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={light} stopOpacity={0.32} />
          <Stop offset="0.6" stopColor={gold} stopOpacity={0.1} />
          <Stop offset="1" stopColor={gold} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={cx} cy={top} rx={rx + 22} ry={ry + 26} fill={`url(#${id}-glow)`} />
      <Path
        d={`M${cx - rx} ${top} V${top + depth} A${rx} ${ry} 0 0 0 ${cx + rx} ${top + depth} V${top} Z`}
        fill={`url(#${id}-side)`}
        stroke={deep}
        strokeWidth={0.8}
      />
      <Ellipse cx={cx} cy={top} rx={rx} ry={ry} fill={`url(#${id}-top)`} stroke={deep} strokeWidth={0.8} />
      <Ellipse cx={cx} cy={top + 1} rx={rx - 8} ry={ry - 3.5} fill={gold} stroke={deep} strokeWidth={0.6} opacity={0.9} />
    </G>
  );
}

/** A red "VS" shield in a gold frame, crowned, between two gold laurel branches; drawn inside the crest's SVG. */
function VsShield() {
  const [pale, light, gold, deep, redLight, red, redDark, ink] = useThemeColors([
    '--color-gold-pale',
    '--color-gold-light',
    '--color-gold',
    '--color-gold-deep',
    '--color-player-red',
    '--color-burgundy',
    '--color-burgundy-dark',
    '--color-text-on-gold',
  ]);
  // Laurel leaves along a circle round the shield, from its foot up past its shoulder.
  const leaves = [112, 124, 136, 148, 160, 172, 184, 196, 208, 220, 232].flatMap((deg) => {
    const rad = (deg * Math.PI) / 180;
    const x = 180 + 54 * Math.cos(rad);
    const y = 72 + 50 * Math.sin(rad);
    return [
      { x: x - 4 * Math.cos(rad), y: y - 4 * Math.sin(rad), angle: deg + 90 + 38 },
      { x: x + 5 * Math.cos(rad), y: y + 5 * Math.sin(rad), angle: deg + 90 - 38 },
    ];
  });
  return (
    <G>
      <Defs>
        <LinearGradient id="vs-gold" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={pale} />
          <Stop offset="0.45" stopColor={light} />
          <Stop offset="1" stopColor={deep} />
        </LinearGradient>
        <LinearGradient id="vs-red" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={redLight} />
          <Stop offset="0.5" stopColor={red} />
          <Stop offset="1" stopColor={redDark} />
        </LinearGradient>
      </Defs>
      {/* Laurels: a stem on each side, leaves along it. */}
      <Path d="M160 118 A54 50 0 0 1 147 30" stroke={gold} strokeWidth={2.2} fill="none" />
      <Path d="M200 118 A54 50 0 0 0 213 30" stroke={gold} strokeWidth={2.2} fill="none" />
      {leaves.map(({ x, y, angle }) => (
        <G key={`${x}-${y}`}>
          <Ellipse cx={x} cy={y} rx={10} ry={4.2} fill="url(#vs-gold)" stroke={deep} strokeWidth={0.5} transform={`rotate(${angle} ${x} ${y})`} />
          <Ellipse
            cx={360 - x}
            cy={y}
            rx={10}
            ry={4.2}
            fill="url(#vs-gold)"
            stroke={deep}
            strokeWidth={0.5}
            transform={`rotate(${-angle} ${360 - x} ${y})`}
          />
        </G>
      ))}
      {/* The shield: gold frame, red face, gold "VS". */}
      <Path d="M146 44 Q180 32 214 44 L212 76 Q208 100 180 114 Q152 100 148 76 Z" fill="url(#vs-gold)" stroke={deep} strokeWidth={1} />
      <Path d="M153 49 Q180 40 207 49 L205.5 76 Q202 95 180 107 Q158 95 154.5 76 Z" fill="url(#vs-red)" stroke={deep} strokeWidth={0.8} />
      <Path d="M157 52 Q180 45 203 52" stroke={pale} strokeWidth={1.2} fill="none" opacity={0.45} />
      <SvgText x={180} y={89} fontFamily={SERIF_TITLE_FONT_FAMILY} fontSize={28} fill={ink} textAnchor="middle" dy={1.5}>
        VS
      </SvgText>
      <SvgText x={180} y={89} fontFamily={SERIF_TITLE_FONT_FAMILY} fontSize={28} fill="url(#vs-gold)" stroke={deep} strokeWidth={0.6} textAnchor="middle">
        VS
      </SvgText>
      {/* The crown on top. */}
      <Path d="M156 38 L151 14 L167 26 L180 6 L193 26 L209 14 L204 38 Z" fill="url(#vs-gold)" stroke={deep} strokeWidth={1} strokeLinejoin="round" />
      <Path d="M155 34 H205 V40 Q180 44 155 40 Z" fill={gold} stroke={deep} strokeWidth={0.8} />
      <Circle cx={151} cy={13} r={3} fill={pale} stroke={deep} strokeWidth={0.6} />
      <Circle cx={180} cy={5} r={3.4} fill={pale} stroke={deep} strokeWidth={0.6} />
      <Circle cx={209} cy={13} r={3} fill={pale} stroke={deep} strokeWidth={0.6} />
      <Circle cx={180} cy={28} r={3} fill={red} stroke={deep} strokeWidth={0.6} />
      <Circle cx={166} cy={31} r={2.2} fill={red} stroke={deep} strokeWidth={0.5} />
      <Circle cx={194} cy={31} r={2.2} fill={red} stroke={deep} strokeWidth={0.5} />
    </G>
  );
}

/** The pawns on the two pedestals: centre x, foot y and height, in crest units. */
const TEAM_PAWNS: readonly { color: PlayerColor; x: number; foot: number; size: number }[] = [
  { color: 'red', x: 64, foot: 98, size: 62 },
  { color: 'blue', x: 102, foot: 98, size: 62 },
  { color: 'yellow', x: 258, foot: 98, size: 62 },
  { color: 'green', x: 296, foot: 98, size: 62 },
];
const PEDESTAL_TOP = 92;

const TEAM_SPARKLES = [
  [64, 40, 9],
  [298, 46, 9],
  [128, 22, 6],
  [236, 18, 6],
] as const;

/**
 * The Team Up page header: the LudoQuest logo; red & blue pawns and yellow & green pawns on gold pedestals either
 * side of a crowned VS shield in laurels; "Team Up" on an arched red ribbon; `badge` on its lower edge; then `subtitle`.
 */
export function TeamUpCrest({ badge, subtitle }: { badge?: ReactNode; subtitle?: string }) {
  const { width } = useWindowDimensions();
  const crestWidth = Math.min(width - 32, 380);
  const s = crestWidth / TEAM_CREST_W;
  const [pale, light, gold] = useThemeColors(['--color-gold-pale', '--color-gold-light', '--color-gold']);
  const box = { width: crestWidth, height: TEAM_CREST_H * s };
  const title = 'Team Up';
  return (
    <Animated.View entering={enter.fade()} className="items-center">
      <LudoQuestLogo width={130} />
      <View className="-mt-4" style={box} accessibilityRole="header" accessibilityLabel={title}>
        {/* Behind the ribbon: a soft warm glow, the two pedestals and the crowned VS shield. */}
        <Svg {...box} viewBox={`0 0 ${TEAM_CREST_W} ${TEAM_CREST_H}`} style={StyleSheet.absoluteFill}>
          <Defs>
            <RadialGradient id="team-glow" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={light} stopOpacity={0.28} />
              <Stop offset="0.6" stopColor={gold} stopOpacity={0.1} />
              <Stop offset="1" stopColor={gold} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx={180} cy={78} rx={120} ry={66} fill="url(#team-glow)" />
          {TEAM_SPARKLES.map(([x, y, size]) => {
            const r = size / 2;
            const w = r * 0.28;
            return (
              <Path
                key={`${x}-${y}`}
                d={`M${x} ${y - r} L${x + w} ${y - w} L${x + r} ${y} L${x + w} ${y + w} L${x} ${y + r} L${x - w} ${y + w} L${x - r} ${y} L${x - w} ${y - w} Z`}
                fill={pale}
              />
            );
          })}
          <GoldPedestal cx={83} top={PEDESTAL_TOP} id="pedestal-a" />
          <GoldPedestal cx={277} top={PEDESTAL_TOP} id="pedestal-b" />
          <VsShield />
        </Svg>

        {/* Each team's two pawns standing on its pedestal. */}
        {TEAM_PAWNS.map(({ color, x, foot, size }) => (
          <View key={color} pointerEvents="none" className="absolute" style={{ left: (x - (size * 22) / 62) * s, top: (foot - size) * s }}>
            <GlossyPawn color={color} size={size * s} />
          </View>
        ))}

        {/* The ribbon and its title, in front of the pedestals. */}
        <CrestRibbon title={title} box={box} />
      </View>
      {/* Pinned to the ribbon's lower edge. */}
      {badge && (
        <View className="items-center" style={{ marginTop: -36 * s }}>
          {badge}
        </View>
      )}
      {subtitle && (
        <AppText variant="bodyStrong" tone="default" align="center" className="mt-1">
          {subtitle}
        </AppText>
      )}
    </Animated.View>
  );
}

/** The red ribbon with a gold serif title, drawn over a crest of 360×190 units (shared by the Team Up crests). */
function CrestRibbon({ title, box }: { title: string; box: { width: number; height: number } }) {
  const [pale, light, gold, deep, bandLight, band, bandDark, ink] = useThemeColors([
    '--color-gold-pale',
    '--color-gold-light',
    '--color-gold',
    '--color-gold-deep',
    '--color-player-red',
    '--color-burgundy',
    '--color-burgundy-dark',
    '--color-text-on-gold',
  ]);
  return (
    <Svg {...box} viewBox={`0 0 ${TEAM_CREST_W} ${TEAM_CREST_H}`} style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id="team-band" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={bandLight} />
          <Stop offset="0.45" stopColor={band} />
          <Stop offset="1" stopColor={bandDark} />
        </LinearGradient>
        <LinearGradient id="team-tail" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={band} />
          <Stop offset="1" stopColor={bandDark} />
        </LinearGradient>
        <LinearGradient id="team-text" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={pale} />
          <Stop offset="0.55" stopColor={light} />
          <Stop offset="1" stopColor={gold} />
        </LinearGradient>
        <Path id="team-line" d="M36 160 Q180 142 324 160" />
      </Defs>
      <Path d="M4 132 H58 V176 H4 L20 154 Z" fill="url(#team-tail)" stroke={gold} strokeWidth={2} strokeLinejoin="round" />
      <Path d="M356 132 H302 V176 H356 L340 154 Z" fill="url(#team-tail)" stroke={gold} strokeWidth={2} strokeLinejoin="round" />
      <Path d="M42 166 L58 176 V164 Z" fill={bandDark} />
      <Path d="M318 166 L302 176 V164 Z" fill={bandDark} />
      <Path d="M42 124 Q180 108 318 124 L318 170 Q180 154 42 170 Z" fill="url(#team-band)" stroke={gold} strokeWidth={3.2} strokeLinejoin="round" />
      <Path d="M48 129 Q180 114 312 129" stroke={pale} strokeWidth={1.2} fill="none" opacity={0.55} />
      <Path d="M48 164 Q180 149 312 164" stroke={deep} strokeWidth={1.2} fill="none" opacity={0.7} />
      {/* A dark copy a little lower gives the gold letters depth. */}
      <SvgText fontFamily={SERIF_TITLE_FONT_FAMILY} fontSize={36} fill={ink} textAnchor="middle" dy={2}>
        <TextPath href="#team-line" startOffset="50%">
          {title}
        </TextPath>
      </SvgText>
      <SvgText fontFamily={SERIF_TITLE_FONT_FAMILY} fontSize={36} fill="url(#team-text)" stroke={deep} strokeWidth={0.9} textAnchor="middle">
        <TextPath href="#team-line" startOffset="50%">
          {title}
        </TextPath>
      </SvgText>
    </Svg>
  );
}

/** A team flag on a slanted gold pole; drawn inside a crest's SVG with the pole's foot at (x, y). */
function CrestFlag({ color, x, y, angle, mirror = false, emblem = true, size = 1 }: {
  color: keyof typeof FLAG_FACE;
  x: number;
  y: number;
  angle: number;
  mirror?: boolean;
  /** The two-player figures on the cloth (Team Up); plain cloth otherwise. */
  emblem?: boolean;
  size?: number;
}) {
  const [light, base, dark, pale, gold, deep, white] = useThemeColors([
    ...FLAG_FACE[color],
    '--color-gold-pale',
    '--color-gold',
    '--color-gold-deep',
    '--color-white',
  ]);
  const id = `crest-flag-${color}`;
  // Drawn with the cloth flying to the left; `mirror` flies it right.
  return (
    <G transform={`translate(${x} ${y}) rotate(${angle}) scale(${(mirror ? -1 : 1) * size} ${size})`}>
      <Defs>
        <LinearGradient id={`${id}-cloth`} x1="1" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={light} />
          <Stop offset="0.5" stopColor={base} />
          <Stop offset="1" stopColor={dark} />
        </LinearGradient>
        <LinearGradient id={`${id}-pole`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={deep} />
          <Stop offset="0.35" stopColor={gold} />
          <Stop offset="0.5" stopColor={pale} />
          <Stop offset="0.7" stopColor={gold} />
          <Stop offset="1" stopColor={deep} />
        </LinearGradient>
        <RadialGradient id={`${id}-tip`} cx="35%" cy="35%" r="65%">
          <Stop offset="0" stopColor={pale} />
          <Stop offset="0.5" stopColor={gold} />
          <Stop offset="1" stopColor={deep} />
        </RadialGradient>
      </Defs>
      <Rect x={-2.6} y={-140} width={5.2} height={140} rx={2.6} fill={`url(#${id}-pole)`} />
      <Path d="M0 -136 C-22 -146 -50 -124 -90 -138 V-78 C-50 -64 -22 -86 0 -76 Z" fill={`url(#${id}-cloth)`} stroke={dark} strokeWidth={1} strokeLinejoin="round" />
      <Path d="M-4 -130 C-24 -138 -50 -118 -86 -131" stroke={white} strokeWidth={1.4} fill="none" opacity={0.3} />
      {/* The players emblem: one figure in front of another. */}
      {emblem && (
        <G>
          <Circle cx={-36} cy={-118} r={5.5} fill={white} opacity={0.8} />
          <Path d="M-46 -95 Q-46 -108 -36 -108 Q-26 -108 -26 -95 Z" fill={white} opacity={0.8} />
          <Circle cx={-52} cy={-115} r={7} fill={white} />
          <Path d="M-66 -89 Q-66 -105 -52 -105 Q-38 -105 -38 -89 Z" fill={white} />
        </G>
      )}
      <Rect x={-4.2} y={-141} width={8.4} height={3.4} rx={1.7} fill={gold} stroke={deep} strokeWidth={0.5} />
      <Circle cy={-146} r={5.6} fill={`url(#${id}-tip)`} stroke={deep} strokeWidth={0.6} />
    </G>
  );
}

/** A crimson shield in a gold frame with a gold hourglass on it; drawn inside a crest's SVG. */
function HourglassShield() {
  const [pale, light, gold, deep, faceLight, face, faceDark] = useThemeColors([
    '--color-gold-pale',
    '--color-gold-light',
    '--color-gold',
    '--color-gold-deep',
    '--color-player-red',
    '--color-burgundy',
    '--color-burgundy-dark',
  ]);
  return (
    <G>
      <Defs>
        <LinearGradient id="hg-gold" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={pale} />
          <Stop offset="0.45" stopColor={light} />
          <Stop offset="1" stopColor={deep} />
        </LinearGradient>
        <LinearGradient id="hg-face" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={faceLight} />
          <Stop offset="0.5" stopColor={face} />
          <Stop offset="1" stopColor={faceDark} />
        </LinearGradient>
      </Defs>
      <Path d="M144 40 Q180 27 216 40 L214 74 Q210 100 180 116 Q150 100 146 74 Z" fill="url(#hg-gold)" stroke={deep} strokeWidth={1} />
      <Path d="M151 45 Q180 35 209 45 L207.5 74 Q204 95 180 109 Q156 95 152.5 74 Z" fill="url(#hg-face)" stroke={deep} strokeWidth={0.8} />
      <Path d="M155 48 Q180 40 205 48" stroke={pale} strokeWidth={1.2} fill="none" opacity={0.45} />
      {/* The hourglass: posts, glass, falling sand, then the top and bottom plates. */}
      <Rect x={165} y={54} width={2.4} height={38} rx={1.2} fill={gold} />
      <Rect x={192.6} y={54} width={2.4} height={38} rx={1.2} fill={gold} />
      <Path d="M169 55 C169 66 177 70 179 73 C177 76 169 80 169 91 H191 C191 80 183 76 181 73 C183 70 191 66 191 55 Z" fill={pale} fillOpacity={0.2} stroke={pale} strokeWidth={1.1} />
      <Path d="M172 59 H188 C187 65 182 69 180 71 C178 69 173 65 172 59 Z" fill={light} />
      <Path d="M180 71 V87" stroke={light} strokeWidth={1} />
      <Path d="M171 90.5 C173 84 177 82 180 82 C183 82 187 84 189 90.5 Z" fill={light} />
      <Rect x={162} y={50} width={36} height={5} rx={2} fill="url(#hg-gold)" stroke={deep} strokeWidth={0.6} />
      <Rect x={162} y={91} width={36} height={5} rx={2} fill="url(#hg-gold)" stroke={deep} strokeWidth={0.6} />
    </G>
  );
}

/** Where the laurel branches around the waiting room die curve, in the crest's 360×190 box. */
const MEDAL_CX = 180;
const MEDAL_CY = 82;
const MEDAL_R = 57;

function medalPoint(degrees: number, radius = MEDAL_R): [number, number] {
  const radians = (degrees * Math.PI) / 180;
  return [MEDAL_CX + Math.cos(radians) * radius, MEDAL_CY + Math.sin(radians) * radius];
}

/** A tilted die in a warm glow, framed by two laurel branches; drawn inside a crest's SVG, centred on (180, 82). */
function DiceMedallion() {
  const [archLight, archDark, pale, light, gold, dark, deep, face, faceShade, pip, pipDark] = useThemeColors([
    '--color-burgundy',
    '--color-burgundy-dark',
    '--color-gold-pale',
    '--color-gold-light',
    '--color-gold',
    '--color-gold-dark',
    '--color-gold-deep',
    '--color-dice-face',
    '--color-dice-face-shade',
    '--color-player-red',
    '--color-player-red-dark',
  ]);
  // Pairs of pointed leaves along each branch, one leaning out and one in, smaller towards the tip.
  const start = medalPoint(108);
  const end = medalPoint(238);
  const leaves = Array.from({ length: 7 }, (_, index) => {
    const degrees = 116 + index * 17;
    const [x, y] = medalPoint(degrees);
    const scale = 0.95 - index * 0.06;
    return [
      { key: `o${degrees}`, x, y, rotate: degrees + 45, scale },
      { key: `i${degrees}`, x, y, rotate: degrees + 135, scale: scale * 0.8 },
    ];
  }).flat();
  leaves.push({ key: 'tip', x: end[0], y: end[1], rotate: 238 + 90, scale: 0.65 });
  const branch = (
    <G>
      <Path d={`M${start.join(' ')} A${MEDAL_R} ${MEDAL_R} 0 0 1 ${end.join(' ')}`} stroke={dark} strokeWidth={2.2} fill="none" strokeLinecap="round" />
      {leaves.map((leaf) => (
        <G key={leaf.key} transform={`translate(${leaf.x} ${leaf.y}) rotate(${leaf.rotate}) scale(${leaf.scale})`}>
          <Path d="M0 0 C5 -6 13 -6 18 0 C13 6 5 6 0 0 Z" fill="url(#medal-leaf)" stroke={deep} strokeWidth={0.7} />
          <Path d="M2 0 H15" stroke={dark} strokeWidth={0.7} opacity={0.7} />
        </G>
      ))}
    </G>
  );
  const pips = [
    [-12, -12],
    [12, -12],
    [0, 0],
    [-12, 12],
    [12, 12],
  ];
  return (
    <G>
      <Defs>
        <RadialGradient id="medal-glow" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={pale} stopOpacity={0.75} />
          <Stop offset="0.45" stopColor={light} stopOpacity={0.3} />
          <Stop offset="1" stopColor={gold} stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="medal-arch" cx="50%" cy="45%" r="60%">
          <Stop offset="0" stopColor={light} stopOpacity={0.9} />
          <Stop offset="0.35" stopColor={archLight} />
          <Stop offset="1" stopColor={archDark} />
        </RadialGradient>
        <LinearGradient id="medal-rim" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={pale} />
          <Stop offset="0.4" stopColor={light} />
          <Stop offset="1" stopColor={dark} />
        </LinearGradient>
        <LinearGradient id="medal-leaf" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={light} />
          <Stop offset="1" stopColor={dark} />
        </LinearGradient>
        <LinearGradient id="medal-die" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={face} />
          <Stop offset="1" stopColor={faceShade} />
        </LinearGradient>
      </Defs>
      <Circle cx={MEDAL_CX} cy={MEDAL_CY} r={64} fill="url(#medal-glow)" />
      {branch}
      <G transform="translate(360 0) scale(-1 1)">{branch}</G>
      {/* A glowing crimson arch in a gold rim behind the die, its foot hidden by the ribbon. */}
      <Path d="M136 128 V84 A44 44 0 0 1 224 84 V128 Z" fill="url(#medal-arch)" stroke={deep} strokeWidth={7} strokeLinejoin="round" />
      <Path d="M136 128 V84 A44 44 0 0 1 224 84 V128" fill="none" stroke="url(#medal-rim)" strokeWidth={4.5} />
      <Path d="M142 128 V85 A38 38 0 0 1 218 85 V128" fill="none" stroke={pale} strokeWidth={0.8} opacity={0.5} />
      {/* The die, tipped over: its darker side shows below and to the right of the face. */}
      <G transform={`translate(${MEDAL_CX} ${MEDAL_CY}) rotate(-16)`}>
        <Rect x={-23} y={-21} width={50} height={50} rx={11} fill={faceShade} />
        <Rect x={-23} y={-21} width={50} height={50} rx={11} fill={deep} opacity={0.25} />
        <Rect x={-26} y={-26} width={50} height={50} rx={11} fill="url(#medal-die)" stroke={faceShade} strokeWidth={1} />
        {pips.map(([x, y]) => (
          <G key={`${x}-${y}`}>
            <Circle cx={x - 1} cy={y - 1} r={5.4} fill={pipDark} />
            <Circle cx={x - 1.6} cy={y - 1.6} r={4.6} fill={pip} />
          </G>
        ))}
      </G>
    </G>
  );
}

/** The room's name in a dark pill, between gold rules with a small gold diamond at each end. */
function RoomNamePill({ label }: { label: string }) {
  const diamond = 'h-2 w-2 rotate-45 border border-gold-pale bg-gold';
  return (
    <View className="w-full flex-row items-center gap-1.5 px-2">
      <GoldRule fade="left" />
      <View className={diamond} />
      <View className="max-w-[70%] rounded-full border border-gold-light bg-night-deep px-6 py-1">
        <AppText variant="bodyStrong" tone="default" align="center" numberOfLines={1}>
          {label}
        </AppText>
      </View>
      <View className={diamond} />
      <GoldRule fade="right" />
    </View>
  );
}

/**
 * The waiting room header: the LudoQuest logo, flags behind the centre art, "Waiting" on the red ribbon,
 * a caption or badge under it, then the room's name. Team Up shows a blue and a red flag around a crimson
 * shield with a gold hourglass; a classic room shows all four colours' flags around a die in a gold frame.
 */
export function WaitingCrest({ caption, badge, roomName, classic = false }: { caption?: string; badge?: ReactNode; roomName?: string; classic?: boolean }) {
  const { width } = useWindowDimensions();
  const crestWidth = Math.min(width - 32, 380);
  const s = crestWidth / TEAM_CREST_W;
  const [pale, light, gold] = useThemeColors(['--color-gold-pale', '--color-gold-light', '--color-gold']);
  const box = { width: crestWidth, height: TEAM_CREST_H * s };
  return (
    <Animated.View entering={enter.fade()} className="items-center">
      <LudoQuestLogo width={130} />
      <View className="-mt-4" style={box} accessibilityRole="header" accessibilityLabel="Waiting">
        <Svg {...box} viewBox={`0 0 ${TEAM_CREST_W} ${TEAM_CREST_H}`} style={StyleSheet.absoluteFill}>
          <Defs>
            <RadialGradient id="wait-glow" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={light} stopOpacity={0.3} />
              <Stop offset="0.6" stopColor={gold} stopOpacity={0.1} />
              <Stop offset="1" stopColor={gold} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx={180} cy={78} rx={120} ry={66} fill="url(#wait-glow)" />
          {TEAM_SPARKLES.map(([x, y, size]) => {
            const r = size / 2;
            const w = r * 0.28;
            return (
              <Path
                key={`${x}-${y}`}
                d={`M${x} ${y - r} L${x + w} ${y - w} L${x + r} ${y} L${x + w} ${y + w} L${x} ${y + r} L${x - w} ${y + w} L${x - r} ${y} L${x - w} ${y - w} Z`}
                fill={pale}
              />
            );
          })}
          {classic ? (
            <>
              <CrestFlag color="blue" x={152} y={130} angle={-34} emblem={false} size={0.85} />
              <CrestFlag color="yellow" x={152} y={134} angle={-56} emblem={false} size={0.7} />
              <CrestFlag color="red" x={208} y={130} angle={34} mirror emblem={false} size={0.85} />
              <CrestFlag color="green" x={208} y={134} angle={56} mirror emblem={false} size={0.7} />
              <DiceMedallion />
            </>
          ) : (
            <>
              <CrestFlag color="blue" x={158} y={134} angle={-30} />
              <CrestFlag color="red" x={202} y={134} angle={30} mirror />
              <HourglassShield />
            </>
          )}
        </Svg>
        <CrestRibbon title="Waiting" box={box} />
      </View>
      <View className="items-center gap-2" style={{ width: crestWidth, marginTop: -22 * s }}>
        {badge}
        {caption && (
          <AppText variant="caption" tone="default" align="center" raised>
            {caption}
          </AppText>
        )}
        {roomName && <RoomNamePill label={roomName} />}
      </View>
    </Animated.View>
  );
}

/** The room code in a dark inset (long-press to copy) and a gold-rimmed Share Invite button. */
export function RoomCodeCard({ code, onShare }: { code: string; onShare: () => void }) {
  const gold = useThemeColor('--color-gold-light');
  // Sized from the inset's measured width, so the whole code always shows (Android's auto-fit cuts it off instead).
  const [insetWidth, setInsetWidth] = useState(0);
  const fontSize = insetWidth > 0 ? Math.max(14, Math.min(26, (insetWidth - 24) / (Math.max(code.length, 4) * 0.84))) : 20;
  return (
    <View className="mt-2 flex-row items-center gap-2">
      <View
        className="min-w-0 flex-1 gap-1 rounded-input border border-gold-line bg-night-deep px-3 pt-2 pb-1.5"
        onLayout={(event) => setInsetWidth(event.nativeEvent.layout.width)}>
        <View className="flex-row items-center gap-1.5">
          <KeyRound size={13} color={gold} strokeWidth={2.4} />
          <AppText variant="micro" tone="soft" numberOfLines={1}>
            Room Code
          </AppText>
        </View>
        <AppText
          variant="h1"
          tone="gold"
          selectable
          style={{ fontSize, lineHeight: Math.round(fontSize * 1.35), letterSpacing: 1.5 }}
          accessibilityLabel={`Room code ${code.split('').join(' ')}`}>
          {code}
        </AppText>
      </View>
      <BouncyPressable
        onPress={onShare}
        scaleTo={pressScale.subtle}
        accessibilityRole="button"
        accessibilityLabel="Share invite"
        className="h-10 flex-row items-center gap-1.5 rounded-full border-2 border-gold-light bg-night-deep px-2.5">
        <Share2 size={16} color={gold} strokeWidth={2.4} />
        <AppText variant="label" tone="heading" numberOfLines={1}>
          Share Invite
        </AppText>
      </BouncyPressable>
    </View>
  );
}

/** Card width that fits the code and both buttons on one line. */
const CODE_CARD_ROW_WIDTH = 340;

/** A blue pill button with an icon, e.g. Copy or Share Invite on the room code card. */
function BluePillButton({ label, icon: Icon, onPress }: { label: string; icon: LucideIcon; onPress: () => void }) {
  const white = useThemeColor('--color-white');
  return (
    <BouncyPressable
      onPress={onPress}
      scaleTo={pressScale.subtle}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-8 flex-row items-center justify-center gap-1 overflow-hidden rounded-full border border-player-blue-light bg-gradient-mode-classic px-2.5">
      <View pointerEvents="none" className="absolute inset-x-0 top-0 h-1/2 bg-gradient-gloss opacity-20" />
      <Icon size={13} color={white} strokeWidth={2.4} />
      <AppText variant="tiny" tone="default" numberOfLines={1}>
        {label}
      </AppText>
    </BouncyPressable>
  );
}

/**
 * A classic room's code card: "Room Code" over the code in a dark inset, a gold divider, then Copy and
 * Share Invite. `corner` (the room options button) sits on the card's top-right border.
 */
export function RoomCodePanel({ code, onCopy, onShare, corner }: { code: string; onCopy: () => void; onShare: () => void; corner?: ReactNode }) {
  // Sized from the inset's measured width, so the whole code always shows (Android's auto-fit cuts it off instead).
  const [insetWidth, setInsetWidth] = useState(0);
  // Copy and Share Invite sit side by side when the card is wide enough, otherwise one above the other.
  const [cardWidth, setCardWidth] = useState(0);
  const sideBySide = cardWidth >= CODE_CARD_ROW_WIDTH;
  const fontSize = insetWidth > 0 ? Math.max(14, Math.min(26, (insetWidth - 14) / (Math.max(code.length, 4) * 0.84))) : 20;
  return (
    <Animated.View entering={enter.fadeUp(1)} className="pt-1">
      <View
        className="flex-row items-center gap-2 rounded-card border-2 border-gold-light bg-gradient-glass py-2.5 pr-2 pl-2.5 shadow-glow-gold"
        onLayout={(event) => setCardWidth(event.nativeEvent.layout.width)}>
        <View className="min-w-0 flex-1 items-center gap-1">
          <AppText variant="caption" tone="soft" numberOfLines={1}>
            Room Code
          </AppText>
          <View
            className="w-full items-center justify-center rounded-input border border-gold-faint bg-night-deep px-1.5 py-1"
            onLayout={(event) => setInsetWidth(event.nativeEvent.layout.width)}>
            <AppText
              variant="h2"
              tone="gold"
              selectable
              style={{ fontSize, lineHeight: Math.round(fontSize * 1.35), letterSpacing: 1 }}
              accessibilityLabel={`Room code ${code.split('').join(' ')}`}>
              {code}
            </AppText>
          </View>
        </View>
        <View className="h-12 w-px bg-gold-line" />
        <View className={cn('shrink-0 gap-1.5', sideBySide ? 'flex-row' : 'items-stretch')}>
          <BluePillButton label="Copy" icon={Copy} onPress={onCopy} />
          <BluePillButton label="Share Invite" icon={Share2} onPress={onShare} />
        </View>
      </View>
      {corner}
    </Animated.View>
  );
}

export interface RoomDialogAction {
  label: string;
  /** gold: the main choice; danger: closes or gives something up; plain: cancel. */
  kind: 'gold' | 'danger' | 'plain';
  icon?: LucideIcon;
  onPress: () => void;
}

const DIALOG_BUTTON: Record<RoomDialogAction['kind'], { face: string; tone: 'onGold' | 'default' | 'heading'; icon: ColorToken }> = {
  gold: { face: 'border-gold-light bg-gradient-gold-rim', tone: 'onGold', icon: '--color-text-on-gold' },
  danger: { face: 'border-burgundy-light bg-gradient-play', tone: 'default', icon: '--color-white' },
  plain: { face: 'border-gold-line bg-night-deep', tone: 'heading', icon: '--color-gold-light' },
};

function DialogButton({ action, onPress }: { action: RoomDialogAction; onPress: () => void }) {
  const style = DIALOG_BUTTON[action.kind];
  const iconColor = useThemeColor(style.icon);
  const Icon = action.icon;
  return (
    <BouncyPressable
      onPress={onPress}
      scaleTo={pressScale.subtle}
      accessibilityRole="button"
      accessibilityLabel={action.label}
      className={cn('h-11 flex-row items-center justify-center gap-2 overflow-hidden rounded-full border-2 px-4', style.face)}>
      {action.kind !== 'plain' && <View pointerEvents="none" className="absolute inset-x-0 top-0 h-1/2 bg-gradient-gloss opacity-20" />}
      {Icon && <Icon size={17} color={iconColor} strokeWidth={2.4} />}
      <AppText variant="title" tone={style.tone} numberOfLines={1}>
        {action.label}
      </AppText>
    </BouncyPressable>
  );
}

/** A themed pop-up in place of the system alert: gold-rimmed glass card, title, message and pill buttons. */
export function RoomDialog({ visible, title, message, actions, onClose }: {
  visible: boolean;
  title: string;
  message: string;
  actions: readonly RoomDialogAction[];
  onClose: () => void;
}) {
  const gold = useThemeColor('--color-gold-light');
  // Close first, then act, the way a system alert does.
  const choose = (action: RoomDialogAction) => {
    onClose();
    action.onPress();
  };
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" className="flex-1 items-center justify-center bg-shadow px-6">
        {visible && (
          // Swallows taps so only the dark area around the card closes it.
          <Animated.View
            entering={enter.pop(0)}
            onStartShouldSetResponder={() => true}
            accessibilityViewIsModal
            className="w-full max-w-sm gap-3 rounded-card border-2 border-gold-light bg-gradient-glass px-4 pt-3.5 pb-4 shadow-glow-gold">
            <View pointerEvents="none" className="absolute inset-[3px] rounded-card-inner border border-gold-faint" />
            <BouncyPressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close"
              className="absolute top-2.5 right-2.5 z-10 h-8 w-8 items-center justify-center rounded-full border border-gold-light bg-night-deep">
              <X size={16} color={gold} strokeWidth={2.6} />
            </BouncyPressable>
            <AppText variant="fancy" tone="heading" align="center" raised className="px-8">
              {title}
            </AppText>
            <View className="flex-row items-center gap-2">
              <GoldRule fade="left" />
              <View className="h-1.5 w-1.5 rotate-45 bg-gold" />
              <GoldRule fade="right" />
            </View>
            <AppText variant="body" tone="soft" align="center">
              {message}
            </AppText>
            <View className="gap-2 pt-1">
              {actions.map((action) => (
                <DialogButton key={action.label} action={action} onPress={() => choose(action)} />
              ))}
            </View>
          </Animated.View>
        )}
      </Pressable>
    </Modal>
  );
}

/** A section pill between two gold rules, e.g. "Assign Teams (2 vs 2)". */
export function RuledPill({ label, icon: Icon }: { label: string; icon?: LucideIcon }) {
  const gold = useThemeColor('--color-gold-light');
  return (
    <View className="flex-row items-center gap-2">
      <GoldRule fade="left" />
      <View className="flex-row items-center gap-1.5 rounded-full border border-gold-light bg-night-deep px-4 py-0.5">
        {Icon && <Icon size={16} color={gold} fill={gold} fillOpacity={0.3} strokeWidth={2.2} />}
        <AppText variant="title" tone="heading" align="center" numberOfLines={1}>
          {label}
        </AppText>
      </View>
      <GoldRule fade="right" />
    </View>
  );
}

/** A left-aligned heading with an icon, trailed by a gold rule, e.g. "Players 1/4". */
export function RuledHeading({ label, icon: Icon }: { label: string; icon: LucideIcon }) {
  const gold = useThemeColor('--color-gold-light');
  return (
    <View className="flex-row items-center gap-2">
      <Icon size={18} color={gold} fill={gold} fillOpacity={0.3} strokeWidth={2.2} />
      <AppText variant="title" tone="heading">
        {label}
      </AppText>
      <GoldRule fade="right" />
    </View>
  );
}

/** A compact team banner for the waiting room: crown, the team's two pawns, name, colours and n/2 joined. */
export function TeamBanner({ team, count }: { team: Team; count: number }) {
  const gold = useThemeColor('--color-gold-light');
  const [first, second] = TEAM_COLORS[team];
  const name = (color: PlayerColor) => color.charAt(0).toUpperCase() + color.slice(1);
  const rim = team === 0 ? 'border-player-red-light' : 'border-player-green-light';
  return (
    <View className="flex-1 pt-2" accessible accessibilityLabel={`${TEAM_NAMES[team]}, ${name(first)} and ${name(second)}, ${count} of 2 joined`}>
      <View className={cn('h-16 flex-row items-center gap-1.5 overflow-hidden rounded-input border-2 px-1.5', rim, TEAM_FACE[team])}>
        <View pointerEvents="none" className="absolute inset-x-0 top-0 h-2/5 bg-gradient-gloss opacity-15" />
        <View className="flex-row items-end">
          <View className="-mr-2.5">
            <GlossyPawn color={first} size={30} />
          </View>
          <GlossyPawn color={second} size={30} />
        </View>
        <View className="min-w-0 flex-1">
          <AppText variant="bodyLarge" tone="heading" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} raised>
            {TEAM_NAMES[team]}
          </AppText>
          <AppText variant="micro" tone="default" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
            {name(first)} + {name(second)}
          </AppText>
          <AppText variant="micro" tone={count === 2 ? 'success' : 'gold'} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
            {count}/2 joined
          </AppText>
        </View>
      </View>
      <View pointerEvents="none" className="absolute inset-x-0 top-0 items-center">
        <Crown size={16} color={gold} fill={gold} strokeWidth={1.8} />
      </View>
    </View>
  );
}

/** A small grey pawn for an empty seat. */
function GreyPawn({ size }: { size: number }) {
  const [light, base, dark] = useThemeColors(['--color-text-soft', '--color-text-muted', '--color-pillar-light']);
  return (
    <Svg width={size * 0.75} height={size} viewBox="0 0 30 40">
      <Path d="M8 34 C9 26 11 20 15 16 C19 20 21 26 22 34 Z" fill={base} />
      <Circle cx={15} cy={10} r={7} fill={base} />
      <Circle cx={12.6} cy={7.6} r={2.2} fill={light} opacity={0.7} />
      <Rect x={5} y={33} width={20} height={5} rx={2.5} fill={dark} />
    </Svg>
  );
}

/** Waiting room: a big die in a gold burst, wrapped in laurels, with a flag in every colour. */
export function WaitingArt() {
  const [gold, deep] = useThemeColors(['--color-gold', '--color-gold-deep']);
  const laurel = (mirror: boolean) => (
    <Svg width={34} height={64} viewBox="0 0 34 64" style={mirror ? { transform: [{ scaleX: -1 }] } : undefined}>
      <Path d="M28 62 C8 52 4 28 14 4" stroke={deep} strokeWidth={2.4} fill="none" />
      {[10, 22, 34, 46].map((y, index) => (
        <Ellipse key={y} cx={10 + index * 1.5} cy={y} rx={6} ry={3} fill={gold} stroke={deep} strokeWidth={0.6} transform={`rotate(-40 ${10 + index * 1.5} ${y})`} />
      ))}
    </Svg>
  );
  return (
    <View className="h-28 w-60 items-center justify-center" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <GoldBurst />
      <View className="absolute top-3 left-0 -rotate-12">
        <Flag color="blue" size={46} mirror />
      </View>
      <View className="absolute top-7 left-6 -rotate-6">
        <Flag color="yellow" size={42} mirror />
      </View>
      <View className="absolute top-3 right-0 rotate-12">
        <Flag color="red" size={46} />
      </View>
      <View className="absolute top-7 right-6 rotate-6">
        <Flag color="green" size={42} />
      </View>
      <View className="mt-4 flex-row items-center">
        {laurel(false)}
        <View className="rotate-6">
          <Dice value={5} size={54} />
        </View>
        {laurel(true)}
      </View>
    </View>
  );
}

const TEAM_FACE: Record<Team, string> = { 0: 'bg-gradient-mode-multi', 1: 'bg-gradient-mode-ai' };

/**
 * A team's two colours on a gold dish with its name. Selectable on Team Up; in the waiting room it
 * shows the team colour and how many have joined it.
 */
export function TeamCard({ team, selected = false, onPress, tinted = false, count }: {
  team: Team;
  selected?: boolean;
  onPress?: () => void;
  /** Use the team's colour as the card face instead of dark glass. */
  tinted?: boolean;
  /** Players on this team so far, shown as n/2. */
  count?: number;
}) {
  const ink = useThemeColor('--color-text-on-gold');
  const [first, second] = TEAM_COLORS[team];
  const caption = `${first.charAt(0).toUpperCase()}${first.slice(1)} + ${second.charAt(0).toUpperCase()}${second.slice(1)}`;
  const body = (
    <View
      className={cn(
        'items-center overflow-hidden rounded-card border-2 px-2 pt-1 pb-2',
        tinted ? TEAM_FACE[team] : 'bg-gradient-glass',
        selected ? 'border-gold-light shadow-glow-gold' : 'border-gold-line',
      )}>
      <View pointerEvents="none" className="absolute inset-x-0 top-0 h-2/5 bg-gradient-gloss opacity-15" />
      <PawnPair colors={TEAM_COLORS[team]} scale={0.7} />
      <AppText variant="bodyLarge" tone="heading" align="center" numberOfLines={1} raised>
        {TEAM_NAMES[team]}
      </AppText>
      <AppText variant="micro" tone="soft" align="center" numberOfLines={1}>
        {caption}
      </AppText>
      {count !== undefined && (
        <View className="absolute top-1.5 left-1.5 rounded-full border border-gold-line bg-night-deep px-2">
          <AppText variant="micro" tone={count === 2 ? 'success' : 'gold'}>
            {count}/2
          </AppText>
        </View>
      )}
    </View>
  );
  const tick = selected && onPress && (
    <View className="absolute -top-1.5 -right-1.5 h-6 w-6 items-center justify-center rounded-full border border-gold-pale bg-gradient-gold">
      <Check size={14} color={ink} strokeWidth={3.5} />
    </View>
  );
  if (!onPress) return <View className="flex-1">{body}</View>;
  return (
    <BouncyPressable
      onPress={onPress}
      scaleTo={pressScale.subtle}
      accessibilityRole="radio"
      accessibilityLabel={`${TEAM_NAMES[team]}, ${caption}`}
      accessibilityState={{ selected }}
      className="flex-1">
      {body}
      {tick}
    </BouncyPressable>
  );
}

/** A row of short facts split by thin gold lines, e.g. "2 vs 2 · Play Online · Work Together". */
export function InfoStrip({ items }: { items: readonly { art: ReactNode; title: string; caption: string }[] }) {
  return (
    <View className="flex-row items-stretch rounded-card border-2 border-gold-light bg-gradient-glass px-1 py-2.5 shadow-glow-gold">
      {items.map((item, index) => (
        <View key={item.title} className="flex-1 flex-row">
          {index > 0 && <View className="w-px bg-gold-line" />}
          <View className="flex-1 items-center gap-0.5 px-1">
            <View className="h-7 items-center justify-center">{item.art}</View>
            <AppText variant="label" tone="heading" align="center" numberOfLines={1} adjustsFontSizeToFit>
              {item.title}
            </AppText>
            <AppText variant="micro" tone="soft" align="center" numberOfLines={2}>
              {item.caption}
            </AppText>
          </View>
        </View>
      ))}
    </View>
  );
}

/** "Team A ▾": the host taps it to move the player to the other team; others just see the team. */
export function TeamPill({ team, onPress, dim = false }: { team: Team; onPress?: () => void; dim?: boolean }) {
  const white = useThemeColor('--color-white');
  const face = dim
    ? 'border-gold-line bg-night-deep'
    : team === 0
      ? 'border-player-red-light bg-gradient-team-a'
      : 'border-player-green-light bg-gradient-team-b';
  const content = (
    <View className={cn('h-7 flex-row items-center gap-0.5 rounded-full border px-2.5', face)}>
      <AppText variant="label" tone={dim ? 'gold' : 'default'} numberOfLines={1}>
        {TEAM_NAMES[team]}
      </AppText>
      {onPress && <ChevronDown size={12} color={white} strokeWidth={3} />}
    </View>
  );
  if (!onPress) return content;
  return (
    <BouncyPressable
      onPress={onPress}
      scaleTo={pressScale.subtle}
      accessibilityRole="button"
      accessibilityLabel={`${TEAM_NAMES[team]}. Move to ${TEAM_NAMES[team === 0 ? 1 : 0]}`}>
      {content}
    </BouncyPressable>
  );
}

/** A seated player: profile picture (or initial) in a gold ring, name, Host and Away badges, and (Team Up) their team. */
export function RoomPlayerRow({ userId, name, isYou, isHost, away, trailing, inlineTags = false, goldHostTag = false }: {
  userId: string;
  name: string;
  isYou: boolean;
  isHost: boolean;
  away: boolean;
  trailing?: ReactNode;
  /** Put the Host / Away tags beside the name (Team Up) instead of under it. */
  inlineTags?: boolean;
  /** Classic rooms: a gold Host tag at the end of the row, with the crown on the avatar. */
  goldHostTag?: boolean;
}) {
  const gold = useThemeColor('--color-gold-light');
  const tags = (isHost || away) && (
    <View className="flex-row gap-1">
      {isHost &&
        (inlineTags && !goldHostTag ? (
          <View className="flex-row items-center gap-0.5 rounded-full border border-gold-line bg-night-deep px-1.5 py-0.5">
            <Crown size={11} color={gold} fill={gold} />
            <AppText variant="micro" tone="gold">
              Host
            </AppText>
          </View>
        ) : (
          <View className="rounded-full border border-gold-pale bg-gradient-gold px-2">
            <AppText variant="micro" tone="onGold">
              Host
            </AppText>
          </View>
        ))}
      {away && (
        <View className="rounded-full border border-text-muted bg-pillar px-2">
          <AppText variant="micro" tone="muted">
            Away
          </AppText>
        </View>
      )}
    </View>
  );
  return (
    <View className={cn('min-h-12 flex-row items-center gap-2 rounded-input border border-gold-line bg-gradient-glass px-2 py-1.5', away && 'opacity-60')}>
      <View className="h-9 w-9 rounded-full bg-gradient-gold-rim p-0.5">
        <View className="flex-1 items-center justify-center overflow-hidden rounded-full border border-gold-deep bg-navy">
          <AppText variant="title" tone="heading">
            {name.trim().charAt(0).toUpperCase() || '?'}
          </AppText>
          <AvatarPhoto userId={userId} />
        </View>
        {isHost && (!inlineTags || goldHostTag) && (
          <View className={goldHostTag ? 'absolute -top-2 -right-1.5 rotate-12' : 'absolute -top-2 self-center'}>
            <Crown size={14} color={gold} fill={gold} />
          </View>
        )}
      </View>
      {/* Name on top, small tags under it, so long names aren't cut off by the badges. */}
      <View className="min-w-0 flex-1 gap-0.5">
        <AppText variant="bodyStrong" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
          {name}
          {isYou ? ' (You)' : ''}
        </AppText>
        {!inlineTags && tags}
      </View>
      {inlineTags && tags}
      {trailing}
    </View>
  );
}

/** An empty seat, dashed, with the team it would join in Team Up. */
export function OpenSeatRow({ trailing, pawn = false }: { trailing?: ReactNode; pawn?: boolean }) {
  const muted = useThemeColor('--color-text-muted');
  return (
    <View className="min-h-12 flex-row items-center gap-2 rounded-input border border-dashed border-gold-faint px-2 py-1.5">
      <View className="h-9 w-9 items-center justify-center rounded-full border border-gold-faint bg-night-deep">
        {pawn ? <GreyPawn size={22} /> : <User size={18} color={muted} strokeWidth={2.2} />}
      </View>
      <AppText variant="caption" tone="muted" className="min-w-0 flex-1" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        Waiting for player…
      </AppText>
      {trailing}
    </View>
  );
}

/** Display order on the colour picker. */
export const PICKER_COLORS: readonly PlayerColor[] = ['red', 'blue', 'yellow', 'green'];

/**
 * Tapping a picked colour frees it; tapping a new one adds it, or swaps out the latest pick once `max`
 * are chosen, so the player never has to un-pick first.
 */
export function togglePick(picked: readonly PlayerColor[], color: PlayerColor, max: number): PlayerColor[] {
  if (picked.includes(color)) return picked.filter((other) => other !== color);
  return picked.length < max ? [...picked, color] : [...picked.slice(0, max - 1), color];
}

/** A thin gold rule that fades out towards `fade`. */
function GoldRule({ fade }: { fade: 'left' | 'right' }) {
  const [gold, pale] = useThemeColors(['--color-gold', '--color-gold-pale']);
  const id = `rule-${fade}`;
  return (
    <Svg height={2} style={{ flex: 1 }}>
      <Defs>
        <LinearGradient id={id} x1={fade === 'left' ? '0' : '1'} y1="0" x2={fade === 'left' ? '1' : '0'} y2="0">
          <Stop offset="0" stopColor={gold} stopOpacity={0} />
          <Stop offset="1" stopColor={pale} stopOpacity={0.9} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height={2} fill={`url(#${id})`} />
    </Svg>
  );
}

/**
 * "Choose your token colors": a framed title, four tiles with a gold tick on the picked ones, and an
 * "n of N selected" count between gold rules. `max` is how many colours must be picked.
 */
export function ColorPicker({ selected, onToggle, max, title, hint }: {
  selected: readonly PlayerColor[];
  onToggle: (color: PlayerColor) => void;
  max: number;
  title: string;
  hint: string;
}) {
  const diamond = 'absolute h-2.5 w-2.5 rotate-45 border border-gold-pale bg-gold';
  return (
    <View className="gap-3">
      <View className="items-center justify-center rounded-input border border-gold-light bg-night-deep px-6 py-2">
        <View className={cn(diamond, '-left-1.5')} />
        <View className={cn(diamond, '-right-1.5')} />
        <AppText variant="bodyLarge" tone="heading" align="center" raised>
          {title}
        </AppText>
        <AppText variant="micro" tone="soft" align="center">
          {hint}
        </AppText>
      </View>

      <ColorTiles selected={selected} onToggle={onToggle} max={max} />

      <View className="flex-row items-center gap-3" accessibilityLiveRegion="polite">
        <GoldRule fade="left" />
        <View className="rounded-full border border-gold-light bg-night-deep px-4 py-1">
          <AppText variant="bodyStrong" tone="default">
            <AppText variant="bodyStrong" tone="gold">
              {selected.length} of {max}
            </AppText>{' '}
            selected
          </AppText>
        </View>
        <GoldRule fade="right" />
      </View>
    </View>
  );
}


/** The four colour tiles; picked ones get a gold frame and a tick. `compact` is the shorter tile for a full screen. */
export function ColorTiles({ selected, onToggle, max, compact = false, className }: {
  selected: readonly PlayerColor[];
  onToggle: (color: PlayerColor) => void;
  max: number;
  compact?: boolean;
  className?: string;
}) {
  const ink = useThemeColor('--color-text-on-gold');
  return (
    <View accessibilityRole={max === 1 ? 'radiogroup' : undefined} className={cn('flex-row gap-2 pt-1.5', className)}>
      {PICKER_COLORS.map((color) => {
        const picked = selected.includes(color);
        const name = color.charAt(0).toUpperCase() + color.slice(1);
        return (
          <BouncyPressable
            key={color}
            onPress={() => onToggle(color)}
            scaleTo={pressScale.subtle}
            accessibilityRole={max === 1 ? 'radio' : 'checkbox'}
            accessibilityLabel={name}
            accessibilityState={max === 1 ? { selected: picked } : { checked: picked }}
            className="flex-1">
            <View
              className={cn(
                compact ? 'h-20 items-center justify-center gap-1 overflow-hidden rounded-input bg-night-deep' : 'h-28 items-center justify-center gap-1.5 overflow-hidden rounded-input bg-gradient-glass',
                picked ? 'border-2 border-gold-light shadow-glow-gold' : 'border border-gold-faint',
              )}>
              <View pointerEvents="none" className="absolute inset-x-0 top-0 h-2/5 bg-gradient-gloss opacity-10" />
              <GlossyPawn color={color} size={compact ? 38 : 46} />
              <AppText variant="bodyStrong" tone={picked ? 'default' : 'soft'}>
                {name}
              </AppText>
            </View>
            {picked && (
              <View className="absolute -top-2 -right-2 h-6 w-6 items-center justify-center rounded-full border border-gold-pale bg-gradient-gold shadow-glow-gold">
                <Check size={14} color={ink} strokeWidth={3.5} />
              </View>
            )}
          </BouncyPressable>
        );
      })}
    </View>
  );
}

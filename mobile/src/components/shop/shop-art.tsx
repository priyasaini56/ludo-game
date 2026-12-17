import { memo, useId, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Image as SvgImage, Line, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useThemeColors, type ColorToken } from '@/hooks/use-theme-color';
import { getCachedUser } from '@/services/auth-service';
import { useAvatarUrl } from '@/services/avatar-service';
import { BoardArt } from '@/components/shop/shop-board-art';
import { isStarter, type AvatarItem, type PawnStyle, type ShopItem, type ThemeItem } from '@/services/shop-service';
import { PLAYER_COLORS, type PlayerColor } from '@/types/game';

/** SVG gradient ids must be unique on the page, and useId's colons aren't safe inside url(#...). */
function useSvgId(prefix: string): string {
  return `${prefix}-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
}

const PLAYER_TOKENS: Record<PlayerColor, readonly [light: ColorToken, base: ColorToken, dark: ColorToken]> = {
  red: ['--color-player-red-light', '--color-player-red', '--color-player-red-dark'],
  green: ['--color-player-green-light', '--color-player-green', '--color-player-green-dark'],
  yellow: ['--color-player-yellow-light', '--color-player-yellow', '--color-player-yellow-dark'],
  blue: ['--color-player-blue-light', '--color-player-blue', '--color-player-blue-dark'],
};

function usePlayerShades(): Record<PlayerColor, readonly [string, string, string]> {
  const flat = useThemeColors(PLAYER_COLORS.flatMap((color) => PLAYER_TOKENS[color]));
  return {
    red: [flat[0], flat[1], flat[2]],
    green: [flat[3], flat[4], flat[5]],
    yellow: [flat[6], flat[7], flat[8]],
    blue: [flat[9], flat[10], flat[11]],
  };
}

const GOLD_TOKENS: readonly ColorToken[] = ['--color-gold-pale', '--color-gold-light', '--color-gold', '--color-gold-dark', '--color-gold-deep'];

/** A vertical polished-gold gradient; `id` must be unique. */
function GoldGradient({ id, colors }: { id: string; colors: string[] }) {
  const [pale, light, gold, dark] = colors;
  return (
    <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <Stop offset="0" stopColor={pale} />
      <Stop offset="0.35" stopColor={light} />
      <Stop offset="0.7" stopColor={gold} />
      <Stop offset="1" stopColor={dark} />
    </LinearGradient>
  );
}

function starPoints(cx: number, cy: number, outer: number, inner: number, points: number): string {
  return Array.from({ length: points * 2 }, (_, i) => {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = (Math.PI * i) / points - Math.PI / 2;
    return `${cx + Math.cos(angle) * radius},${cy + Math.sin(angle) * radius}`;
  }).join(' ');
}

// Trimmed to the pawn's own width so a set fills its card.
const PAWN_VIEW = { x: 4, y: -7, width: 32, height: 64 } as const;
export const PAWN_ASPECT = PAWN_VIEW.height / PAWN_VIEW.width;

const PAWN_BASE = 'M6.5 49 Q6.5 43.5 20 43.5 Q33.5 43.5 33.5 49 Q33.5 54 20 54 Q6.5 54 6.5 49 Z';
const PAWN_BODY = 'M11.5 46 C12.5 36 15.5 30 16.8 25 L23.2 25 C24.5 30 27.5 36 28.5 46 Z';

/** One glossy pawn in a player colour, dressed in the set's style. */
/** The Profile Pawns medallion's picture window, in pawn units. */
const PORTRAIT = { cx: 20, cy: 14.5, r: 8.2 } as const;

/** `photo`: a profile picture URL for the Profile Pawns medallion; the drawn portrait shows without one. */
export function PawnArt({ color, style, width, photo, bot = false }: { color: PlayerColor; style: PawnStyle; width: number; photo?: string | null; bot?: boolean }) {
  const id = useSvgId('pawn');
  const [light, base, dark] = usePlayerShades()[color];
  const gold = useThemeColors(GOLD_TOKENS);
  const [white, night, shadow, skin, skinShade] = useThemeColors(['--color-white', '--color-night-deep', '--color-shadow', '--color-bronze-light', '--color-bronze']);
  const [goldPale, , goldMid, goldDark, goldDeep] = gold;
  const fill = `url(#${id}-body)`;
  const head = `url(#${id}-head)`;
  const goldFill = `url(#${id}-gold)`;
  const neon = style === 'neon';
  const outline = neon ? { stroke: light, strokeWidth: 1.4 } : { stroke: dark, strokeWidth: 0.6 };
  const bodyFill = neon ? dark : fill;

  let figure: ReactNode;
  if (style === 'crystal') {
    figure = (
      <G>
        <Circle cx={20} cy={26} r={17} fill={light} opacity={0.22} />
        <Ellipse cx={20} cy={50} rx={15} ry={4.2} fill={base} opacity={0.45} />
        <Ellipse cx={20} cy={49.5} rx={13} ry={3.4} fill="none" stroke={light} strokeWidth={1.6} />
        <Ellipse cx={20} cy={49.5} rx={9} ry={2.2} fill={white} opacity={0.55} />
        <Polygon points="20,-1 31,14 27,46 13,46 9,14" fill={fill} stroke={light} strokeWidth={0.8} />
        <Polygon points="20,-1 9,14 20,18" fill={white} opacity={0.55} />
        <Polygon points="20,-1 31,14 20,18" fill={light} opacity={0.7} />
        <Polygon points="9,14 20,18 13,46" fill={light} opacity={0.4} />
        <Polygon points="31,14 20,18 27,46" fill={dark} opacity={0.5} />
        <Polygon points="20,18 13,46 27,46" fill={base} opacity={0.45} />
        <Line x1={20} y1={18} x2={20} y2={46} stroke={white} strokeWidth={0.4} opacity={0.5} />
        <Polygon points={starPoints(14, 8, 3, 0.8, 4)} fill={white} />
        <Polygon points={starPoints(26.5, 30, 1.9, 0.5, 4)} fill={white} opacity={0.85} />
      </G>
    );
  } else {
    figure = (
      <G>
        {neon && (
          <G opacity={0.4}>
            <Path d={PAWN_BODY} fill="none" stroke={light} strokeWidth={4} />
            <Circle cx={20} cy={15} r={9.5} fill="none" stroke={light} strokeWidth={4} />
          </G>
        )}
        {style === 'figurine' && <Path d="M8 31 C7 11 12.5 3 20 3 C27.5 3 33 11 32 31 Z" fill={dark} stroke={goldMid} strokeWidth={0.9} />}
        <Path d={PAWN_BASE} fill={neon ? night : bodyFill} {...outline} />
        {!neon && <Ellipse cx={20} cy={46.4} rx={12.6} ry={2.7} fill="none" stroke={goldFill} strokeWidth={1.4} />}
        <Path d={PAWN_BODY} fill={bodyFill} {...outline} />
        <Ellipse cx={20} cy={25.5} rx={8} ry={2.8} fill={neon ? bodyFill : goldFill} stroke={neon ? light : goldDark} strokeWidth={0.6} />
        {style === 'figurine' ? (
          <G>
            <Circle cx={20} cy={16} r={6.8} fill={skin} stroke={goldDark} strokeWidth={0.5} />
            <Path d="M13.6 14 C14.5 9 25.5 9 26.4 14 C24 12.4 16 12.4 13.6 14 Z" fill={night} />
            <Circle cx={17.6} cy={16.6} r={0.8} fill={night} />
            <Circle cx={22.4} cy={16.6} r={0.8} fill={night} />
            <Path d="M17.4 19.6 Q20 21 22.6 19.6" stroke={skinShade} strokeWidth={0.8} fill="none" />
          </G>
        ) : style === 'profile' ? (
          <G>
            <Circle cx={20} cy={14.5} r={10} fill={goldFill} />
            <Circle cx={20} cy={14.5} r={9} fill={white} stroke={base} strokeWidth={1.8} />
            <Circle cx={20} cy={14.5} r={7.4} fill={light} opacity={0.35} />
            <Path d="M13.8 21.2 Q20 16.6 26.2 21.2 Q20 23.6 13.8 21.2 Z" fill={dark} />
            <Circle cx={20} cy={13.2} r={3.6} fill={skin} />
            <Path d="M16.3 12.6 C16.3 8.4 23.7 8.4 23.7 12.6 C22.4 11 17.6 11 16.3 12.6 Z" fill={night} />
            <Circle cx={18.7} cy={13.6} r={0.45} fill={night} />
            <Circle cx={21.3} cy={13.6} r={0.45} fill={night} />
            {bot && (
              <G>
                <Circle cx={PORTRAIT.cx} cy={PORTRAIT.cy} r={PORTRAIT.r} fill={night} />
                <Path d="M20 9.6 V7.4" stroke={goldMid} strokeWidth={0.8} strokeLinecap="round" />
                <Circle cx={20} cy={6.9} r={1} fill={light} stroke={goldMid} strokeWidth={0.4} />
                <Rect x={14.4} y={9.6} width={11.2} height={8.6} rx={2.4} fill={base} stroke={light} strokeWidth={0.7} />
                <Rect x={13.3} y={12.4} width={1.3} height={3} rx={0.6} fill={goldMid} />
                <Rect x={25.4} y={12.4} width={1.3} height={3} rx={0.6} fill={goldMid} />
                <Circle cx={17.9} cy={13.4} r={1.35} fill={white} />
                <Circle cx={22.1} cy={13.4} r={1.35} fill={white} />
                <Circle cx={18.1} cy={13.5} r={0.6} fill={night} />
                <Circle cx={22.3} cy={13.5} r={0.6} fill={night} />
                <Rect x={17.4} y={15.9} width={5.2} height={1.1} rx={0.55} fill={white} opacity={0.9} />
                <Circle cx={PORTRAIT.cx} cy={PORTRAIT.cy} r={9} fill="none" stroke={base} strokeWidth={1.8} />
              </G>
            )}
            {!bot && photo && (
              <G>
                <SvgImage
                  href={{ uri: photo }}
                  x={PORTRAIT.cx - PORTRAIT.r}
                  y={PORTRAIT.cy - PORTRAIT.r}
                  width={PORTRAIT.r * 2}
                  height={PORTRAIT.r * 2}
                  preserveAspectRatio="xMidYMid slice"
                  clipPath={`url(#${id}-portrait)`}
                />
                <Circle cx={PORTRAIT.cx} cy={PORTRAIT.cy} r={9} fill="none" stroke={base} strokeWidth={1.8} />
              </G>
            )}
          </G>
        ) : (
          <Circle cx={20} cy={15} r={9.5} fill={neon ? bodyFill : head} {...outline} />
        )}
        {!neon && style !== 'profile' && style !== 'figurine' && <Ellipse cx={16.4} cy={10.8} rx={3.4} ry={2.2} fill={white} opacity={0.75} />}
        {!neon && <Path d="M14.6 44 C15.2 36 16.6 31 17.8 27" fill="none" stroke={white} strokeWidth={1.3} strokeLinecap="round" opacity={0.4} />}
        {style === 'emblem' && (
          <G>
            <Path d="M15.4 31.5 H24.6 V37 C24.6 40.6 22.4 42.4 20 43.4 C17.6 42.4 15.4 40.6 15.4 37 Z" fill={goldFill} stroke={goldDeep} strokeWidth={0.6} />
            <Polygon points={starPoints(20, 36.6, 3.2, 1.4, 5)} fill={base} stroke={dark} strokeWidth={0.4} />
          </G>
        )}
        {style === 'figurine' && <Path d="M15 32 L20 44 L25 32" fill="none" stroke={goldMid} strokeWidth={1} />}
        {style === 'genz' && (
          <G>
            <Path d="M10 15 C10 3.5 30 3.5 30 15" stroke={night} strokeWidth={2.4} fill="none" />
            <Rect x={7.4} y={12} width={5} height={8} rx={2.2} fill={night} />
            <Rect x={27.6} y={12} width={5} height={8} rx={2.2} fill={night} />
            <Rect x={8.4} y={13.4} width={2.2} height={5.2} rx={1} fill={light} />
            <Rect x={29.4} y={13.4} width={2.2} height={5.2} rx={1} fill={light} />
            <Rect x={12.4} y={11.6} width={7} height={4.4} rx={2} fill={night} />
            <Rect x={20.6} y={11.6} width={7} height={4.4} rx={2} fill={night} />
            <Rect x={13.4} y={12.3} width={2.4} height={1} rx={0.5} fill={white} opacity={0.65} />
            <Rect x={21.6} y={12.3} width={2.4} height={1} rx={0.5} fill={white} opacity={0.65} />
            <Path d="M16.4 19 Q20 22.4 23.6 19" fill={white} stroke={dark} strokeWidth={0.8} strokeLinecap="round" />
          </G>
        )}
        {style === 'crown' && (
          <G>
            <Path d="M11.6 7.8 L10.6 -1.2 L15.4 2.6 L20 -5.2 L24.6 2.6 L29.4 -1.2 L28.4 7.8 Z" fill={goldFill} stroke={goldDeep} strokeWidth={0.6} strokeLinejoin="round" />
            <Rect x={11.6} y={5.6} width={16.8} height={2.4} fill={goldDark} />
            <Circle cx={20} cy={3.4} r={1.4} fill={base} stroke={goldPale} strokeWidth={0.4} />
            {[10.6, 20, 29.4].map((x, i) => (
              <Circle key={x} cx={x} cy={i === 1 ? -5.2 : -1.2} r={1} fill={goldPale} />
            ))}
          </G>
        )}
      </G>
    );
  }

  return (
    <Svg width={width} height={width * PAWN_ASPECT} viewBox={`${PAWN_VIEW.x} ${PAWN_VIEW.y} ${PAWN_VIEW.width} ${PAWN_VIEW.height}`}>
      <Defs>
        <LinearGradient id={`${id}-body`} x1="0" y1="0" x2="1" y2="0.3">
          <Stop offset="0" stopColor={light} />
          <Stop offset="0.4" stopColor={base} />
          <Stop offset="1" stopColor={dark} />
        </LinearGradient>
        <RadialGradient id={`${id}-head`} cx="36%" cy="30%" r="72%">
          <Stop offset="0" stopColor={light} />
          <Stop offset="0.45" stopColor={base} />
          <Stop offset="1" stopColor={dark} />
        </RadialGradient>
        <GoldGradient id={`${id}-gold`} colors={gold} />
        <ClipPath id={`${id}-portrait`}>
          <Circle cx={PORTRAIT.cx} cy={PORTRAIT.cy} r={PORTRAIT.r} />
        </ClipPath>
      </Defs>
      <Ellipse cx={20} cy={55} rx={15} ry={2.4} fill={shadow} />
      {figure}
    </Svg>
  );
}

/** Red, blue, yellow and green: the order the set is shown in. */
const SET_ORDER: readonly PlayerColor[] = ['red', 'blue', 'yellow', 'green'];

/** Four pawns side by side, one per player colour. */
export function PawnSetArt({ style, width, photo }: { style: PawnStyle; width: number; photo?: string | null }) {
  const pawnWidth = width / 3.7;
  return (
    <View className="flex-row justify-center" style={{ width }}>
      {SET_ORDER.map((color, i) => (
        <View key={color} style={{ marginLeft: i === 0 ? 0 : -pawnWidth * 0.1 }}>
          <PawnArt color={color} style={style} width={pawnWidth} photo={photo} />
        </View>
      ))}
    </View>
  );
}

const THEME_STARS: readonly [x: number, y: number, r: number][] = [
  [0.14, 0.18, 1.2],
  [0.32, 0.1, 0.8],
  [0.55, 0.2, 1],
  [0.78, 0.12, 1.3],
  [0.9, 0.3, 0.8],
  [0.22, 0.38, 0.7],
  [0.68, 0.36, 0.7],
];

/** A window onto the background: its sky, glow and stars behind the palace arch. */
export function ThemeArt({ item, width, height }: { item: ThemeItem; width: number; height: number }) {
  const id = useSvgId('theme');
  const gold = useThemeColors(GOLD_TOKENS);
  const [top, bottom, glow, white, shadow] = useThemeColors([...item.sky, item.glow, '--color-white', '--color-shadow']);
  const archLeft = width * 0.24;
  const archRight = width * 0.76;
  const archTop = height * 0.34;
  const ground = height * 0.86;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={top} />
          <Stop offset="1" stopColor={bottom} />
        </LinearGradient>
        <RadialGradient id={`${id}-glow`} cx={width / 2} cy={height * 0.7} r={width * 0.5} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={glow} stopOpacity={0.8} />
          <Stop offset="1" stopColor={glow} stopOpacity={0} />
        </RadialGradient>
        <GoldGradient id={`${id}-gold`} colors={gold} />
      </Defs>
      <Rect x={1} y={1} width={width - 2} height={height - 2} rx={10} fill={`url(#${id}-sky)`} />
      <Rect x={1} y={1} width={width - 2} height={height - 2} rx={10} fill={`url(#${id}-glow)`} />
      {THEME_STARS.map(([x, y, r], i) => (
        <Circle key={i} cx={x * width} cy={y * height} r={r * (width / 90)} fill={white} opacity={0.85} />
      ))}
      <Path
        d={`M${width * 0.08} ${ground} V${archTop + height * 0.1} H${archLeft} V${ground} Z M${archRight} ${ground} V${archTop + height * 0.1} H${width * 0.92} V${ground} Z M${archLeft} ${archTop + height * 0.14} Q${width / 2} ${archTop - height * 0.16} ${archRight} ${archTop + height * 0.14} L${archRight} ${archTop + height * 0.06} Q${width / 2} ${archTop - height * 0.26} ${archLeft} ${archTop + height * 0.06} Z`}
        fill={shadow}
        opacity={0.75}
      />
      <Rect x={width * 0.04} y={ground} width={width * 0.92} height={height * 0.06} rx={2} fill={shadow} opacity={0.75} />
      <Rect x={1} y={1} width={width - 2} height={height - 2} rx={10} fill="none" stroke={`url(#${id}-gold)`} strokeWidth={2} />
    </Svg>
  );
}

/** An avatar frame: a jewelled ring around a player silhouette, with a crown on the grandest. */
export function AvatarFrameArt({ item, size }: { item: AvatarItem; size: number }) {
  const id = useSvgId('avatar');
  const gold = useThemeColors(GOLD_TOKENS);
  const [rimLight, rimDark, gem, face, silhouette, white] = useThemeColors([
    ...item.rim,
    item.gem,
    '--color-night-mid',
    '--color-text-muted',
    '--color-white',
  ]);
  return (
    <Svg width={size} height={size * (68 / 60)} viewBox="0 -8 60 68">
      <Defs>
        <LinearGradient id={`${id}-rim`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={rimLight} />
          <Stop offset="0.5" stopColor={rimDark} />
          <Stop offset="1" stopColor={rimLight} />
        </LinearGradient>
        <GoldGradient id={`${id}-gold`} colors={gold} />
      </Defs>
      <Circle cx={30} cy={30} r={27} fill={`url(#${id}-rim)`} />
      <Circle cx={30} cy={30} r={23.2} fill="none" stroke={`url(#${id}-gold)`} strokeWidth={1.2} />
      <Circle cx={30} cy={30} r={21.5} fill={face} stroke={rimDark} strokeWidth={1} />
      <Circle cx={30} cy={25} r={7} fill={silhouette} />
      <Path d="M17 45 Q30 29 43 45 Q30 52 17 45 Z" fill={silhouette} />
      <Path d="M10 18 A22 22 0 0 1 30 6" fill="none" stroke={white} strokeWidth={1.4} strokeLinecap="round" opacity={0.45} />
      {[
        [30, 3],
        [57, 30],
        [30, 57],
        [3, 30],
      ].map(([x, y]) => (
        <Polygon key={`${x}-${y}`} points={`${x},${y - 3.8} ${x + 3.2},${y} ${x},${y + 3.8} ${x - 3.2},${y}`} fill={gem} stroke={`url(#${id}-gold)`} strokeWidth={0.9} />
      ))}
      {item.crowned && (
        <Path d="M17 4 L15.5 -7 L22.5 -1.5 L30 -9 L37.5 -1.5 L44.5 -7 L43 4 Z" fill={`url(#${id}-gold)`} stroke={gold[4]} strokeWidth={0.8} strokeLinejoin="round" />
      )}
    </Svg>
  );
}

/** The Profile Pawns set wearing this player's own picture, so the shop shows what they'll get. */
function ProfilePawnSet({ width }: { width: number }) {
  const photo = useAvatarUrl(getCachedUser()?.id);
  return <PawnSetArt style="profile" width={width} photo={photo} />;
}

/** Any shop item's artwork, fitted to a box `size` wide. Memoised: the SVGs are heavy and only change with the item. */
export const ShopItemArt = memo(function ShopItemArt({ item, size }: { item: ShopItem; size: number }) {
  switch (item.category) {
    case 'board':
      return <BoardArt item={item} width={size * 1.2} />;
    case 'pawn':
      return item.style === 'profile' ? <ProfilePawnSet width={size * 1.3} /> : <PawnSetArt style={item.style} width={size * 1.3} />;
    case 'theme':
      return <ThemeArt item={item} width={size * 1.05} height={size * 0.8} />;
    case 'avatar':
      return <AvatarFrameArt item={item} size={size * 0.82} />;
  }
});

/** The notched plaque behind the page title, with a double gold edge and flourishes out to the sides. */
export function TitlePlaque({ width, height }: { width: number; height: number }) {
  const id = useSvgId('plaque');
  const gold = useThemeColors(GOLD_TOKENS);
  const [top, bottom] = useThemeColors(['--color-navy-light', '--color-night-deep']);
  const plaqueLeft = width * 0.17;
  const plaqueRight = width * 0.83;
  const notch = height * 0.32;
  const mid = height / 2;
  const plaque = (pad: number) =>
    `M${plaqueLeft + notch + pad} ${pad} H${plaqueRight - notch - pad} L${plaqueRight - pad} ${mid} L${plaqueRight - notch - pad} ${height - pad} H${plaqueLeft + notch + pad} L${plaqueLeft + pad} ${mid} Z`;
  return (
    <Svg width={width} height={height} pointerEvents="none">
      <Defs>
        <LinearGradient id={`${id}-face`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={top} />
          <Stop offset="1" stopColor={bottom} />
        </LinearGradient>
        <GoldGradient id={`${id}-gold`} colors={gold} />
      </Defs>
      {[1, -1].map((side) => {
        const from = side === 1 ? plaqueLeft : plaqueRight;
        const to = side === 1 ? 6 : width - 6;
        return (
          <G key={side}>
            <Line x1={from} y1={mid} x2={to} y2={mid} stroke={`url(#${id}-gold)`} strokeWidth={1.4} />
            <Line x1={from - side * 6} y1={mid - 4} x2={to + side * 30} y2={mid - 4} stroke={gold[2]} strokeWidth={0.6} opacity={0.6} />
            <Line x1={from - side * 6} y1={mid + 4} x2={to + side * 30} y2={mid + 4} stroke={gold[2]} strokeWidth={0.6} opacity={0.6} />
            <Polygon points={`${to},${mid - 4} ${to + side * 5},${mid} ${to},${mid + 4} ${to - side * 5},${mid}`} fill={`url(#${id}-gold)`} />
          </G>
        );
      })}
      <Path d={plaque(0)} fill={`url(#${id}-gold)`} />
      <Path d={plaque(2.2)} fill={`url(#${id}-face)`} />
      <Path d={plaque(5)} fill="none" stroke={gold[2]} strokeWidth={0.8} opacity={0.7} />
    </Svg>
  );
}

/** A sunset sky over a castle skyline, darkened on the left so the banner's text stays readable. */
export function BannerScene({ width, height }: { width: number; height: number }) {
  const id = useSvgId('scene');
  const [skyTop, skyMid, horizon, sun, silhouette, window, white, shade] = useThemeColors([
    '--color-night-mid',
    '--color-burgundy',
    '--color-gold-dark',
    '--color-gold-light',
    '--color-night-deep',
    '--color-gold-light',
    '--color-white',
    '--color-night-deep',
  ]);
  const ground = height * 0.86;
  // Towers as [left, width, top] fractions; each gets a pointed roof.
  const towers: readonly [number, number, number][] = [
    [0.05, 0.06, 0.5],
    [0.13, 0.08, 0.36],
    [0.23, 0.05, 0.56],
    [0.3, 0.07, 0.42],
    [0.4, 0.05, 0.6],
    [0.82, 0.06, 0.52],
    [0.9, 0.07, 0.44],
  ];
  return (
    <Svg width={width} height={height} style={{ position: 'absolute' }}>
      <Defs>
        <LinearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={skyTop} />
          <Stop offset="0.55" stopColor={skyMid} />
          <Stop offset="1" stopColor={horizon} />
        </LinearGradient>
        <RadialGradient id={`${id}-sun`} cx={width * 0.68} cy={ground} r={width * 0.42} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={sun} stopOpacity={0.85} />
          <Stop offset="1" stopColor={sun} stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id={`${id}-shade`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={shade} stopOpacity={0.85} />
          <Stop offset="0.55" stopColor={shade} stopOpacity={0.25} />
          <Stop offset="1" stopColor={shade} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={height} fill={`url(#${id}-sky)`} />
      <Rect x={0} y={0} width={width} height={height} fill={`url(#${id}-sun)`} />
      {[0.08, 0.2, 0.36, 0.52, 0.74, 0.92].map((x, i) => (
        <Circle key={x} cx={x * width} cy={height * (0.1 + (i % 3) * 0.08)} r={i % 2 ? 0.8 : 1.2} fill={white} opacity={0.8} />
      ))}
      {towers.map(([left, w, top]) => {
        const x = left * width;
        const tw = w * width;
        const ty = top * height;
        return (
          <G key={left}>
            <Rect x={x} y={ty} width={tw} height={ground - ty} fill={silhouette} />
            <Polygon points={`${x - 2},${ty} ${x + tw / 2},${ty - tw * 1.1} ${x + tw + 2},${ty}`} fill={silhouette} />
            <Rect x={x + tw * 0.38} y={ty + (ground - ty) * 0.3} width={tw * 0.24} height={tw * 0.34} rx={1} fill={window} opacity={0.85} />
          </G>
        );
      })}
      <Rect x={width * 0.05} y={height * 0.68} width={width * 0.42} height={ground - height * 0.68} fill={silhouette} />
      <Rect x={0} y={ground} width={width} height={height - ground} fill={silhouette} />
      <Rect x={0} y={0} width={width} height={height} fill={`url(#${id}-shade)`} />
    </Svg>
  );
}

/** A red velvet cushion with gold piping and tassels, for showing off the featured item. */
export function VelvetCushion({ width }: { width: number }) {
  const id = useSvgId('cushion');
  const gold = useThemeColors(GOLD_TOKENS);
  const [light, base, dark, shadow] = useThemeColors(['--color-burgundy-light', '--color-burgundy', '--color-burgundy-dark', '--color-shadow']);
  const height = width * 0.3;
  const w = width;
  const h = height;
  const pillow = `M${w * 0.06} ${h * 0.42} Q${w * 0.5} ${h * 0.05} ${w * 0.94} ${h * 0.42} Q${w * 0.98} ${h * 0.7} ${w * 0.9} ${h * 0.82} Q${w * 0.5} ${h * 1.02} ${w * 0.1} ${h * 0.82} Q${w * 0.02} ${h * 0.7} ${w * 0.06} ${h * 0.42} Z`;
  return (
    <Svg width={w} height={h}>
      <Defs>
        <RadialGradient id={`${id}-velvet`} cx="50%" cy="35%" r="70%">
          <Stop offset="0" stopColor={light} />
          <Stop offset="0.5" stopColor={base} />
          <Stop offset="1" stopColor={dark} />
        </RadialGradient>
        <GoldGradient id={`${id}-gold`} colors={gold} />
      </Defs>
      <Ellipse cx={w / 2} cy={h * 0.9} rx={w * 0.46} ry={h * 0.1} fill={shadow} />
      <Path d={pillow} fill={`url(#${id}-velvet)`} stroke={`url(#${id}-gold)`} strokeWidth={1.6} />
      {[0.08, 0.92].map((x) => (
        <G key={x}>
          <Line x1={x * w} y1={h * 0.62} x2={x * w} y2={h * 0.92} stroke={gold[2]} strokeWidth={1.2} />
          <Circle cx={x * w} cy={h * 0.62} r={2.6} fill={`url(#${id}-gold)`} />
          <Path d={`M${x * w - 2.4} ${h * 0.92} L${x * w} ${h * 0.82} L${x * w + 2.4} ${h * 0.92} Z`} fill={gold[2]} />
        </G>
      ))}
    </Svg>
  );
}

/** Washes the screen's backdrop in an equipped background theme; the free starter leaves it untouched. */
export function ThemeTint({ item }: { item: ThemeItem }) {
  const id = useSvgId('tint');
  const [top, bottom, glow] = useThemeColors([...item.sky, item.glow]);
  if (isStarter(item)) return null;
  return (
    <View pointerEvents="none" className="absolute inset-0">
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={top} stopOpacity={0.75} />
            <Stop offset="0.6" stopColor={top} stopOpacity={0.45} />
            <Stop offset="1" stopColor={bottom} stopOpacity={0.7} />
          </LinearGradient>
          <RadialGradient id={`${id}-glow`} cx="50%" cy="55%" r="60%">
            <Stop offset="0" stopColor={glow} stopOpacity={0.35} />
            <Stop offset="1" stopColor={glow} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id}-sky)`} />
        <Rect width="100%" height="100%" fill={`url(#${id}-glow)`} />
      </Svg>
    </View>
  );
}

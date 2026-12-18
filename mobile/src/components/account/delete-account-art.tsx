// Illustrations for the Delete Account steps, drawn in the game's gold-and-jewel style (120×120 box).
import { View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';

import { Dice } from '@/components/game/dice';
import { PawnIcon, usePlayerShades } from '@/components/game/ludo-board';
import { useThemeColors } from '@/hooks/use-theme-color';

function useArtColors() {
  const [pale, light, gold, dark, deep, red, redLight, redDark, wine, cream] = useThemeColors([
    '--color-gold-pale',
    '--color-gold-light',
    '--color-gold',
    '--color-gold-dark',
    '--color-gold-deep',
    '--color-player-red',
    '--color-player-red-light',
    '--color-player-red-dark',
    '--color-burgundy-dark',
    '--color-text-heading',
  ]);
  return { pale, light, gold, dark, deep, red, redLight, redDark, wine, cream };
}

type Colors = ReturnType<typeof useArtColors>;

/** Shared gradients: gold metal, a soft glow behind the art, and a red glow for the danger steps. */
function ArtDefs({ id, c }: { id: string; c: Colors }) {
  return (
    <Defs>
      <LinearGradient id={`${id}-gold`} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={c.pale} />
        <Stop offset="0.5" stopColor={c.light} />
        <Stop offset="1" stopColor={c.dark} />
      </LinearGradient>
      <RadialGradient id={`${id}-glow`} cx="0.5" cy="0.55" r="0.5">
        <Stop offset="0" stopColor={c.light} stopOpacity={0.45} />
        <Stop offset="1" stopColor={c.light} stopOpacity={0} />
      </RadialGradient>
      <RadialGradient id={`${id}-red-glow`} cx="0.5" cy="0.55" r="0.5">
        <Stop offset="0" stopColor={c.red} stopOpacity={0.55} />
        <Stop offset="1" stopColor={c.red} stopOpacity={0} />
      </RadialGradient>
    </Defs>
  );
}

/** Step 1 and the final step: a gold-rimmed bin with a red warning shield. */
export function TrashArt({ size = 120 }: { size?: number }) {
  const c = useArtColors();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <ArtDefs id="trash" c={c} />
      <Circle cx={60} cy={64} r={56} fill="url(#trash-red-glow)" />
      <Ellipse cx={58} cy={106} rx={34} ry={5} fill="#000" opacity={0.35} />
      {/* Bin */}
      <Path d="M30 40 H86 L80 104 H36 Z" fill={c.wine} stroke="url(#trash-gold)" strokeWidth={3} strokeLinejoin="round" />
      <Path d="M44 50 L47 96 M58 50 V96 M72 50 L69 96" stroke={c.redDark} strokeWidth={5} strokeLinecap="round" />
      <Path d="M44 50 L47 96 M58 50 V96 M72 50 L69 96" stroke={c.red} strokeWidth={2} strokeLinecap="round" opacity={0.6} />
      {/* Lid */}
      <Rect x={24} y={30} width={68} height={10} rx={4} fill="url(#trash-gold)" stroke={c.deep} strokeWidth={1.2} />
      <Path d="M48 30 V24 Q48 21 51 21 H65 Q68 21 68 24 V30" fill="none" stroke="url(#trash-gold)" strokeWidth={4} />
      {/* Warning shield */}
      <Path d="M86 58 L104 64 V78 Q104 92 86 100 Q68 92 68 78 V64 Z" fill={c.red} stroke="url(#trash-gold)" strokeWidth={2.5} strokeLinejoin="round" />
      <Rect x={83.5} y={68} width={5} height={16} rx={2.5} fill={c.cream} />
      <Circle cx={86} cy={90} r={3} fill={c.cream} />
    </Svg>
  );
}

/** Step 3: an open treasure chest spilling coins, with a blue gem. */
export function ChestArt({ size = 120 }: { size?: number }) {
  const c = useArtColors();
  const [blue, blueLight, blueDark] = useThemeColors(['--color-mode-blue', '--color-player-blue-light', '--color-player-blue-dark']);
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <ArtDefs id="chest" c={c} />
      <Circle cx={60} cy={64} r={56} fill="url(#chest-glow)" />
      <Ellipse cx={58} cy={104} rx={44} ry={6} fill="#000" opacity={0.35} />
      {/* Open lid */}
      <Path d="M20 54 L28 24 Q30 18 38 18 H82 Q90 18 92 24 L100 54 Z" fill={c.wine} stroke="url(#chest-gold)" strokeWidth={2.5} strokeLinejoin="round" />
      <Path d="M44 18 L40 54 M76 18 L80 54" stroke="url(#chest-gold)" strokeWidth={5} />
      {/* Coins piled inside */}
      {[
        [36, 52],
        [50, 46],
        [64, 44],
        [78, 50],
        [44, 56],
        [60, 54],
        [74, 57],
      ].map(([x, y]) => (
        <Ellipse key={`${x}-${y}`} cx={x} cy={y} rx={9} ry={5} fill="url(#chest-gold)" stroke={c.deep} strokeWidth={0.9} />
      ))}
      {/* Body */}
      <Rect x={18} y={58} width={84} height={44} rx={4} fill={c.deep} stroke="url(#chest-gold)" strokeWidth={2.5} />
      <Rect x={18} y={58} width={84} height={8} fill="url(#chest-gold)" />
      <Rect x={38} y={58} width={6} height={44} fill="url(#chest-gold)" opacity={0.9} />
      <Rect x={76} y={58} width={6} height={44} fill="url(#chest-gold)" opacity={0.9} />
      <Rect x={52} y={64} width={16} height={18} rx={3} fill="url(#chest-gold)" stroke={c.deep} strokeWidth={1.2} />
      <Circle cx={60} cy={72} r={2.4} fill={c.deep} />
      {/* Gem and spilled coins */}
      <G transform="translate(92 62) rotate(-12)">
        <Rect x={-11} y={-11} width={22} height={22} rx={4} fill={blueDark} stroke={c.light} strokeWidth={1.5} />
        <Polygon points="0,-7 2.2,-2 7,-1.6 3.4,1.8 4.4,6.6 0,4 -4.4,6.6 -3.4,1.8 -7,-1.6 -2.2,-2" fill={blueLight} stroke={blue} strokeWidth={0.6} />
      </G>
      <Ellipse cx={14} cy={100} rx={8} ry={4.5} fill="url(#chest-gold)" stroke={c.deep} strokeWidth={0.9} />
      <Ellipse cx={104} cy={102} rx={8} ry={4.5} fill="url(#chest-gold)" stroke={c.deep} strokeWidth={0.9} />
    </Svg>
  );
}

/** Step 4: a gold signpost pointing two ways. */
export function SignpostArt({ size = 120 }: { size?: number }) {
  const c = useArtColors();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <ArtDefs id="sign" c={c} />
      <Circle cx={60} cy={60} r={56} fill="url(#sign-glow)" />
      <Ellipse cx={60} cy={106} rx={34} ry={6} fill={c.deep} opacity={0.9} />
      <Rect x={55} y={14} width={10} height={92} rx={3} fill="url(#sign-gold)" stroke={c.deep} strokeWidth={1.5} />
      <Circle cx={60} cy={13} r={5} fill="url(#sign-gold)" stroke={c.deep} strokeWidth={1.2} />
      {/* Board pointing right */}
      <Path d="M30 24 H92 L104 36 L92 48 H30 Z" fill="url(#sign-gold)" stroke={c.deep} strokeWidth={2} strokeLinejoin="round" />
      <Path d="M38 33 H86 M38 39 H78" stroke={c.dark} strokeWidth={2.4} strokeLinecap="round" opacity={0.7} />
      {/* Board pointing left */}
      <Path d="M90 56 H28 L16 68 L28 80 H90 Z" fill="url(#sign-gold)" stroke={c.deep} strokeWidth={2} strokeLinejoin="round" />
      <Path d="M34 65 H82 M42 71 H82" stroke={c.dark} strokeWidth={2.4} strokeLinecap="round" opacity={0.7} />
    </Svg>
  );
}

/** Step 5: a gold shield with a key, for verifying the player. */
export function ShieldKeyArt({ size = 120 }: { size?: number }) {
  const c = useArtColors();
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <ArtDefs id="shield" c={c} />
      <Circle cx={60} cy={60} r={56} fill="url(#shield-glow)" />
      <Path d="M60 10 L98 24 V54 Q98 88 60 108 Q22 88 22 54 V24 Z" fill="url(#shield-gold)" stroke={c.deep} strokeWidth={2} strokeLinejoin="round" />
      <Path d="M60 20 L89 31 V55 Q89 81 60 97 Q31 81 31 55 V31 Z" fill={c.deep} stroke={c.dark} strokeWidth={1.5} strokeLinejoin="round" />
      {/* Key */}
      <G transform="rotate(-40 60 58)">
        <Circle cx={60} cy={40} r={11} fill="none" stroke="url(#shield-gold)" strokeWidth={6} />
        <Rect x={57} y={50} width={6} height={32} rx={2} fill="url(#shield-gold)" />
        <Rect x={63} y={68} width={8} height={5} rx={1} fill="url(#shield-gold)" />
        <Rect x={63} y={76} width={6} height={5} rx={1} fill="url(#shield-gold)" />
      </G>
    </Svg>
  );
}

/** Scene units: the footer is drawn in a 260×124 box and scaled to its width. */
const SCENE_W = 260;
const SCENE_H = 124;
/** Where each piece stands (centre x, base y, width), back to front so nearer pieces overlap farther ones. */
const SCENE_PIECES = [
  { kind: 'pawn', color: 'green', x: 96, base: 86, w: 34 },
  { kind: 'pawn', color: 'yellow', x: 164, base: 86, w: 34 },
  { kind: 'pawn', color: 'blue', x: 62, base: 100, w: 44 },
  { kind: 'die', x: 130, base: 102, w: 46 },
  { kind: 'pawn', color: 'red', x: 198, base: 100, w: 44 },
] as const;

/** Step 1's footer: a round gold podium with a glow behind it, the die in the middle and a pawn of every colour. */
export function PawnsAndDice({ width = 260 }: { width?: number }) {
  const shades = usePlayerShades();
  const c = useArtColors();
  const [surface] = useThemeColors(['--color-navy-deep']);
  const scale = width / SCENE_W;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width, height: SCENE_H * scale }}>
      <Svg width={width} height={SCENE_H * scale} viewBox={`0 0 ${SCENE_W} ${SCENE_H}`} style={{ position: 'absolute' }}>
        <Defs>
          <RadialGradient id="podium-glow" cx="0.5" cy="0.6" r="0.5">
            <Stop offset="0" stopColor={c.light} stopOpacity={0.4} />
            <Stop offset="1" stopColor={c.light} stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id="podium-rim" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={c.deep} />
            <Stop offset="0.5" stopColor={c.pale} />
            <Stop offset="1" stopColor={c.deep} />
          </LinearGradient>
          <LinearGradient id="podium-side" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={c.deep} />
            <Stop offset="0.5" stopColor={c.dark} />
            <Stop offset="1" stopColor={c.deep} />
          </LinearGradient>
          <RadialGradient id="podium-top" cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor={c.dark} stopOpacity={0.55} />
            <Stop offset="1" stopColor={surface} stopOpacity={1} />
          </RadialGradient>
        </Defs>
        {/* Glow behind the pieces, and the podium's shadow on the ground. */}
        <Ellipse cx={130} cy={70} rx={130} ry={58} fill="url(#podium-glow)" />
        <Ellipse cx={130} cy={112} rx={124} ry={10} fill="#000" opacity={0.4} />
        {/* Podium: gold side band, then the dark top with a gold rim. */}
        <Path d="M18 92 V102 A112 16 0 0 0 242 102 V92 Z" fill="url(#podium-side)" />
        <Ellipse cx={130} cy={92} rx={112} ry={16} fill="url(#podium-top)" stroke="url(#podium-rim)" strokeWidth={2.5} />
        <Ellipse cx={130} cy={92} rx={96} ry={11} fill="none" stroke={c.gold} strokeWidth={0.8} opacity={0.5} />
      </Svg>
      {SCENE_PIECES.map((piece) => {
        const w = piece.w * scale;
        // A pawn's base sits near the bottom of its art (it draws its own shadow below); the die's base is its bottom edge.
        const height = piece.kind === 'die' ? w * 1.08 : w * 1.3 * 0.95;
        return (
          <View
            key={piece.kind === 'die' ? 'die' : piece.color}
            style={{
              position: 'absolute',
              left: piece.x * scale - w / 2,
              top: piece.base * scale - height,
              transform: piece.kind === 'die' ? [{ rotate: '-8deg' }] : undefined,
            }}>
            {piece.kind === 'die' ? <Dice value={5} size={w} /> : <PawnIcon color={piece.color} shades={shades} width={w} />}
          </View>
        );
      })}
    </View>
  );
}

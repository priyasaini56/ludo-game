import { router } from 'expo-router';
import { ArrowLeft, Check, ChevronRight, Star, Users, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { GlossyPawn, ROOM_TABLE_ASPECT, RoomTable } from '@/components/game/board-stage';
import { Dice } from '@/components/game/dice';
import { PawnIcon, usePlayerShades } from '@/components/game/ludo-board';
import { Ribbon } from '@/components/game/ludo-victory-screen';
import { CornerDrapes } from '@/components/scene/scene-background';
import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { Card } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { useThemeColor, useThemeColors } from '@/hooks/use-theme-color';
import { enter, pressScale } from '@/theme/motion';
import type { PlayerColor } from '@/types/game';
import { cn } from '@/utils/class-names';

export interface PlaySetupLayoutProps {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
  /** Defaults to going back a screen (or home when there's nothing to go back to). */
  onBack?: () => void;
}

export function PlaySetupLayout({ icon: Icon, title, subtitle, children, footer, onBack }: PlaySetupLayoutProps) {
  const gold = useThemeColor('--color-gold-light');
  const goBack = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/home')));

  return (
    <Screen bannerTop={0.08} scroll contentClassName="gap-4 px-5 pt-2 pb-6">
      <BouncyPressable
        onPress={goBack}
        accessibilityRole="button"
        accessibilityLabel="Go back"
        className="h-10 w-10 items-center justify-center rounded-full border border-gold-line bg-glass">
        <ArrowLeft size={20} color={gold} strokeWidth={2.5} />
      </BouncyPressable>

      <Animated.View entering={enter.fadeUp(0)} className="items-center gap-1 px-6">
        <Icon size={40} color={gold} strokeWidth={1.8} />
        <AppText variant="display" tone="heading" align="center" raised>
          {title}
        </AppText>
        <AppText variant="body" tone="soft" align="center">
          {subtitle}
        </AppText>
      </Animated.View>

      <Card entering={enter.fadeUp(1)} contentClassName="gap-5 p-4">
        {children}
      </Card>

      {footer && <Animated.View entering={enter.fadeUp(2)} className="gap-3">{footer}</Animated.View>}
    </Screen>
  );
}

export function SetupSection({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      <AppText variant="title" tone="heading">
        {label}
      </AppText>
      {children}
    </View>
  );
}
export function StageSetupLayout({ header, children, onBack, table = true, drapes = true }: {
  header: ReactNode;
  children: ReactNode;
  onBack?: () => void;
  /** The board with pawns and dice at the foot of the screen. */
  table?: boolean;
  /** The red curtains in the top corners. */
  drapes?: boolean;
}) {
  const { width } = useWindowDimensions();
  const gold = useThemeColor('--color-gold-light');
  const goBack = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/home')));
  const tableWidth = Math.min(width, 448);
  return (
    <Screen scroll plainBackdrop contentClassName="px-5 pt-1" decor={drapes ? <CornerDrapes /> : undefined}>
      {/* Above the table, so its gold frame tucks in behind the last panel. */}
      <View className="z-10 gap-3">
        {header}
        {children}
        {/* Floats in the corner beside the header art instead of pushing everything down. */}
        <BouncyPressable
          onPress={goBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          className="absolute top-0 left-0 h-10 w-10 items-center justify-center rounded-input border-2 border-gold-light bg-glass">
          <ArrowLeft size={20} color={gold} strokeWidth={2.75} />
        </BouncyPressable>
      </View>
      {/* The table sits in the flow at the very bottom, so the panels can never cover the pawns. */}
      <View className="flex-1" />
      {table ? (
        <View pointerEvents="none" className="-mx-5 items-center" style={{ marginTop: -tableWidth * ROOM_TABLE_ASPECT * 0.42 }}>
          <RoomTable width={tableWidth} />
        </View>
      ) : (
        <View className="h-6" />
      )}
    </Screen>
  );
}

/** Art above a red ribbon title, then any badges (`below`) and a one-line subtitle. */
export function StageHeader({ art, title, subtitle, below }: { art: ReactNode; title: string; subtitle?: string; below?: ReactNode }) {
  const { width } = useWindowDimensions();
  return (
    <Animated.View entering={enter.fade()} className="items-center">
      {art}
      {/* Pulled up so the ribbon overlaps the foot of the art, as if the pieces stand behind it. */}
      <View className="mt-4">
        {/* Non-breaking spaces: Android otherwise wraps a title like "Pass & Play" at the "&" and hides the rest. */}
        <Ribbon title={title.replace(/ /g, ' ')} width={Math.min(width - 24, 340)} variant="fancyTitle" delayMs={100} calm />
      </View>
      {below && <View className="-mt-1 items-center gap-1.5">{below}</View>}
      {subtitle && (
        <AppText variant="bodyStrong" tone="default" align="center" className="mt-1">
          {subtitle}
        </AppText>
      )}
    </Animated.View>
  );
}

/** A bright gold-framed panel on the stage screens. */
export function StagePanel({ children, index }: { children: ReactNode; index: number }) {
  return (
    <Card entering={enter.fadeUp(index)} className="border-2 border-gold-light shadow-glow-gold" contentClassName="gap-3 p-3.5">
      {children}
    </Card>
  );
}

export function FieldLabel({ icon: Icon, label, hint }: { icon: LucideIcon; label: string; hint?: string }) {
  const gold = useThemeColor('--color-gold-light');
  return (
    <View className="gap-0.5">
      <View className="flex-row items-center gap-2">
        <Icon size={18} color={gold} fill={gold} fillOpacity={0.3} strokeWidth={2.2} />
        <AppText variant="title" tone="heading">
          {label}
        </AppText>
      </View>
      {hint && (
        <AppText variant="caption" tone="default">
          {hint}
        </AppText>
      )}
    </View>
  );
}

/** One rounded track split into player counts; the chosen count lights up gold. */
export function PlayerCountChoice<T extends number>({ counts, value, onChange, icon: Icon = Users, unit = 'players' }: {
  counts: readonly T[];
  value: T;
  onChange: (value: T) => void;
  icon?: LucideIcon;
  /** Spoken after the number, e.g. "2 players". */
  unit?: string;
}) {
  const [ink, soft] = useThemeColors(['--color-text-on-gold', '--color-text-soft']);
  return (
    <View accessibilityRole="radiogroup" className="h-12 flex-row items-center rounded-full border border-gold-line bg-input p-0.5">
      {counts.map((count, index) => {
        const selected = count === value;
        const showDivider = index < counts.length - 1 && !selected && counts[index + 1] !== value;
        return (
          <View key={count} className="h-full flex-1 flex-row items-center">
            <BouncyPressable
              onPress={() => onChange(count)}
              scaleTo={pressScale.subtle}
              accessibilityRole="radio"
              accessibilityLabel={`${count} ${unit}`}
              accessibilityState={{ selected }}
              className={cn(
                'h-full flex-1 flex-row items-center justify-center gap-2 overflow-hidden rounded-full',
                selected && 'border border-gold-pale bg-gradient-gold shadow-glow-gold',
              )}>
              {selected && <View pointerEvents="none" className="absolute inset-x-3 top-0.5 h-2/5 rounded-full bg-gradient-gloss" />}
              <Icon size={18} color={selected ? ink : soft} fill={selected ? ink : soft} fillOpacity={Icon === Users ? 1 : 0.25} strokeWidth={2} />
              <AppText variant="h3" tone={selected ? 'onGold' : 'default'}>
                {count}
              </AppText>
            </BouncyPressable>
            {showDivider && <View className="h-1/2 w-px bg-gold-line" />}
          </View>
        );
      })}
    </View>
  );
}

const TOKEN_TILE: Record<PlayerColor, { ring: string; pill: string; glow: string }> = {
  red: { ring: 'border-player-red-light', pill: 'bg-player-red border-player-red-light', glow: 'bg-player-red' },
  blue: { ring: 'border-player-blue-light', pill: 'bg-player-blue border-player-blue-light', glow: 'bg-player-blue' },
  yellow: { ring: 'border-player-yellow-light', pill: 'bg-player-yellow border-player-yellow-light', glow: 'bg-player-yellow' },
  green: { ring: 'border-player-green-light', pill: 'bg-player-green border-player-green-light', glow: 'bg-player-green' },
};

/**
 * Four colour tiles: a big pawn, its colour name below and, once picked, a "Player N" tab and a tick.
 * Pass `colors` in turn order (PLAYER_COLORS): the game seats players in that order whatever order
 * they were picked in, so a tile's player number is its place among the picked tiles.
 * With `showSeats` off there are no tabs, for picking just your own colour.
 */
export function TokenTiles({ colors, selected, onToggle, showSeats = true, compact = false }: {
  colors: readonly PlayerColor[];
  selected: readonly PlayerColor[];
  onToggle: (color: PlayerColor) => void;
  showSeats?: boolean;
  /** Shorter tiles, for screens with more to fit. */
  compact?: boolean;
}) {
  const shades = usePlayerShades();
  const [tick, night] = useThemeColors(['--color-white', '--color-night-deep']);
  const seated = colors.filter((color) => selected.includes(color));
  return (
    <View className={cn('flex-row gap-2', showSeats && 'pt-2')}>
      {colors.map((color) => {
        const seat = seated.indexOf(color);
        const picked = seat >= 0;
        const look = TOKEN_TILE[color];
        const name = color.charAt(0).toUpperCase() + color.slice(1);
        return (
          <BouncyPressable
            key={color}
            onPress={() => onToggle(color)}
            scaleTo={pressScale.subtle}
            accessibilityRole="checkbox"
            accessibilityLabel={picked && showSeats ? `${name}, player ${seat + 1}` : name}
            accessibilityState={{ checked: picked }}
            className="flex-1">
            <View
              className={cn(
                'items-center justify-end overflow-hidden rounded-input border-2 pb-1.5',
                compact ? 'h-20' : 'h-24',
                picked ? cn(look.ring, !showSeats && 'shadow-glow-gold') : 'border-gold-line',
              )}>
              {/* Bright colour glowing out from behind the pawn, deepening to the edges. */}
              <Svg pointerEvents="none" width="100%" height="100%" style={StyleSheet.absoluteFill}>
                <Defs>
                  <RadialGradient id={`tile-${color}`} cx="50%" cy="40%" r="70%">
                    <Stop offset="0" stopColor={shades[color][1]} />
                    <Stop offset="0.45" stopColor={shades[color][1]} stopOpacity={0.85} />
                    <Stop offset="1" stopColor={shades[color][2]} />
                  </RadialGradient>
                </Defs>
                <Rect width="100%" height="100%" fill={`url(#tile-${color})`} />
                {!picked && <Rect width="100%" height="100%" fill={night} opacity={0.35} />}
              </Svg>
              <View pointerEvents="none" className="absolute inset-x-0 top-0 h-2/5 bg-gradient-gloss opacity-25" />
              <View className={cn('flex-1 items-center justify-center', compact ? 'pt-1.5' : 'pt-3')}>
                <GlossyPawn color={color} size={compact ? 40 : 46} />
              </View>
              <View className={cn('w-[86%] items-center rounded-full border py-0.5', look.pill)}>
                <AppText variant="micro" tone={color === 'yellow' ? 'onGold' : 'default'} numberOfLines={1}>
                  {name}
                </AppText>
              </View>
            </View>
            {picked && showSeats && (
              <View className="absolute -top-2 self-center rounded-full border border-gold-pale bg-gradient-gold px-2">
                <AppText variant="micro" tone="onGold" numberOfLines={1}>
                  Player {seat + 1}
                </AppText>
              </View>
            )}
            {picked && (
              <View className={cn('absolute top-1.5 right-1.5 h-5 w-5 items-center justify-center rounded-full border border-white', look.glow)}>
                <Check size={12} color={tick} strokeWidth={3.5} />
              </View>
            )}
          </BouncyPressable>
        );
      })}
    </View>
  );
}

export interface DifficultyOption<T extends string> {
  value: T;
  label: string;
  stars: number;
  /** Tile colour: green for easy, gold for medium, red for hard. */
  tone: 'green' | 'gold' | 'red';
}

const DIFFICULTY_TILE = {
  green: { stops: ['--color-player-green', '--color-player-green-dark'], rim: 'border-player-green' },
  gold: { stops: ['--color-gold-dark', '--color-gold-deep'], rim: 'border-gold-dark' },
  red: { stops: ['--color-player-red', '--color-player-red-dark'], rim: 'border-player-red' },
} as const;

/** Three coloured tiles with 1–3 stars; the chosen one gets a gold rim and a tick. */
export function DifficultyChoice<T extends string>({ options, value, onChange }: {
  options: readonly DifficultyOption<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const [greenBase, greenDark, goldBase, goldDeep, redBase, redDark, star, night, ink] = useThemeColors([
    ...DIFFICULTY_TILE.green.stops,
    ...DIFFICULTY_TILE.gold.stops,
    ...DIFFICULTY_TILE.red.stops,
    '--color-gold-light',
    '--color-night-deep',
    '--color-text-on-gold',
  ]);
  const faces = { green: [greenBase, greenDark], gold: [goldBase, goldDeep], red: [redBase, redDark] } as const;
  return (
    <View accessibilityRole="radiogroup" className="flex-row gap-2">
      {options.map((option) => {
        const selected = option.value === value;
        const [base, deep] = faces[option.tone];
        return (
          <BouncyPressable
            key={option.value}
            onPress={() => onChange(option.value)}
            scaleTo={pressScale.subtle}
            accessibilityRole="radio"
            accessibilityLabel={`${option.label}, ${option.stars} star${option.stars === 1 ? '' : 's'}`}
            accessibilityState={{ selected }}
            className="flex-1">
            <View
              className={cn(
                'h-14 items-center justify-center gap-0.5 overflow-hidden rounded-input border-2',
                selected ? 'border-gold-light shadow-glow-gold' : DIFFICULTY_TILE[option.tone].rim,
              )}>
              <Svg pointerEvents="none" width="100%" height="100%" style={StyleSheet.absoluteFill}>
                <Defs>
                  <RadialGradient id={`difficulty-${option.value}`} cx="50%" cy="35%" r="75%">
                    <Stop offset="0" stopColor={base} />
                    <Stop offset="1" stopColor={deep} />
                  </RadialGradient>
                </Defs>
                <Rect width="100%" height="100%" fill={`url(#difficulty-${option.value})`} />
                {!selected && <Rect width="100%" height="100%" fill={night} opacity={0.25} />}
              </Svg>
              <View pointerEvents="none" className="absolute inset-x-0 top-0 h-2/5 bg-gradient-gloss opacity-20" />
              <View className="flex-row gap-0.5">
                {Array.from({ length: option.stars }, (_, i) => (
                  <Star key={i} size={13} color={star} fill={star} strokeWidth={1.5} />
                ))}
              </View>
              <AppText variant="label" tone="default" numberOfLines={1}>
                {option.label}
              </AppText>
            </View>
            {selected && (
              <View className="absolute -top-1.5 -right-1.5 h-5 w-5 items-center justify-center rounded-full border border-gold-pale bg-gradient-gold">
                <Check size={12} color={ink} strokeWidth={3.5} />
              </View>
            )}
          </BouncyPressable>
        );
      })}
    </View>
  );
}

export interface ChoiceOption<T extends string | number> {
  value: T;
  label: string;
  hint?: string;
  icon?: LucideIcon;
}

export function SegmentedChoice<T extends string | number>({ options, value, onChange }: {
  options: readonly ChoiceOption<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const [gold, soft] = [useThemeColor('--color-gold-light'), useThemeColor('--color-text-soft')];
  return (
    <View accessibilityRole="radiogroup" className="flex-row gap-2">
      {options.map((option) => {
        const selected = option.value === value;
        const Icon = option.icon;
        return (
          <BouncyPressable
            key={String(option.value)}
            onPress={() => onChange(option.value)}
            scaleTo={pressScale.subtle}
            accessibilityRole="radio"
            accessibilityLabel={option.hint ? `${option.label}, ${option.hint}` : option.label}
            accessibilityState={{ selected }}
            className={cn(
              'min-h-12 flex-1 items-center justify-center gap-0.5 rounded-input border px-1 py-2',
              selected ? 'border-gold-light bg-gold-faint shadow-glow-gold' : 'border-gold-faint bg-input',
            )}>
            {Icon && <Icon size={18} color={selected ? gold : soft} strokeWidth={2.2} />}
            <AppText variant="label" tone={selected ? 'gold' : 'default'} align="center" numberOfLines={1}>
              {option.label}
            </AppText>
            {option.hint && (
              <AppText variant="micro" tone="muted" align="center" numberOfLines={1}>
                {option.hint}
              </AppText>
            )}
          </BouncyPressable>
        );
      })}
    </View>
  );
}

export function ColorChoice({ colors, selected, onToggle, disabled = [] }: {
  colors: readonly PlayerColor[];
  selected: readonly PlayerColor[];
  onToggle: (color: PlayerColor) => void;
  /** Colours that can't be picked right now (e.g. already taken). */
  disabled?: readonly PlayerColor[];
}) {
  const shades = usePlayerShades();
  const tick = useThemeColor('--color-text-on-gold');
  return (
    <View className="flex-row gap-2">
      {colors.map((color) => {
        const isSelected = selected.includes(color);
        const isDisabled = disabled.includes(color);
        return (
          <BouncyPressable
            key={color}
            onPress={() => onToggle(color)}
            disabled={isDisabled}
            scaleTo={pressScale.subtle}
            accessibilityRole="checkbox"
            accessibilityLabel={`${color} tokens`}
            accessibilityState={{ checked: isSelected, disabled: isDisabled }}
            className={cn(
              'h-16 flex-1 items-center justify-center rounded-input border',
              isSelected ? 'border-gold-light bg-gold-faint shadow-glow-gold' : 'border-gold-faint bg-input',
              isDisabled && 'opacity-35',
            )}>
            <PawnIcon color={color} shades={shades} width={30} />
            {isSelected && (
              <View className="absolute right-1 bottom-1 h-4.5 w-4.5 items-center justify-center rounded-full bg-gradient-gold">
                <Check size={11} color={tick} strokeWidth={3.5} />
              </View>
            )}
          </BouncyPressable>
        );
      })}
    </View>
  );
}

export function ModeCard({ icon: Icon, title, subtitle, onPress, highlighted = false }: {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  onPress: () => void;
  highlighted?: boolean;
}) {
  const [gold, arrow] = [useThemeColor('--color-gold-light'), useThemeColor('--color-text-on-gold')];
  return (
    <BouncyPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={subtitle}
      className={cn(
        'flex-row items-center gap-3 rounded-input border p-3',
        highlighted ? 'border-gold-light bg-gold-faint shadow-glow-gold' : 'border-gold-line bg-input',
      )}>
      <View className="h-12 w-12 items-center justify-center rounded-input border border-gold-line bg-glass">
        <Icon size={24} color={gold} strokeWidth={2} />
      </View>
      <View className="flex-1">
        <AppText variant="fancySmall" tone="heading">
          {title}
        </AppText>
        <AppText variant="caption" tone="soft">
          {subtitle}
        </AppText>
      </View>
      <View className="h-7 w-7 items-center justify-center rounded-full border border-gold-pale bg-gradient-gold">
        <ChevronRight size={17} color={arrow} strokeWidth={3} />
      </View>
    </BouncyPressable>
  );
}

export interface ModePillProps {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
  /** Dark with a gold rim instead of solid gold. */
  outline?: boolean;
  /** Trailing arrow; drop it where the pill is narrow. */
  chevron?: boolean;
}

/** The rounded gold call-to-action on a Game Modes card. */
export function ModePill({ label, icon: Icon, onPress, outline = false, chevron = true }: ModePillProps) {
  const [ink, gold] = useThemeColors(['--color-text-on-gold', '--color-gold-light']);
  const color = outline ? gold : ink;
  return (
    <BouncyPressable
      onPress={onPress}
      scaleTo={pressScale.subtle}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={cn(
        'h-10 flex-1 flex-row items-center justify-center gap-1.5 rounded-full border px-2.5',
        outline ? 'border-gold-light bg-night-deep' : 'border-gold-pale bg-gradient-gold shadow-glow-gold',
      )}>
      {!outline && <View pointerEvents="none" className="absolute inset-x-3 top-0.5 h-2/5 rounded-full bg-gradient-gloss" />}
      <Icon size={15} color={color} strokeWidth={2.4} />
      <AppText variant="title" tone={outline ? 'default' : 'onGold'} numberOfLines={1} adjustsFontSizeToFit className="shrink">
        {label}
      </AppText>
      {chevron && <ChevronRight size={15} color={color} strokeWidth={3} />}
    </BouncyPressable>
  );
}

export interface GameModePanelProps {
  title: string;
  description: string;
  icon: LucideIcon;
  /** Faint emblem in the top-right corner. */
  watermark: LucideIcon;
  face: string;
  art: ReactNode;
  actions: ReactNode;
  index: number;
}

/** A big colourful Game Modes card: artwork on the left, title, blurb and buttons on the right. */
export function GameModePanel({ title, description, icon: Icon, watermark: Watermark, face, art, actions, index }: GameModePanelProps) {
  const [gold, white] = useThemeColors(['--color-gold-light', '--color-white']);
  return (
    <Animated.View
      entering={enter.fadeUp(index + 1)}
      className={cn('min-h-40 flex-row overflow-hidden rounded-card border-2 border-gold-light shadow-glow-gold', face)}>
      <View pointerEvents="none" className="absolute inset-[3px] rounded-card-inner border border-gold-faint" />
      <View pointerEvents="none" className="absolute inset-x-0 top-0 h-1/3 bg-gradient-gloss opacity-25" />
      <View pointerEvents="none" className="absolute top-2 right-2 opacity-15">
        <Watermark size={50} color={white} strokeWidth={1.6} />
      </View>
      <View className="w-[38%] items-center justify-center" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {art}
      </View>
      <View className="my-4 w-px bg-gold-line" />
      <View className="flex-1 justify-center gap-1.5 py-3 pr-3 pl-3">
        <View className="flex-row items-center gap-1.5">
          <Icon size={22} color={gold} fill={gold} fillOpacity={0.25} strokeWidth={2.2} />
          <AppText variant="h3" tone="heading" numberOfLines={1} adjustsFontSizeToFit raised className="shrink">
            {title}
          </AppText>
        </View>
        <AppText variant="caption" tone="default">
          {description}
        </AppText>
        <View className="mt-1 flex-row gap-2">{actions}</View>
      </View>
    </Animated.View>
  );
}

/** Isometric board: (u, v) across the square map onto a diamond seen from above. */
const BOARD_TOP = [60, 24] as const;
const BOARD_U = [50, 27] as const;
const BOARD_V = [-50, 27] as const;
const BOARD_DEPTH = 7;

function iso(u: number, v: number): [number, number] {
  return [BOARD_TOP[0] + u * BOARD_U[0] + v * BOARD_V[0], BOARD_TOP[1] + u * BOARD_U[1] + v * BOARD_V[1]];
}

function isoQuad(u0: number, v0: number, u1: number, v1: number): string {
  return [iso(u0, v0), iso(u1, v0), iso(u1, v1), iso(u0, v1)].map(([x, y]) => `${x},${y}`).join(' ');
}

function SvgPawn({ at, fill, edge, scale = 1 }: { at: [number, number]; fill: string; edge: string; scale?: number }) {
  return (
    <G transform={`translate(${at[0]} ${at[1]}) scale(${scale})`}>
      <Ellipse cx={0} cy={0} rx={7} ry={3} fill={edge} />
      <Path d="M-6 -1 Q-5 -12 -2.5 -14 H2.5 Q5 -12 6 -1 Z" fill={fill} stroke={edge} strokeWidth={0.8} />
      <Circle cx={0} cy={-17} r={5} fill={fill} stroke={edge} strokeWidth={0.8} />
      <Circle cx={-1.6} cy={-18.6} r={1.6} fill="#ffffff" opacity={0.7} />
    </G>
  );
}

/** A 3D Ludo board with a pawn in every yard and a pair of dice in front. */
export function ClassicModeArt() {
  const shades = usePlayerShades();
  const [white, side, sideDark, trim] = useThemeColors(['--color-white', '--color-silver', '--color-silver-dark', '--color-gold-dark']);
  const left = iso(0, 1);
  const bottom = iso(1, 1);
  const right = iso(1, 0);
  const center = iso(0.5, 0.5);
  const yards = [
    { u: 0, v: 0, color: 'red' },
    { u: 0.6, v: 0, color: 'green' },
    { u: 0.6, v: 0.6, color: 'yellow' },
    { u: 0, v: 0.6, color: 'blue' },
  ] as const;
  const triangle = (from: [number, number], to: [number, number]) => `${iso(...from)} ${iso(...to)} ${center}`;
  return (
    <View className="h-32 w-32 items-center justify-center">
      <Svg width={120} height={120} viewBox="0 0 120 120">
        <Polygon points={`${left} ${bottom} ${bottom[0]},${bottom[1] + BOARD_DEPTH} ${left[0]},${left[1] + BOARD_DEPTH}`} fill={side} />
        <Polygon points={`${bottom} ${right} ${right[0]},${right[1] + BOARD_DEPTH} ${bottom[0]},${bottom[1] + BOARD_DEPTH}`} fill={sideDark} />
        <Polygon points={isoQuad(0, 0, 1, 1)} fill={white} stroke={trim} strokeWidth={1.2} />
        {yards.map(({ u, v, color }) => (
          <G key={color}>
            <Polygon points={isoQuad(u, v, u + 0.4, v + 0.4)} fill={shades[color][1]} />
            <Polygon points={isoQuad(u + 0.08, v + 0.08, u + 0.32, v + 0.32)} fill={white} />
          </G>
        ))}
        <Polygon points={triangle([0.4, 0.4], [0.6, 0.4])} fill={shades.green[1]} />
        <Polygon points={triangle([0.6, 0.4], [0.6, 0.6])} fill={shades.yellow[1]} />
        <Polygon points={triangle([0.6, 0.6], [0.4, 0.6])} fill={shades.blue[1]} />
        <Polygon points={triangle([0.4, 0.6], [0.4, 0.4])} fill={shades.red[1]} />
        <SvgPawn at={iso(0.2, 0.2)} fill={shades.red[1]} edge={shades.red[2]} />
        <SvgPawn at={iso(0.8, 0.2)} fill={shades.green[1]} edge={shades.green[2]} />
        <SvgPawn at={iso(0.2, 0.8)} fill={shades.blue[1]} edge={shades.blue[2]} scale={1.1} />
        <SvgPawn at={iso(0.8, 0.8)} fill={shades.yellow[1]} edge={shades.yellow[2]} scale={1.1} />
      </Svg>
      <View className="absolute bottom-0 left-3 -rotate-12">
        <Dice value={3} size={24} />
      </View>
      <View className="absolute right-3 bottom-1 rotate-12">
        <Dice value={5} size={22} />
      </View>
    </View>
  );
}

function SvgPhone({ x, y, rotate, screen }: { x: number; y: number; rotate: number; screen: string }) {
  const [white, frame, notch, deep] = useThemeColors(['--color-white', '--color-silver', '--color-silver-dark', '--color-navy-deep']);
  return (
    <G transform={`translate(${x} ${y}) rotate(${rotate})`}>
      <Rect x={-19} y={-34} width={38} height={68} rx={8} fill={deep} stroke={frame} strokeWidth={2} />
      <Rect x={-15} y={-28} width={30} height={56} rx={4} fill={`url(#${screen})`} />
      <Rect x={-5} y={-31.5} width={10} height={2} rx={1} fill={notch} />
      <Circle cx={0} cy={-6} r={6} fill={white} />
      <Path d="M-10 12 Q-10 2 0 2 Q10 2 10 12 Z" fill={white} />
      <Path d="M-15 -28 L15 -28 L-15 4 Z" fill={white} opacity={0.12} />
    </G>
  );
}

/** Two glossy phones handing the turn across with a gold arrow, and a die. */
export function PassModeArt() {
  const [blueLight, blue, royalLight, royal, gold, goldDark] = useThemeColors([
    '--color-player-blue-light',
    '--color-player-blue',
    '--color-royal-light',
    '--color-royal',
    '--color-gold-light',
    '--color-gold-dark',
  ]);
  return (
    <View className="h-32 w-32 items-center justify-center">
      <Svg width={120} height={120} viewBox="0 0 120 120">
        <Defs>
          <LinearGradient id="phone-blue" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={blueLight} />
            <Stop offset="1" stopColor={blue} />
          </LinearGradient>
          <LinearGradient id="phone-royal" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={royalLight} />
            <Stop offset="1" stopColor={royal} />
          </LinearGradient>
        </Defs>
        <SvgPhone x={32} y={66} rotate={-10} screen="phone-blue" />
        <SvgPhone x={88} y={58} rotate={10} screen="phone-royal" />
        <Path d="M38 24 Q60 4 82 20" stroke={goldDark} strokeWidth={7} fill="none" strokeLinecap="round" />
        <Path d="M38 24 Q60 4 82 20" stroke={gold} strokeWidth={4.5} fill="none" strokeLinecap="round" />
        <Polygon points="83.5,13.6 89,25 76.5,24.4" fill={gold} stroke={goldDark} strokeWidth={1.2} strokeLinejoin="round" />
      </Svg>
      <View className="absolute bottom-0 left-11">
        <Dice value={6} size={26} />
      </View>
    </View>
  );
}

/** A polished white robot with a glowing visor, holding an AI chip, beside a die. */
export function AiModeArt() {
  const [white, silverLight, silver, silverDark, navy, navyDeep, glow, gold, goldLight] = useThemeColors([
    '--color-white',
    '--color-silver-light',
    '--color-silver',
    '--color-silver-dark',
    '--color-navy',
    '--color-navy-deep',
    '--color-player-blue-light',
    '--color-gold',
    '--color-gold-light',
  ]);
  return (
    <View className="h-32 w-32 items-center justify-center">
      <Svg width={112} height={112} viewBox="0 0 120 120">
        <Defs>
          <LinearGradient id="robot-shell" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={white} />
            <Stop offset="0.6" stopColor={silverLight} />
            <Stop offset="1" stopColor={silver} />
          </LinearGradient>
          <LinearGradient id="robot-visor" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={navy} />
            <Stop offset="1" stopColor={navyDeep} />
          </LinearGradient>
          <RadialGradient id="robot-glow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={glow} stopOpacity={0.9} />
            <Stop offset="1" stopColor={glow} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={60} cy={58} rx={56} ry={50} fill="url(#robot-glow)" opacity={0.45} />
        <Path d="M32 104 Q32 84 60 84 Q88 84 88 104 V118 H32 Z" fill="url(#robot-shell)" stroke={silverDark} strokeWidth={1.5} />
        <Rect x={44} y={94} width={32} height={20} rx={5} fill="url(#robot-visor)" stroke={gold} strokeWidth={1.6} />
        <SvgText x={60} y={109} fontWeight="900" fontSize={13} fill={goldLight} textAnchor="middle">
          AI
        </SvgText>
        <Rect x={52} y={78} width={16} height={8} rx={3} fill={silverDark} />
        <Rect x={10} y={40} width={14} height={26} rx={6} fill="url(#robot-shell)" stroke={silverDark} strokeWidth={1.5} />
        <Rect x={96} y={40} width={14} height={26} rx={6} fill="url(#robot-shell)" stroke={silverDark} strokeWidth={1.5} />
        <Rect x={13} y={45} width={5} height={16} rx={2.5} fill={glow} />
        <Rect x={102} y={45} width={5} height={16} rx={2.5} fill={glow} />
        <Path d="M60 14 V6" stroke={silverDark} strokeWidth={3} strokeLinecap="round" />
        <Circle cx={60} cy={5} r={4} fill={glow} />
        <Rect x={20} y={14} width={80} height={66} rx={30} fill="url(#robot-shell)" stroke={silverDark} strokeWidth={1.5} />
        <Path d="M30 26 Q60 12 90 26" stroke={white} strokeWidth={3} fill="none" strokeLinecap="round" opacity={0.9} />
        <Rect x={28} y={30} width={64} height={40} rx={18} fill="url(#robot-visor)" stroke={silverDark} strokeWidth={1.2} />
        <Path d="M40 50 Q46 41 52 50" stroke={glow} strokeWidth={4.5} fill="none" strokeLinecap="round" />
        <Path d="M68 50 Q74 41 80 50" stroke={glow} strokeWidth={4.5} fill="none" strokeLinecap="round" />
        <Path d="M52 59 Q60 65 68 59" stroke={glow} strokeWidth={3} fill="none" strokeLinecap="round" />
      </Svg>
      <View className="absolute bottom-0 left-0 -rotate-12">
        <Dice value={4} size={26} />
      </View>
    </View>
  );
}

/** An arched wooden door in a gold frame with a crown on it: hosting your own room. */
export function CreateRoomArt() {
  const [pale, gold, dark, wood, woodDark, glow] = useThemeColors([
    '--color-gold-pale',
    '--color-gold',
    '--color-gold-dark',
    '--color-bronze',
    '--color-bronze-dark',
    '--color-gold-glow',
  ]);
  return (
    <Svg width={96} height={96} viewBox="0 0 100 100">
      <Defs>
        <RadialGradient id="door-glow" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={pale} stopOpacity={0.95} />
          <Stop offset="0.45" stopColor={gold} stopOpacity={0.55} />
          <Stop offset="1" stopColor={gold} stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id="door-frame" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={pale} />
          <Stop offset="0.5" stopColor={gold} />
          <Stop offset="1" stopColor={dark} />
        </LinearGradient>
        <LinearGradient id="door-wood" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={woodDark} />
          <Stop offset="0.5" stopColor={wood} />
          <Stop offset="1" stopColor={woodDark} />
        </LinearGradient>
      </Defs>
      <Ellipse cx={50} cy={54} rx={50} ry={46} fill="url(#door-glow)" />
      <Ellipse cx={50} cy={91} rx={44} ry={8} fill={glow} opacity={0.8} />
      <Ellipse cx={50} cy={91} rx={42} ry={7} fill="none" stroke={dark} strokeWidth={4} />
      <Ellipse cx={50} cy={91} rx={42} ry={7} fill="none" stroke={pale} strokeWidth={2} />
      <Path d="M20 92 V44 Q20 12 50 12 Q80 12 80 44 V92 Z" fill="url(#door-frame)" stroke={dark} strokeWidth={1.2} />
      <Path d="M27 90 V46 Q27 20 50 20 Q73 20 73 46 V90 Z" fill="url(#door-wood)" />
      <Path d="M38 90 V24 M50 90 V20 M62 90 V24" stroke={woodDark} strokeWidth={1.4} opacity={0.7} />
      <Rect x={27} y={40} width={46} height={4} fill={gold} opacity={0.9} />
      <Rect x={27} y={74} width={46} height={4} fill={gold} opacity={0.9} />
      <Polygon points="38,66 36,50 43,56 50,46 57,56 64,50 62,66" fill="url(#door-frame)" stroke={dark} strokeWidth={1} strokeLinejoin="round" />
      <Circle cx={66} cy={62} r={2.4} fill={pale} />
    </Svg>
  );
}

/** A peaked wooden gate in a gold frame with a crown panel, glowing rays behind it. */
export function RoomGateArt({ size = 112 }: { size?: number }) {
  const [pale, light, gold, dark, deep, wood, woodDark, woodLight] = useThemeColors([
    '--color-gold-pale',
    '--color-gold-light',
    '--color-gold',
    '--color-gold-dark',
    '--color-gold-deep',
    '--color-bronze',
    '--color-bronze-dark',
    '--color-bronze-light',
  ]);
  const roofY = (x: number) => 45 - Math.min(x - 29, 91 - x) * 0.84 + 1;
  const rays = Array.from({ length: 14 }, (_, i) => (i / 14) * Math.PI * 2);
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <Defs>
        <RadialGradient id="gate-glow" cx="50%" cy="45%" r="50%">
          <Stop offset="0" stopColor={pale} stopOpacity={1} />
          <Stop offset="0.35" stopColor={light} stopOpacity={0.6} />
          <Stop offset="1" stopColor={gold} stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id="gate-gold" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={pale} />
          <Stop offset="0.5" stopColor={gold} />
          <Stop offset="1" stopColor={dark} />
        </LinearGradient>
        <LinearGradient id="gate-wood" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={woodDark} />
          <Stop offset="0.5" stopColor={wood} />
          <Stop offset="0.62" stopColor={woodLight} stopOpacity={0.9} />
          <Stop offset="1" stopColor={woodDark} />
        </LinearGradient>
        <LinearGradient id="gate-panel" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={woodDark} />
          <Stop offset="1" stopColor={wood} />
        </LinearGradient>
      </Defs>

      <Ellipse cx={60} cy={54} rx={60} ry={54} fill="url(#gate-glow)" />
      {rays.map((angle) => (
        <Polygon
          key={angle}
          points={`60,50 ${60 + Math.cos(angle - 0.06) * 62},${50 + Math.sin(angle - 0.06) * 62} ${60 + Math.cos(angle + 0.06) * 62},${50 + Math.sin(angle + 0.06) * 62}`}
          fill={pale}
          opacity={0.18}
        />
      ))}

      {/* Gold frame, then the wooden door inside it. */}
      <Path d="M22 112 V42 L60 10 L98 42 V112 Z" fill="url(#gate-gold)" stroke={deep} strokeWidth={1.4} strokeLinejoin="round" />
      <Path d="M29 110 V45 L60 19 L91 45 V110 Z" fill="url(#gate-wood)" />
      {[37, 45, 53, 67, 75, 83].map((x) => (
        <Path key={x} d={`M${x} 110 V${roofY(x)}`} stroke={woodDark} strokeWidth={1.3} opacity={0.75} />
      ))}
      <Path d="M60 110 V24" stroke={woodDark} strokeWidth={1.6} opacity={0.85} />

      {/* Crown panel near the top. */}
      <Path d="M40 66 V48 L60 31 L80 48 V66 Z" fill="url(#gate-panel)" stroke={gold} strokeWidth={2} strokeLinejoin="round" />
      <Polygon points="48,61 46,46 53,52 60,42 67,52 74,46 72,61" fill="url(#gate-gold)" stroke={deep} strokeWidth={1} strokeLinejoin="round" />
      <Circle cx={60} cy={42} r={1.8} fill={pale} />
      <Circle cx={46} cy={46} r={1.5} fill={pale} />
      <Circle cx={74} cy={46} r={1.5} fill={pale} />

      {/* Gold bands, studs and the handle. */}
      <Rect x={29} y={72} width={62} height={4} fill="url(#gate-gold)" />
      <Rect x={29} y={96} width={62} height={4} fill="url(#gate-gold)" />
      {[34, 86].map((x) => [74, 98].map((y) => <Circle key={`${x}-${y}`} cx={x} cy={y} r={1.6} fill={pale} />))}
      <Circle cx={68} cy={86} r={2.6} fill={pale} stroke={deep} strokeWidth={0.8} />
      <Rect x={16} y={108} width={88} height={8} rx={2} fill="url(#gate-gold)" stroke={deep} strokeWidth={1} />
      <Path d="M24 40 L60 8 L96 40" stroke={pale} strokeWidth={1} fill="none" opacity={0.8} />
      <Polygon points="60,0 64,6 60,12 56,6" fill="url(#gate-gold)" stroke={deep} strokeWidth={0.8} />
    </Svg>
  );
}

const MASCOT_WIDTH = 200;
const MASCOT_HEIGHT = 124;

/** The AI mascot: a glossy white robot with a glowing visor face, a die either side, in a gold burst. */
export function RobotMascotArt({ width = 190, dice: showDice = true }: { width?: number; dice?: boolean }) {
  const [white, silverLight, silver, silverDark, navy, navyDeep, glowLight, glow, pale, light, gold, dark] = useThemeColors([
    '--color-white',
    '--color-silver-light',
    '--color-silver',
    '--color-silver-dark',
    '--color-navy',
    '--color-navy-deep',
    '--color-robot-glow-light',
    '--color-robot-glow',
    '--color-gold-pale',
    '--color-gold-light',
    '--color-gold',
    '--color-gold-dark',
  ]);
  const scale = width / MASCOT_WIDTH;
  const height = MASCOT_HEIGHT * scale;
  const beams = [-70, -48, -26, -8, 8, 26, 48, 70];
  const dice = Math.round(40 * scale);
  return (
    <View style={{ width, height }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={height} viewBox={`0 0 ${MASCOT_WIDTH} ${MASCOT_HEIGHT}`}>
        <Defs>
          <RadialGradient id="mascot-glow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={white} stopOpacity={1} />
            <Stop offset="0.25" stopColor={pale} stopOpacity={0.9} />
            <Stop offset="0.55" stopColor={light} stopOpacity={0.4} />
            <Stop offset="1" stopColor={gold} stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id="mascot-beam" x1="0" y1="1" x2="0" y2="0">
            <Stop offset="0" stopColor={pale} stopOpacity={0.6} />
            <Stop offset="1" stopColor={pale} stopOpacity={0} />
          </LinearGradient>
          <LinearGradient id="mascot-shell" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={white} />
            <Stop offset="0.65" stopColor={silverLight} />
            <Stop offset="1" stopColor={silver} />
          </LinearGradient>
          <LinearGradient id="mascot-gold" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={pale} />
            <Stop offset="0.5" stopColor={gold} />
            <Stop offset="1" stopColor={dark} />
          </LinearGradient>
          <LinearGradient id="mascot-visor" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={navy} />
            <Stop offset="1" stopColor={navyDeep} />
          </LinearGradient>
          <RadialGradient id="mascot-eye" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={glowLight} />
            <Stop offset="0.55" stopColor={glow} />
            <Stop offset="1" stopColor={glow} stopOpacity={0} />
          </RadialGradient>
        </Defs>

        {beams.map((angle) => (
          <Polygon key={angle} points="94,70 106,70 118,-30 82,-30" fill="url(#mascot-beam)" transform={`rotate(${angle} 100 70)`} />
        ))}
        <Ellipse cx={100} cy={66} rx={100} ry={60} fill="url(#mascot-glow)" />

        {/* Body and arms, mostly hidden behind the ribbon. */}
        <Rect x={58} y={92} width={22} height={30} rx={11} fill="url(#mascot-shell)" stroke={silver} strokeWidth={1} />
        <Rect x={120} y={92} width={22} height={30} rx={11} fill="url(#mascot-shell)" stroke={silver} strokeWidth={1} />
        <Circle cx={69} cy={94} r={5} fill="url(#mascot-gold)" />
        <Circle cx={131} cy={94} r={5} fill="url(#mascot-gold)" />
        <Rect x={72} y={86} width={56} height={40} rx={14} fill="url(#mascot-shell)" stroke={silver} strokeWidth={1} />
        <Rect x={84} y={96} width={32} height={20} rx={5} fill="url(#mascot-visor)" stroke={silverDark} strokeWidth={1} />
        <SvgText x={100} y={111} fontWeight="900" fontSize={13} fill={glow} textAnchor="middle">
          AI
        </SvgText>
        <Rect x={90} y={80} width={20} height={8} rx={3} fill={silver} />

        {/* Antenna and ear pods. */}
        <Path d="M92 14 Q100 6 108 14 Z" fill="url(#mascot-gold)" />
        <Rect x={98} y={2} width={4} height={10} rx={2} fill="url(#mascot-gold)" />
        <Circle cx={100} cy={3} r={3.5} fill={pale} stroke={dark} strokeWidth={0.8} />
        <Rect x={46} y={36} width={14} height={30} rx={7} fill="url(#mascot-gold)" stroke={dark} strokeWidth={1} />
        <Rect x={140} y={36} width={14} height={30} rx={7} fill="url(#mascot-gold)" stroke={dark} strokeWidth={1} />
        <Rect x={49} y={40} width={3} height={18} rx={1.5} fill={white} opacity={0.7} />
        <Rect x={143} y={40} width={3} height={18} rx={1.5} fill={white} opacity={0.7} />

        {/* Head, visor and face. */}
        <Rect x={56} y={12} width={88} height={70} rx={28} fill="url(#mascot-shell)" stroke={silver} strokeWidth={1.2} />
        <Path d="M70 20 Q100 10 130 20" stroke={white} strokeWidth={3} fill="none" strokeLinecap="round" opacity={0.95} />
        <Rect x={65} y={25} width={70} height={44} rx={18} fill="url(#mascot-visor)" stroke={silverDark} strokeWidth={1.4} />
        <Path d="M72 30 Q90 26 104 28" stroke={white} strokeWidth={2} fill="none" strokeLinecap="round" opacity={0.18} />
        <Circle cx={86} cy={45} r={11} fill="url(#mascot-eye)" opacity={0.6} />
        <Circle cx={114} cy={45} r={11} fill="url(#mascot-eye)" opacity={0.6} />
        <Circle cx={86} cy={45} r={6.5} fill={glow} />
        <Circle cx={114} cy={45} r={6.5} fill={glow} />
        <Circle cx={84} cy={43} r={2.4} fill={glowLight} />
        <Circle cx={112} cy={43} r={2.4} fill={glowLight} />
        <Path d="M92 57 Q100 63 108 57" stroke={glow} strokeWidth={3} fill="none" strokeLinecap="round" />
      </Svg>

      {showDice && (
        <>
          <View className="absolute -rotate-12" style={{ left: 14 * scale, bottom: 14 }}>
            <Dice value={5} size={dice} />
          </View>
          <View className="absolute rotate-12" style={{ right: 14 * scale, bottom: 14 }}>
            <Dice value={6} size={dice} />
          </View>
        </>
      )}
    </View>
  );
}

/** Two pawns standing together on a gold dish, lit from behind. `scale` 1 is 112×96. */
export function PawnPair({ colors: [back, front], scale = 1 }: { colors: readonly [PlayerColor, PlayerColor]; scale?: number }) {
  const [pale, light, gold, deep] = useThemeColors(['--color-gold-pale', '--color-gold-light', '--color-gold', '--color-gold-deep']);
  const id = `pair-${back}-${front}`;
  return (
    <View className="items-center justify-end" style={{ width: 112 * scale, height: 96 * scale }}>
      <Svg width={112 * scale} height={96 * scale} viewBox="0 0 112 96" style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id={`${id}-glow`} cx="50%" cy="60%" r="50%">
            <Stop offset="0" stopColor={pale} stopOpacity={0.95} />
            <Stop offset="0.45" stopColor={light} stopOpacity={0.45} />
            <Stop offset="1" stopColor={gold} stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id={`${id}-dish`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={pale} />
            <Stop offset="0.5" stopColor={gold} />
            <Stop offset="1" stopColor={deep} />
          </LinearGradient>
        </Defs>
        <Ellipse cx={56} cy={56} rx={56} ry={44} fill={`url(#${id}-glow)`} />
        <Ellipse cx={56} cy={86} rx={46} ry={9} fill={`url(#${id}-dish)`} />
        <Ellipse cx={56} cy={84} rx={40} ry={6} fill={deep} opacity={0.55} />
      </Svg>
      <View className="flex-row items-end" style={{ marginBottom: 10 * scale }}>
        <View style={{ marginRight: -12 * scale }}>
          <GlossyPawn color={back} size={52 * scale} />
        </View>
        <GlossyPawn color={front} size={52 * scale} />
      </View>
    </View>
  );
}

/** Multi-Color Mode: each side's two colours standing together, one pair per player. */
export function PawnPairsArt({ pairs, scale = 1 }: { pairs: readonly (readonly [PlayerColor, PlayerColor])[]; scale?: number }) {
  return (
    <View className="flex-row items-end gap-6" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {pairs.map((pair) => (
        <PawnPair key={pair.join('-')} colors={pair} scale={scale} />
      ))}
    </View>
  );
}

/** Three friends, the one in front larger: joining someone else's room. */
export function JoinRoomArt() {
  const [light, base, deep, white] = useThemeColors(['--color-royal-light', '--color-royal', '--color-royal-dark', '--color-white']);
  const person = (x: number, y: number, scale: number, fill: string) => (
    <G transform={`translate(${x} ${y}) scale(${scale})`}>
      <Circle cx={0} cy={-14} r={10} fill={fill} stroke={deep} strokeWidth={1} />
      <Path d="M-17 16 Q-17 -2 0 -2 Q17 -2 17 16 Z" fill={fill} stroke={deep} strokeWidth={1} />
    </G>
  );
  return (
    <Svg width={96} height={96} viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id="friend-front" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={light} />
          <Stop offset="1" stopColor={base} />
        </LinearGradient>
        <RadialGradient id="friend-glow" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={white} stopOpacity={0.85} />
          <Stop offset="0.4" stopColor={light} stopOpacity={0.6} />
          <Stop offset="1" stopColor={light} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={50} cy={52} r={48} fill="url(#friend-glow)" />
      <Circle cx={50} cy={50} r={38} fill="none" stroke={light} strokeWidth={2} opacity={0.75} />
      <Ellipse cx={50} cy={88} rx={36} ry={6} fill={light} opacity={0.45} />
      {person(26, 52, 0.95, base)}
      {person(74, 52, 0.95, base)}
      {person(50, 58, 1.25, 'url(#friend-front)')}
    </Svg>
  );
}

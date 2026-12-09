/**
 * Building blocks shared by the player screens (Game History, Friends, Profile, Settings, Leaderboard):
 * the page frame with its header, avatars, pill tabs, list rows, stat tiles and loading/empty states.
 */
import { router } from 'expo-router';
import { ArrowLeft, ChevronDown, ChevronRight, ChevronUp, CircleAlert, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ActivityIndicator, Switch, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { BottomNav, goToTab, type NavTab } from '@/components/common/bottom-nav';
import { LudoArenaLogo } from '@/components/common/ludo-arena-logo';
import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { useThemeColor, useThemeColors } from '@/hooks/use-theme-color';
import type { Loadable, PresenceStatus } from '@/services/player-service';
import { enter, pressScale } from '@/theme/motion';
import { PLAYER_COLORS, type PlayerColor } from '@/types/game';
import { cn } from '@/utils/class-names';

// ---------------------------------------------------------------------------------------------------------
// Page frame
// ---------------------------------------------------------------------------------------------------------

export interface PlayerPageProps {
  title: string;
  children: ReactNode;
  /** The bottom-bar tab this page belongs to; omit on pages opened from elsewhere (Settings, Leaderboard). */
  tab?: NavTab;
  /** Something small on the right of the header, e.g. a settings button. */
  headerRight?: ReactNode;
  /** Scrolls the whole page; leave off when the page has its own list. */
  scroll?: boolean;
  /** Shows the Ludo Arena logo above the title. */
  logo?: boolean;
  /** Small gold icon before the title. */
  titleIcon?: LucideIcon;
  subtitle?: string;
}

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

/** Round glass back button with a gold arrow. */
function BackButton() {
  const gold = useThemeColor('--color-gold-light');
  return (
    <BouncyPressable
      onPress={goBack}
      accessibilityRole="button"
      accessibilityLabel="Go back"
      className="h-10 w-10 items-center justify-center rounded-full border border-gold-line bg-glass">
      <ArrowLeft size={20} color={gold} strokeWidth={2.5} />
    </BouncyPressable>
  );
}

/** Palace backdrop, a back button with a centred title (optionally under the logo), and for tab pages the bottom bar. */
export function PlayerPage({ title, children, tab, headerRight, scroll = true, logo = false, titleIcon: TitleIcon, subtitle }: PlayerPageProps) {
  const gold = useThemeColor('--color-gold-light');
  const titleRow = (
    <View className="flex-row items-center justify-center gap-2">
      {TitleIcon && <TitleIcon size={26} color={gold} fill={gold} fillOpacity={0.2} strokeWidth={2} />}
      <AppText variant="pageTitle" tone="heading" align="center" numberOfLines={1} raised accessibilityRole="header">
        {title}
      </AppText>
    </View>
  );
  return (
    <Screen
      bannerTop={0.08}
      scroll={scroll}
      contentClassName={cn('gap-3 px-4 pt-2', tab ? 'pb-14' : 'pb-6')}
      footer={tab ? <BottomNav active={tab} onSelect={(next) => goToTab(next, tab)} onPlay={() => router.push('/play/game-modes')} /> : undefined}>
      {logo ? (
        <Animated.View entering={enter.fade()} className="gap-1">
          <View className="flex-row items-start justify-between">
            <BackButton />
            <LudoArenaLogo width={124} />
            <View className="h-10 w-10 items-center justify-center">{headerRight}</View>
          </View>
          {titleRow}
        </Animated.View>
      ) : (
        <View className="h-11 flex-row items-center">
          <BackButton />
          <View className="flex-1">{titleRow}</View>
          <View className="h-10 w-10 items-center justify-center">{headerRight}</View>
        </View>
      )}
      {subtitle && (
        <AppText variant="body" tone="soft" align="center" className="-mt-2">
          {subtitle}
        </AppText>
      )}
      {children}
    </Screen>
  );
}

/** A dark glass panel with a thin gold edge, the container for every list on these pages. */
export function Panel({ children, className, index = 0 }: { children: ReactNode; className?: string; index?: number }) {
  return (
    <Animated.View entering={enter.fadeUp(index)} className={cn('overflow-hidden rounded-card border border-gold-line bg-glass', className)}>
      {children}
    </Animated.View>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Avatars
// ---------------------------------------------------------------------------------------------------------

/** Each player keeps the same jewel colour everywhere, picked from their id. */
function colorFor(id: string): PlayerColor {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) hash = (hash * 31 + id.charCodeAt(index)) | 0;
  return PLAYER_COLORS[Math.abs(hash) % PLAYER_COLORS.length];
}

const AVATAR_FACE: Record<PlayerColor, string> = {
  red: 'bg-player-red-dark',
  green: 'bg-player-green-dark',
  yellow: 'bg-player-yellow-dark',
  blue: 'bg-player-blue-dark',
};

const STATUS_DOT: Record<PresenceStatus, string> = {
  online: 'bg-success',
  in_game: 'bg-gold',
};

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? `${parts[0][0]}${parts[parts.length - 1][0]}` : (parts[0] ?? '?').slice(0, 1);
  return letters.toUpperCase();
}

/** Gold-rimmed round avatar with the player's initials; an optional dot shows they are online or in a game. */
export function PlayerAvatar({ id, name, size = 48, status }: { id: string; name: string; size?: number; status?: PresenceStatus | null }) {
  const dotSize = Math.max(10, Math.round(size * 0.26));
  return (
    <View className="rounded-full bg-gradient-gold-rim p-0.5" style={{ width: size, height: size }}>
      <View className={cn('flex-1 items-center justify-center rounded-full border border-gold-deep', AVATAR_FACE[colorFor(id)])}>
        <AppText variant={size >= 72 ? 'display' : size >= 48 ? 'h3' : 'label'} tone="heading">
          {initialsOf(name)}
        </AppText>
      </View>
      {status && (
        <View
          className={cn('absolute right-0 bottom-0 rounded-full border-2 border-night-deep', STATUS_DOT[status])}
          style={{ width: dotSize, height: dotSize }}
        />
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Controls
// ---------------------------------------------------------------------------------------------------------

export interface PillOption<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
  /** The icon's colour while the tab is not chosen (e.g. gold for Wins, red for Losses). */
  iconColor?: string;
}

/**
 * A row of rounded tabs; the chosen one is polished gold. By default they share one recessed track;
 * with `separated` each is its own outlined pill.
 */
export function PillTabs<T extends string>({ options, value, onChange, separated = false }: {
  options: readonly PillOption<T>[];
  value: T;
  onChange: (value: T) => void;
  separated?: boolean;
}) {
  const [onGold, soft] = useThemeColors(['--color-text-on-gold', '--color-text-soft']);
  return (
    <View accessibilityRole="tablist" className={cn('flex-row', separated ? 'gap-1.5' : 'gap-1 rounded-full border border-gold-line bg-track p-1')}>
      {options.map((option) => {
        const selected = option.value === value;
        const Icon = option.icon;
        return (
          <BouncyPressable
            key={option.value}
            onPress={() => onChange(option.value)}
            scaleTo={pressScale.subtle}
            accessibilityRole="tab"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            className={cn(
              'h-9 flex-1 flex-row items-center justify-center gap-1 rounded-full px-1.5',
              selected ? 'border border-gold-pale bg-gradient-gold shadow-glow-gold' : separated && 'border border-gold-line bg-glass',
            )}>
            {Icon && <Icon size={14} color={selected ? onGold : (option.iconColor ?? soft)} strokeWidth={2.4} />}
            <AppText variant={separated ? 'caption' : 'label'} tone={selected ? 'onGold' : 'soft'} numberOfLines={1} adjustsFontSizeToFit>
              {option.label}
            </AppText>
          </BouncyPressable>
        );
      })}
    </View>
  );
}

/** Small gold-outlined square holding an icon, the leading mark of a list row. */
function RowIcon({ icon: Icon }: { icon: LucideIcon }) {
  const gold = useThemeColor('--color-gold-light');
  return (
    <View className="w-6 items-center">
      <Icon size={20} color={gold} strokeWidth={2.1} />
    </View>
  );
}

/**
 * A divider-separated row in a Panel: plain gold icon, label, an optional value, and a chevron when it
 * opens something. Pass `expanded` for a row that opens a section below it (the chevron then points down/up).
 */
export function MenuRow({ icon, label, value, onPress, expanded, last = false }: {
  icon: LucideIcon;
  label: string;
  value?: string;
  onPress?: () => void;
  expanded?: boolean;
  last?: boolean;
}) {
  const gold = useThemeColor('--color-gold-light');
  const Chevron = expanded === undefined ? ChevronRight : expanded ? ChevronUp : ChevronDown;
  const content = (
    <>
      <RowIcon icon={icon} />
      <AppText variant="title" className={value === undefined ? 'flex-1' : 'shrink-0'} numberOfLines={1}>
        {label}
      </AppText>
      {value !== undefined && (
        <AppText variant="label" tone="soft" align="right" className="flex-1" numberOfLines={1} ellipsizeMode="middle">
          {value}
        </AppText>
      )}
      {onPress && <Chevron size={18} color={gold} strokeWidth={2.6} />}
    </>
  );
  const classes = cn('min-h-13 flex-row items-center gap-3 px-3.5 py-2', !last && 'border-b border-gold-faint');

  if (!onPress) {
    return (
      <View accessibilityLabel={value ? `${label}: ${value}` : label} className={classes}>
        {content}
      </View>
    );
  }
  return (
    <BouncyPressable
      onPress={onPress}
      scaleTo={pressScale.subtle}
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}: ${value}` : label}
      accessibilityState={expanded === undefined ? undefined : { expanded }}
      className={classes}>
      {content}
    </BouncyPressable>
  );
}

/** A Panel row with an on/off switch. */
export function ToggleRow({ icon, label, value, onChange, last = false }: {
  icon: LucideIcon;
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  last?: boolean;
}) {
  const [trackOn, trackOff, thumbOn, thumbOff] = useThemeColors(['--color-success', '--color-pillar-light', '--color-gold-pale', '--color-text-muted']);
  return (
    <View className={cn('min-h-13 flex-row items-center gap-3 px-3.5 py-1.5', !last && 'border-b border-gold-faint')}>
      <RowIcon icon={icon} />
      <AppText variant="title" className="flex-1" numberOfLines={1}>
        {label}
      </AppText>
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={label}
        trackColor={{ true: trackOn, false: trackOff }}
        thumbColor={value ? thumbOn : thumbOff}
        ios_backgroundColor={trackOff}
      />
    </View>
  );
}

/** Gold-framed tile with an icon, a big number and a label. */
export function StatTile({ icon: Icon, value, label, index = 0 }: { icon: LucideIcon; value: string; label: string; index?: number }) {
  const gold = useThemeColor('--color-gold-light');
  return (
    <Animated.View
      entering={enter.fadeUp(index)}
      accessible
      accessibilityLabel={`${label}: ${value}`}
      className="flex-1 items-center gap-0.5 rounded-input border border-gold-line bg-gradient-glass px-1 py-3 shadow-soft">
      <Icon size={30} color={gold} fill={gold} fillOpacity={0.45} strokeWidth={1.8} />
      <AppText variant="bodyLarge" tone="heading" numberOfLines={1} className="mt-1">
        {value}
      </AppText>
      <AppText variant="micro" tone="soft" numberOfLines={1}>
        {label}
      </AppText>
    </Animated.View>
  );
}

// ---------------------------------------------------------------------------------------------------------
// Loading, errors and empty lists
// ---------------------------------------------------------------------------------------------------------

/** A calm centred message with an icon and an optional action button. */
export function EmptyState({ icon: Icon, title, message, action }: {
  icon: LucideIcon;
  title: string;
  message: string;
  action?: { label: string; onPress: () => void };
}) {
  const gold = useThemeColor('--color-gold-light');
  return (
    <Animated.View entering={enter.fade()} className="items-center gap-2 px-6 py-10">
      <Icon size={40} color={gold} strokeWidth={1.6} />
      <AppText variant="h3" tone="heading" align="center">
        {title}
      </AppText>
      <AppText variant="body" tone="soft" align="center">
        {message}
      </AppText>
      {action && <Button label={action.label} onPress={action.onPress} size="md" fullWidth={false} className="mt-2 min-w-40" />}
    </Animated.View>
  );
}

/** Shows a spinner while loading and the error with a retry button; renders `children` once the data is in. */
export function LoadGate<T>({ state, children }: { state: Loadable<T> & { reload: () => void }; children: (data: T) => ReactNode }) {
  const gold = useThemeColor('--color-gold-light');
  if (state.status === 'loading') {
    return (
      <View className="items-center py-12">
        <ActivityIndicator size="large" color={gold} accessibilityLabel="Loading" />
      </View>
    );
  }
  if (state.status === 'error') {
    return <EmptyState icon={CircleAlert} title="Couldn't load this" message={state.message} action={{ label: 'Try Again', onPress: state.reload }} />;
  }
  return <>{children(state.data)}</>;
}

// ---------------------------------------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------------------------------------

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "02 Jan 2026, 8:24 PM". */
export function formatDateTime(date: Date): string {
  const hours = date.getHours() % 12 || 12;
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${day} ${MONTHS[date.getMonth()]} ${date.getFullYear()}, ${hours}:${minutes} ${date.getHours() < 12 ? 'AM' : 'PM'}`;
}

/** "just now", "5 min ago", "3 h ago", "2 days ago", then the date. */
export function timeAgo(date: Date, now = Date.now()): string {
  const minutes = Math.floor((now - date.getTime()) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return days === 1 ? 'yesterday' : `${days} days ago`;
  return `${String(date.getDate()).padStart(2, '0')} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

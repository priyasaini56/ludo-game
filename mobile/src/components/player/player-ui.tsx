import { router } from 'expo-router';
import { ArrowLeft, ChevronDown, ChevronRight, ChevronUp, CircleAlert, type LucideIcon } from 'lucide-react-native';
import { useEffect, type ReactNode } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Switch, View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Defs, G, LinearGradient as SvgLinearGradient, Path, Stop } from 'react-native-svg';

import { BottomNav, goToTab, type NavTab } from '@/components/common/bottom-nav';
import { LudoQuestLogo } from '@/components/common/ludo-quest-logo';
import { RewardArt } from '@/components/game/ludo-victory-screen';
import { AvatarPhoto } from '@/components/player/avatar-photo';
import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { useThemeColor, useThemeColors } from '@/hooks/use-theme-color';
import { formatCount, formatReward, type Loadable, type PlayerRecord, type PresenceStatus } from '@/services/player-service';
import { enter, pressScale } from '@/theme/motion';
import { PLAYER_COLORS, type PlayerColor } from '@/types/game';
import { cn } from '@/utils/class-names';

/** A small gold laurel sprig curling up beside a title; `mirror` for the right-hand side. */
function LaurelSprig({ mirror = false }: { mirror?: boolean }) {
  const [light, dark, deep] = useThemeColors(['--color-gold-light', '--color-gold-dark', '--color-gold-deep']);
  const leaves = [
    [17, 26, 210],
    [12, 19, 200],
    [9, 11, 190],
  ] as const;
  return (
    <Svg width={24} height={32} viewBox="0 0 24 32" style={mirror ? { transform: [{ scaleX: -1 }] } : undefined}>
      <Defs>
        <SvgLinearGradient id="title-sprig" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={light} />
          <Stop offset="1" stopColor={dark} />
        </SvgLinearGradient>
      </Defs>
      <Path d="M22 31 C12 27 7 18 9 4" stroke={dark} strokeWidth={1.4} fill="none" strokeLinecap="round" />
      {leaves.map(([x, y, angle]) => (
        <G key={y}>
          <G transform={`translate(${x} ${y}) rotate(${angle})`}>
            <Path d="M0 0 C3 -4 8 -4 11 0 C8 4 3 4 0 0 Z" fill="url(#title-sprig)" stroke={deep} strokeWidth={0.5} />
          </G>
          <G transform={`translate(${x} ${y}) rotate(${angle + 100})`}>
            <Path d="M0 0 C3 -4 8 -4 11 0 C8 4 3 4 0 0 Z" fill="url(#title-sprig)" stroke={deep} strokeWidth={0.5} />
          </G>
        </G>
      ))}
      <G transform="translate(9 4) rotate(-80)">
        <Path d="M0 0 C3 -4 8 -4 11 0 C8 4 3 4 0 0 Z" fill="url(#title-sprig)" stroke={deep} strokeWidth={0.5} />
      </G>
    </Svg>
  );
}

export interface PlayerPageProps {
  title: string;
  children: ReactNode;
  /** The bottom-bar tab this page belongs to; omit on pages opened from elsewhere (Settings, Leaderboard). */
  tab?: NavTab;
  headerRight?: ReactNode;
  /** Scrolls the whole page; leave off when the page has its own list. */
  scroll?: boolean;
  logo?: boolean;
  titleIcon?: LucideIcon;
  subtitle?: string;
  /** The title in the gold fancy font between two laurel sprigs. */
  ornate?: boolean;
}

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

export function BackButton() {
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

function WalletPill({ kind, value }: { kind: 'coin' | 'gems'; value: number }) {
  return (
    <View
      accessible
      accessibilityLabel={`${formatCount(value)} ${kind === 'coin' ? 'coins' : 'diamonds'}`}
      className="h-7 flex-row items-center gap-1 rounded-full border border-gold-line bg-track pr-2.5 pl-0.5">
      <RewardArt kind={kind} size={22} />
      <AppText variant="caption">{formatCount(value)}</AppText>
    </View>
  );
}

/** Back button, logo and the player's coins and diamonds, for the reward screens. */
export function WalletHeader({ record }: { record?: PlayerRecord }) {
  return (
    <View className="flex-row items-center gap-2">
      <BackButton />
      <LudoQuestLogo width={92} />
      <View className="flex-1" />
      {record && (
        <>
          <WalletPill kind="coin" value={record.coins} />
          <WalletPill kind="gems" value={record.gems} />
        </>
      )}
    </View>
  );
}

export interface ClaimedReward {
  /** What was claimed, e.g. "Day 3 Reward" or an achievement's name. */
  title: string;
  coins: number;
  gems: number;
}

const REWARD_POPUP_MS = 2200;

/** A small celebration after a reward is claimed; it closes by itself or on a tap. */
export function RewardPopup({ reward, onClose }: { reward: ClaimedReward | null; onClose: () => void }) {
  useEffect(() => {
    if (!reward) return;
    const timer = setTimeout(onClose, REWARD_POPUP_MS);
    return () => clearTimeout(timer);
  }, [reward, onClose]);
  return (
    <Modal visible={reward !== null} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" className="flex-1 items-center justify-center bg-shadow px-10">
        {reward && (
          <Animated.View
            entering={enter.pop(0)}
            accessible
            accessibilityLabel={`Reward claimed: ${formatReward(reward.coins, reward.gems)}`}
            className="w-full max-w-72 items-center gap-2 rounded-card border-2 border-gold-light bg-gradient-glass px-5 py-4 shadow-glow-gold">
            <View pointerEvents="none" className="absolute inset-[3px] rounded-card-inner border border-gold-faint" />
            <AppText variant="fancy" tone="heading" align="center" raised>
              Reward Claimed! 🎉
            </AppText>
            <AppText variant="caption" tone="soft" align="center" numberOfLines={1}>
              {reward.title}
            </AppText>
            <View className="flex-row items-center justify-center gap-4 pt-1">
              {reward.coins > 0 && (
                <View className="items-center gap-0.5">
                  <RewardArt kind="coins" size={44} />
                  <AppText variant="h3" tone="gold">
                    +{formatCount(reward.coins)}
                  </AppText>
                </View>
              )}
              {reward.gems > 0 && (
                <View className="items-center gap-0.5">
                  <RewardArt kind="gems" size={40} />
                  <AppText variant="h3" tone="gold">
                    +{reward.gems}
                  </AppText>
                </View>
              )}
            </View>
            <AppText variant="micro" tone="muted" align="center">
              Added to your wallet ✨
            </AppText>
          </Animated.View>
        )}
      </Pressable>
    </Modal>
  );
}

export function PlayerPage({ title, children, tab, headerRight, scroll = true, logo = false, titleIcon: TitleIcon, subtitle, ornate = false }: PlayerPageProps) {
  const gold = useThemeColor('--color-gold-light');
  const titleRow = (
    <View className="flex-row items-center justify-center gap-2">
      {ornate && <LaurelSprig />}
      {TitleIcon && <TitleIcon size={26} color={gold} fill={gold} fillOpacity={0.2} strokeWidth={2} />}
      <AppText variant={ornate ? 'fancyTitle' : 'pageTitle'} tone="heading" align="center" numberOfLines={1} raised accessibilityRole="header">
        {title}
      </AppText>
      {ornate && <LaurelSprig mirror />}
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
            <LudoQuestLogo width={124} />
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

export function Panel({ children, className, index = 0 }: { children: ReactNode; className?: string; index?: number }) {
  return (
    <Animated.View entering={enter.fadeUp(index)} className={cn('overflow-hidden rounded-card border border-gold-line bg-glass', className)}>
      {children}
    </Animated.View>
  );
}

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

export function PlayerAvatar({ id, name, size = 48, status }: { id: string; name: string; size?: number; status?: PresenceStatus | null }) {
  const dotSize = Math.max(10, Math.round(size * 0.26));
  return (
    <View className="rounded-full bg-gradient-gold-rim p-0.5" style={{ width: size, height: size }}>
      <View className={cn('flex-1 items-center justify-center overflow-hidden rounded-full border border-gold-deep', AVATAR_FACE[colorFor(id)])}>
        <AppText variant={size >= 72 ? 'display' : size >= 48 ? 'h3' : 'label'} tone="heading">
          {initialsOf(name)}
        </AppText>
        <AvatarPhoto userId={id} />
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

export interface PillOption<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
  iconColor?: string;
}

/** By default the tabs share one recessed track; with `separated` each is its own outlined pill; `scrollable` sizes each pill to its label and scrolls sideways when they don't fit. */
export function PillTabs<T extends string>({ options, value, onChange, separated = false, scrollable = false }: {
  options: readonly PillOption<T>[];
  value: T;
  onChange: (value: T) => void;
  separated?: boolean;
  scrollable?: boolean;
}) {
  const [onGold, soft] = useThemeColors(['--color-text-on-gold', '--color-text-soft']);
  const pills = options.map((option) => {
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
          'h-9 flex-row items-center justify-center gap-1 rounded-full',
          scrollable ? 'px-3.5' : 'flex-1 px-1.5',
          selected ? 'border border-gold-pale bg-gradient-gold shadow-glow-gold' : (separated || scrollable) && 'border border-gold-line bg-glass',
        )}>
        {Icon && <Icon size={14} color={selected ? onGold : (option.iconColor ?? soft)} strokeWidth={2.4} />}
        <AppText
          variant={separated || scrollable ? 'caption' : 'label'}
          tone={selected ? 'onGold' : 'soft'}
          numberOfLines={1}
          adjustsFontSizeToFit={!scrollable}>
          {option.label}
        </AppText>
      </BouncyPressable>
    );
  });
  if (scrollable) {
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" contentContainerClassName="gap-1.5 py-1">
        {pills}
      </ScrollView>
    );
  }
  return (
    <View accessibilityRole="tablist" className={cn('flex-row', separated ? 'gap-1.5' : 'gap-1 rounded-full border border-gold-line bg-track p-1')}>
      {pills}
    </View>
  );
}

function RowIcon({ icon: Icon }: { icon: LucideIcon }) {
  const gold = useThemeColor('--color-gold-light');
  return (
    <View className="w-6 items-center">
      <Icon size={20} color={gold} strokeWidth={2.1} />
    </View>
  );
}

/** Pass `expanded` for a row that opens a section below it; the chevron then points down or up. */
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

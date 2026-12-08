import {
  Bell,
  Bot,
  CalendarCheck,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  ChevronRight,
  Crown,
  Gem,
  Gift,
  LogOut,
  Plus,
  Settings,
  Shield,
  Store,
  Target,
  Trophy,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { useThemeColor, useThemeColors, type ColorToken } from '@/hooks/use-theme-color';
import { duration, enter } from '@/theme/motion';
import { cn } from '@/utils/class-names';

/** Player progress and wallet shown on the home screen. */
export interface PlayerStats {
  level: number;
  xp: number;
  xpGoal: number;
  coins: number;
  gems: number;
}

function formatCount(value: number): string {
  return value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function NotificationDot({ className }: { className?: string }) {
  return <View className={cn('absolute h-2.5 w-2.5 rounded-full border border-night-deep bg-live', className)} />;
}

function ProgressTrack({ value, goal, className }: { value: number; goal: number; className?: string }) {
  const percent = goal > 0 ? Math.min(100, (value / goal) * 100) : 0;
  return (
    <View className={cn('h-2 overflow-hidden rounded-full border border-gold-faint bg-track', className)}>
      <View className="h-full rounded-full bg-gradient-progress" style={{ width: `${percent}%` }} />
    </View>
  );
}

/** Small round gold button with a chevron, used on every tappable home card. */
function GoldChevron({ size = 22 }: { size?: number }) {
  const arrow = useThemeColor('--color-text-on-gold');
  return (
    <View className="items-center justify-center rounded-full border border-gold-pale bg-gradient-gold" style={{ width: size, height: size }}>
      <ChevronRight size={size * 0.68} color={arrow} strokeWidth={3} />
    </View>
  );
}

/** Pill showing the player's level with a crown. */
function LevelPill({ level }: { level: number }) {
  const gold = useThemeColor('--color-gold-light');
  return (
    <View className="flex-row items-center gap-1 self-start rounded-full border border-gold-line bg-track px-2">
      <Crown size={11} color={gold} fill={gold} />
      <AppText variant="micro" tone="gold">
        Lv. {level}
      </AppText>
    </View>
  );
}

export type WalletItem = 'coins' | 'gems';
export type TopBarAction = WalletItem | 'gifts' | 'notifications';

const WALLET: Record<WalletItem, { label: string; icon: LucideIcon; color: ColorToken }> = {
  coins: { label: 'Coins', icon: Crown, color: '--color-gold-light' },
  gems: { label: 'Diamonds', icon: Gem, color: '--color-mode-blue' },
};

function WalletPill({ item, value, onPress }: { item: WalletItem; value: number; onPress: () => void }) {
  const { label, icon: Icon, color } = WALLET[item];
  const [iconColor, plusColor, coinFace] = useThemeColors([color, '--color-text', '--color-gold-dark']);

  return (
    <BouncyPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${formatCount(value)} ${label}. Get more`}
      className="h-7 flex-row items-center gap-1.5 rounded-full border border-gold-line bg-track pr-0.5 pl-0.5">
      {item === 'coins' ? (
        <View className="h-5.5 w-5.5 items-center justify-center rounded-full border border-gold-pale bg-gradient-gold-rim">
          <Icon size={11} color={coinFace} fill={coinFace} />
        </View>
      ) : (
        <Icon size={18} color={iconColor} fill={iconColor} strokeWidth={1.4} />
      )}
      <AppText variant="caption" className="min-w-5">
        {formatCount(value)}
      </AppText>
      <View className="h-5.5 w-5.5 items-center justify-center rounded-full bg-success">
        <Plus size={13} color={plusColor} strokeWidth={3.5} />
      </View>
    </BouncyPressable>
  );
}

function IconButton({ icon: Icon, label, color, dot, onPress }: {
  icon: LucideIcon;
  label: string;
  color: string;
  dot?: boolean;
  onPress: () => void;
}) {
  return (
    <BouncyPressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} className="h-8 w-8 items-center justify-center">
      <Icon size={23} color={color} strokeWidth={2} />
      {dot && <NotificationDot className="top-0.5 right-0.5" />}
    </BouncyPressable>
  );
}

export interface HomeTopBarProps {
  name: string;
  stats: PlayerStats;
  onAction: (action: TopBarAction) => void;
  onLogOut: () => void;
}

/** Avatar, name, level and XP on the left; gifts, notifications, settings and the wallet on the right. */
export function HomeTopBar({ name, stats, onAction, onLogOut }: HomeTopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [gold, text] = useThemeColors(['--color-gold-light', '--color-text']);
  const initial = name.trim().charAt(0).toUpperCase() || '?';

  return (
    <Animated.View entering={enter.fadeUp(0)} className="z-20 flex-row items-start gap-2.5">
      <View className="h-13 w-13 rounded-full bg-gradient-gold-rim p-0.5 shadow-glow-gold">
        <View className="flex-1 items-center justify-center rounded-full bg-navy">
          <AppText variant="h2" tone="heading">
            {initial}
          </AppText>
        </View>
        <View className="absolute bottom-0 left-0 h-3.5 w-3.5 rounded-full border-2 border-night-deep bg-success" />
      </View>

      <View className="flex-1 gap-1">
        <AppText variant="title" numberOfLines={1} raised>
          {name}
        </AppText>
        <LevelPill level={stats.level} />
        <View accessibilityLabel={`${stats.xp} of ${stats.xpGoal} XP`} className="max-w-32 gap-0.5">
          <ProgressTrack value={stats.xp} goal={stats.xpGoal} />
          <AppText variant="micro" tone="muted" numberOfLines={1}>
            {formatCount(stats.xp)} / {formatCount(stats.xpGoal)} XP
          </AppText>
        </View>
      </View>

      <View className="items-end gap-1.5">
        <View className="flex-row items-center">
          <IconButton icon={Gift} label="Gifts" color={gold} dot onPress={() => onAction('gifts')} />
          <IconButton icon={Bell} label="Notifications" color={gold} dot onPress={() => onAction('notifications')} />
          <View>
            <IconButton icon={Settings} label="Settings" color={text} onPress={() => setMenuOpen((open) => !open)} />
            {menuOpen && (
              <Animated.View
                entering={FadeIn.duration(duration.fast)}
                exiting={FadeOut.duration(duration.fast)}
                className="absolute top-10 right-0 w-36 rounded-input border border-gold-line bg-navy-deep p-1 shadow-card">
                <BouncyPressable
                  onPress={() => {
                    setMenuOpen(false);
                    onLogOut();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Log out"
                  className="flex-row items-center gap-2 rounded-sm px-3 py-2.5">
                  <LogOut size={18} color={gold} strokeWidth={2.2} />
                  <AppText variant="label">Log out</AppText>
                </BouncyPressable>
              </Animated.View>
            )}
          </View>
        </View>
        <View className="flex-row gap-1.5">
          <WalletPill item="coins" value={stats.coins} onPress={() => onAction('coins')} />
          <WalletPill item="gems" value={stats.gems} onPress={() => onAction('gems')} />
        </View>
      </View>
    </Animated.View>
  );
}

/** Folded ribbon tucked over a card's top-left corner. */
function CornerRibbon({ color }: { color: ColorToken }) {
  const [fill, fold] = useThemeColors([color, '--color-navy-deep']);
  return (
    <View pointerEvents="none" className="absolute -top-px -left-px">
      <Svg width={34} height={34} viewBox="0 0 34 34">
        <Path d="M0 0 H30 L0 30 Z" fill={fill} />
        <Path d="M0 30 L6 24 V34 Z" fill={fold} opacity={0.6} />
        <Path d="M4 4 H20 L4 20 Z" fill={fold} opacity={0.18} />
      </Svg>
    </View>
  );
}

export type GameMode = 'friends' | 'bot';

const GAME_MODES: readonly { mode: GameMode; label: string; icon: LucideIcon; face: string; border: string; accent: ColorToken }[] = [
  { mode: 'friends', label: 'Play with\nFriends', icon: Users, face: 'bg-gradient-mode-friends', border: 'border-mode-blue', accent: '--color-mode-blue' },
  { mode: 'bot', label: 'Play with\nAI', icon: Bot, face: 'bg-gradient-mode-bot', border: 'border-mode-green', accent: '--color-mode-green' },
];

function GameModeCard({ label, icon: Icon, face, border, accent, onPress }: (typeof GAME_MODES)[number] & { onPress: () => void }) {
  const iconColor = useThemeColor(accent);
  return (
    <BouncyPressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label.replace('\n', ' ')} className="flex-1">
      <View className={cn('h-19.5 overflow-hidden rounded-input border shadow-soft', face, border)}>
        <View pointerEvents="none" className="absolute inset-x-0 top-0 h-1/2 bg-gradient-gloss opacity-10" />
        <CornerRibbon color={accent} />
        <View className="flex-1 flex-row items-center justify-center gap-1.5 px-2 pb-1">
          <Icon size={22} color={iconColor} strokeWidth={2.2} />
          <AppText variant="caption" numberOfLines={2} className="shrink font-sans-extrabold">
            {label}
          </AppText>
        </View>
        <View className="absolute right-1.5 bottom-1.5">
          <GoldChevron size={20} />
        </View>
      </View>
    </BouncyPressable>
  );
}

/** The other ways to start a game besides online matchmaking: with friends or against the AI. */
export function GameModeGrid({ onSelect }: { onSelect: (mode: GameMode) => void }) {
  return (
    <Animated.View entering={enter.fadeUp(3)} className="flex-row gap-2">
      {GAME_MODES.map((item) => (
        <GameModeCard key={item.mode} {...item} onPress={() => onSelect(item.mode)} />
      ))}
    </Animated.View>
  );
}

export type Promo = 'tournaments' | 'season';

function PromoCard({ face, emblem, title, subtitle, badge, onPress, children }: {
  face: string;
  emblem: ReactNode;
  title: string;
  subtitle: string;
  badge?: string;
  onPress: () => void;
  children?: ReactNode;
}) {
  return (
    <BouncyPressable onPress={onPress} accessibilityRole="button" accessibilityLabel={title} accessibilityHint={subtitle} className="flex-1">
      <View className={cn('min-h-17 flex-row items-center gap-1 overflow-hidden rounded-input border border-gold-line py-2 pr-1 pl-1 shadow-soft', face)}>
        <View pointerEvents="none" className="absolute inset-x-0 top-0 h-1/2 bg-gradient-gloss opacity-10" />
        {emblem}
        <View className="flex-1">
          <AppText variant="fancySmall" tone="heading" numberOfLines={1} raised>
            {title}
          </AppText>
          <AppText variant="micro" tone="soft" numberOfLines={2}>
            {subtitle}
          </AppText>
          {children}
        </View>
        <GoldChevron size={20} />
        {badge && (
          <View className="absolute top-1 right-1.5 rounded-sm bg-live px-1">
            <AppText variant="micro">{badge}</AppText>
          </View>
        )}
      </View>
    </BouncyPressable>
  );
}

/** Gold trophy with a soft glow behind it. */
function TrophyEmblem() {
  const gold = useThemeColor('--color-gold-light');
  return (
    <View className="h-8 w-8 items-center justify-center rounded-full bg-gold-faint">
      <Trophy size={24} color={gold} fill={gold} strokeWidth={1.2} />
    </View>
  );
}

/** Burgundy shield with a gold crown: the Season Pass crest. */
function SeasonEmblem() {
  const [gold, burgundy] = useThemeColors(['--color-gold-light', '--color-burgundy-light']);
  return (
    <View className="h-8 w-8 items-center justify-center">
      <Shield size={32} color={gold} fill={burgundy} strokeWidth={1.6} />
      <View className="absolute">
        <Crown size={12} color={gold} fill={gold} />
      </View>
    </View>
  );
}

/** Tournaments and Season Pass, side by side. */
export function PromoCards({ seasonLevel, onSelect }: { seasonLevel: number; onSelect: (promo: Promo) => void }) {
  return (
    <Animated.View entering={enter.fadeUp(4)} className="flex-row gap-2">
      <PromoCard
        face="bg-gradient-tournament"
        emblem={<TrophyEmblem />}
        title="Tournaments"
        subtitle="Compete, Climb & Win Rewards!"
        badge="LIVE"
        onPress={() => onSelect('tournaments')}
      />
      <PromoCard
        face="bg-gradient-season"
        emblem={<SeasonEmblem />}
        title="Season Pass"
        subtitle="Unlock Premium Rewards"
        onPress={() => onSelect('season')}>
        <View className="mt-0.5 flex-row items-center gap-1">
          <LevelPill level={seasonLevel} />
          <ProgressTrack value={0} goal={1} className="h-1.5 flex-1" />
        </View>
      </PromoCard>
    </Animated.View>
  );
}

export type Reward = 'daily' | 'missions' | 'events' | 'leaderboard' | 'shop' | 'achievements';

const REWARDS: readonly {
  reward: Reward;
  label: string;
  display?: string;
  icon: LucideIcon;
  color: ColorToken;
  dot?: boolean;
}[] = [
  { reward: 'daily', label: 'Daily Rewards', icon: CalendarCheck, color: '--color-gold-light' },
  { reward: 'missions', label: 'Missions', icon: Target, color: '--color-player-red-light', dot: true },
  { reward: 'events', label: 'Events', icon: CalendarDays, color: '--color-gold-light' },
  // ­ is a soft hyphen: on the narrowest tiles the word breaks as "Leader-board" instead of mid-letter.
  { reward: 'leaderboard', label: 'Leaderboard', display: 'Leader­board', icon: ChartNoAxesColumnIncreasing, color: '--color-gold-light' },
  { reward: 'shop', label: 'Shop', icon: Store, color: '--color-player-red-light' },
  { reward: 'achievements', label: 'Achievements', display: 'Achieve­ments', icon: Trophy, color: '--color-gold-light' },
];

function RewardTile({ label, display, icon: Icon, color, dot, onPress }: (typeof REWARDS)[number] & { onPress: () => void }) {
  const iconColor = useThemeColor(color);

  return (
    <BouncyPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="min-h-16 flex-1 items-center justify-center gap-1 rounded-input border border-gold-line bg-gradient-tile px-0.5 pt-1.5 pb-1">
      <Icon size={22} color={iconColor} strokeWidth={2} />
      <AppText variant="micro" align="center" numberOfLines={2} android_hyphenationFrequency="normal" className="tracking-tight">
        {display ?? label}
      </AppText>
      {dot && <NotificationDot className="top-1 right-1" />}
    </BouncyPressable>
  );
}

/** Daily rewards, missions, events, leaderboard, shop and achievements in one row. */
export function RewardsRow({ onSelect }: { onSelect: (reward: Reward) => void }) {
  return (
    <Animated.View entering={enter.fadeUp(5)} className="flex-row gap-1.5">
      {REWARDS.map((tile) => (
        <RewardTile key={tile.reward} {...tile} onPress={() => onSelect(tile.reward)} />
      ))}
    </Animated.View>
  );
}

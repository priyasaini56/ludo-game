import {
  Bell,
  CalendarCheck,
  ChartNoAxesColumnIncreasing,
  ChevronRight,
  Crown,
  Gem,
  Gift,
  Plus,
  Settings,
  Smartphone,
  Store,
  Trophy,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import { Modal, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { RewardArt } from '@/components/game/ludo-victory-screen';
import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { Button } from '@/components/ui/button';
import { useThemeColor, useThemeColors, type ColorToken } from '@/hooks/use-theme-color';
import { formatCount, WELCOME_REWARD } from '@/services/player-service';
import { enter } from '@/theme/motion';
import { cn } from '@/utils/class-names';

export interface PlayerStats {
  score: number;
  coins: number;
  gems: number;
}

function NotificationDot({ className }: { className?: string }) {
  return <View className={cn('absolute h-2.5 w-2.5 rounded-full border border-night-deep bg-live', className)} />;
}

function GoldChevron({ size = 22 }: { size?: number }) {
  const arrow = useThemeColor('--color-text-on-gold');
  return (
    <View className="items-center justify-center rounded-full border border-gold-pale bg-gradient-gold" style={{ width: size, height: size }}>
      <ChevronRight size={size * 0.68} color={arrow} strokeWidth={3} />
    </View>
  );
}

function ScorePill({ score }: { score: number }) {
  const gold = useThemeColor('--color-gold-light');
  return (
    <View className="flex-row items-center gap-1 self-start rounded-full border border-gold-line bg-track px-2">
      <Trophy size={11} color={gold} fill={gold} />
      <AppText variant="micro" tone="gold">
        {formatCount(score)} Score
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
  onOpenProfile: () => void;
  onOpenSettings: () => void;
}

export function HomeTopBar({ name, stats, onAction, onOpenProfile, onOpenSettings }: HomeTopBarProps) {
  const [gold, text] = useThemeColors(['--color-gold-light', '--color-text']);
  const initial = name.trim().charAt(0).toUpperCase() || '?';

  const avatar = (
    <BouncyPressable
      onPress={onOpenProfile}
      accessibilityRole="button"
      accessibilityLabel="Open your profile"
      className="h-13 w-13 rounded-full bg-gradient-gold-rim p-0.5 shadow-glow-gold">
      <View className="flex-1 items-center justify-center rounded-full bg-navy">
        <AppText variant="h2" tone="heading">
          {initial}
        </AppText>
      </View>
      <View className="absolute bottom-0 left-0 h-3.5 w-3.5 rounded-full border-2 border-night-deep bg-success" />
    </BouncyPressable>
  );
  const identity = (
    <View className="flex-1 gap-1">
      <AppText variant="title" numberOfLines={1} raised>
        {name}
      </AppText>
      <ScorePill score={stats.score} />
    </View>
  );
  const icons = (
    <View className="flex-row items-center">
      <IconButton icon={Gift} label="Gifts" color={gold} dot onPress={() => onAction('gifts')} />
      <IconButton icon={Bell} label="Notifications" color={gold} dot onPress={() => onAction('notifications')} />
      <IconButton icon={Settings} label="Settings" color={text} onPress={onOpenSettings} />
    </View>
  );
  const wallet = (
    <View className="flex-row gap-1.5">
      <WalletPill item="coins" value={stats.coins} onPress={() => onAction('coins')} />
      <WalletPill item="gems" value={stats.gems} onPress={() => onAction('gems')} />
    </View>
  );

  return (
    <Animated.View entering={enter.fadeUp(0)} className="z-20 flex-row items-start gap-2.5">
      {avatar}
      {identity}
      <View className="items-end gap-1.5">
        {icons}
        {wallet}
      </View>
    </Animated.View>
  );
}

export type GameMode = 'friends' | 'pass-and-play';

const GAME_MODES: readonly {
  mode: GameMode;
  title: string;
  tagline: string;
  icon: LucideIcon;
  face: string;
  line: string;
  accent: ColorToken;
}[] = [
  {
    mode: 'friends',
    title: 'Play with\nFriends',
    tagline: 'Private room',
    icon: Users,
    face: 'bg-gradient-mode-friends',
    line: 'bg-mode-blue',
    accent: '--color-mode-blue',
  },
  {
    mode: 'pass-and-play',
    title: 'Pass &\nPlay',
    tagline: 'One phone',
    icon: Smartphone,
    face: 'bg-gradient-mode-local',
    line: 'bg-mode-green',
    accent: '--color-mode-green',
  },
];

function GameModeCard({ title, tagline, icon: Icon, face, line, accent, onPress }: (typeof GAME_MODES)[number] & { onPress: () => void }) {
  const iconColor = useThemeColor(accent);
  return (
    <BouncyPressable onPress={onPress} accessibilityRole="button" accessibilityLabel={title.replace('\n', ' ')} accessibilityHint={tagline} className="flex-1">
      <View className={cn('h-20 flex-row items-center gap-1.5 overflow-hidden rounded-input border border-gold-line pr-1 pl-1.5 shadow-soft', face)}>
        <View pointerEvents="none" className="absolute inset-x-0 top-0 h-1/2 bg-gradient-gloss opacity-10" />
        <View pointerEvents="none" className={cn('absolute inset-x-3 top-0 h-0.5 rounded-full', line)} />
        {/* A large faint copy of the icon fills the corner so the tile doesn't feel empty. */}
        <View pointerEvents="none" className="absolute -right-2 -bottom-4 opacity-15">
          <Icon size={68} color={iconColor} strokeWidth={1.4} />
        </View>

        <View className="h-10 w-10 rounded-full bg-gradient-gold-rim p-0.5 shadow-glow-gold">
          <View className="flex-1 items-center justify-center rounded-full border border-gold-deep bg-navy-deep">
            <Icon size={19} color={iconColor} strokeWidth={2.4} />
          </View>
        </View>

        {/* Shrinks to fit rather than cutting off on narrow phones. */}
        <View className="min-w-0 flex-1">
          <AppText variant="label" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}>
            {title}
          </AppText>
          <AppText variant="micro" tone="soft" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
            {tagline}
          </AppText>
        </View>

        <GoldChevron size={20} />
      </View>
    </BouncyPressable>
  );
}

export interface RejoinBannerProps {
  roomName: string;
  code: string;
  /** The game has started (otherwise the room is still in its lobby). */
  playing: boolean;
  onRejoin: () => void;
}

/** Reminds a host of the room they stepped away from but never closed, with a one-tap way back in. */
export function RejoinBanner({ roomName, code, playing, onRejoin }: RejoinBannerProps) {
  const [gold, onGold] = useThemeColors(['--color-gold-light', '--color-text-on-gold']);
  const heading = playing ? 'Your game is still on' : 'Your room is waiting';

  return (
    <Animated.View entering={enter.fadeUp(1)}>
      <BouncyPressable
        onPress={onRejoin}
        accessibilityRole="button"
        accessibilityLabel={`${heading}: ${roomName}, code ${code}. Rejoin`}
        className="h-14 flex-row items-center gap-2.5 overflow-hidden rounded-input border border-gold-line bg-gradient-glass pr-1.5 pl-2 shadow-soft">
        <View pointerEvents="none" className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-gold" />
        <View className="h-9 w-9 rounded-full bg-gradient-gold-rim p-0.5">
          <View className="flex-1 items-center justify-center rounded-full border border-gold-deep bg-navy-deep">
            <Crown size={16} color={gold} fill={gold} />
          </View>
        </View>

        <View className="min-w-0 flex-1">
          <AppText variant="label" numberOfLines={1}>
            {heading}
          </AppText>
          <AppText variant="micro" tone="soft" numberOfLines={1}>
            {roomName} · Code {code}
          </AppText>
        </View>

        <View className="h-8 flex-row items-center gap-0.5 rounded-full border border-gold-pale bg-gradient-gold pr-1.5 pl-3">
          <AppText variant="caption" tone="onGold">
            Rejoin
          </AppText>
          <ChevronRight size={15} color={onGold} strokeWidth={3} />
        </View>
      </BouncyPressable>
    </Animated.View>
  );
}

export function GameModeGrid({ onSelect }: { onSelect: (mode: GameMode) => void }) {
  return (
    <Animated.View entering={enter.fadeUp(3)} className="flex-row gap-2">
      {GAME_MODES.map((item) => (
        <GameModeCard key={item.mode} {...item} onPress={() => onSelect(item.mode)} />
      ))}
    </Animated.View>
  );
}

export type Reward = 'daily' | 'leaderboard' | 'shop' | 'achievements';

const REWARDS: readonly {
  reward: Reward;
  label: string;
  icon: LucideIcon;
  color: ColorToken;
  dot?: boolean;
}[] = [
  { reward: 'daily', label: 'Rewards', icon: CalendarCheck, color: '--color-gold-light', dot: true },
  { reward: 'leaderboard', label: 'Leaderboard', icon: ChartNoAxesColumnIncreasing, color: '--color-gold-light' },
  { reward: 'shop', label: 'Shop', icon: Store, color: '--color-player-red-light' },
  { reward: 'achievements', label: 'Achievements', icon: Trophy, color: '--color-gold-light' },
];

function RewardTile({ label, icon: Icon, color, dot, onPress }: (typeof REWARDS)[number] & { onPress: () => void }) {
  const iconColor = useThemeColor(color);

  return (
    <BouncyPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="min-h-16 flex-1 items-center justify-center gap-1 rounded-input border border-gold-line bg-gradient-tile px-1 pt-1.5 pb-1">
      <Icon size={22} color={iconColor} strokeWidth={2} />
      {/* One line that shrinks to fit, so no label is ever cut off. */}
      <AppText variant="tiny" align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
        {label}
      </AppText>
      {dot && <NotificationDot className="top-1 right-1" />}
    </BouncyPressable>
  );
}

export function RewardsRow({ onSelect }: { onSelect: (reward: Reward) => void }) {
  return (
    <Animated.View entering={enter.fadeUp(5)} className="flex-row gap-1.5">
      {REWARDS.map((tile) => (
        <RewardTile key={tile.reward} {...tile} onPress={() => onSelect(tile.reward)} />
      ))}
    </Animated.View>
  );
}

function WelcomeTile({ kind, amount, label }: { kind: 'coins' | 'gems'; amount: string; label: string }) {
  return (
    <View
      accessible
      accessibilityLabel={`${amount} ${label}`}
      className="flex-1 items-center gap-1 rounded-input border border-gold-line bg-gradient-night px-2 py-3">
      <RewardArt kind={kind} size={46} />
      <AppText variant="h2" tone="heading">
        +{amount}
      </AppText>
      <AppText variant="caption" tone="soft">
        {label}
      </AppText>
    </View>
  );
}

/** Shown once after sign-up, so new players know the welcome coins and diamond are already in their wallet. */
export function WelcomeKitModal({ visible, name, onCollect }: { visible: boolean; name: string; onCollect: () => void }) {
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onCollect}>
      <View className="flex-1 items-center justify-center bg-shadow px-6">
        <Animated.View
          entering={enter.pop(0)}
          accessibilityViewIsModal
          className="w-full max-w-sm items-center gap-3 rounded-card border-2 border-gold-light bg-gradient-glass p-5 shadow-glow-gold">
          <View pointerEvents="none" className="absolute inset-[4px] rounded-card-inner border border-gold-faint" />
          <RewardArt kind="chest" size={96} />
          <AppText variant="fancyTitle" tone="heading" align="center" raised accessibilityRole="header">
            Welcome Kit!
          </AppText>
          <AppText variant="body" tone="soft" align="center">
            {`Welcome to LudoQuest, ${name}! 🎉 Here's a little something to get you rolling 🎲`}
          </AppText>
          <View className="w-full flex-row gap-2.5">
            <WelcomeTile kind="coins" amount={formatCount(WELCOME_REWARD.coins)} label="Coins" />
            <WelcomeTile kind="gems" amount={String(WELCOME_REWARD.gems)} label={WELCOME_REWARD.gems === 1 ? 'Diamond' : 'Diamonds'} />
          </View>
          <AppText variant="caption" tone="gold" align="center">
            Already added to your wallet ✨
          </AppText>
          <Button label="Let's Play!" onPress={onCollect} />
        </Animated.View>
      </View>
    </Modal>
  );
}

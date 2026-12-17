import {
  Bell,
  CalendarCheck,
  ChartNoAxesColumnIncreasing,
  ChevronRight,
  CircleCheck,
  Crown,
  Gem,
  Gift,
  Handshake,
  Palette,
  Plus,
  Settings,
  Smartphone,
  Sparkle,
  Store,
  Trophy,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import { Modal, View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';

import { RayBurst, RewardArt, Sparkles } from '@/components/game/ludo-victory-screen';
import { AvatarPhoto } from '@/components/player/avatar-photo';
import { HostAvatar } from '@/components/player/host-avatar';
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
  userId: string;
  name: string;
  stats: PlayerStats;
  onAction: (action: TopBarAction) => void;
  onOpenProfile: () => void;
  onOpenSettings: () => void;
}

export function HomeTopBar({ userId, name, stats, onAction, onOpenProfile, onOpenSettings }: HomeTopBarProps) {
  const [gold, text] = useThemeColors(['--color-gold-light', '--color-text']);
  const initial = name.trim().charAt(0).toUpperCase() || '?';

  const avatar = (
    <BouncyPressable
      onPress={onOpenProfile}
      accessibilityRole="button"
      accessibilityLabel="Open your profile"
      className="h-13 w-13 rounded-full bg-gradient-gold-rim p-0.5 shadow-glow-gold">
      <View className="flex-1 items-center justify-center overflow-hidden rounded-full bg-navy">
        <AppText variant="h2" tone="heading">
          {initial}
        </AppText>
        <AvatarPhoto userId={userId} />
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

export type GameMode = 'friends' | 'team-up' | 'multi-color' | 'pass-and-play';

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
    mode: 'team-up',
    title: 'Team\nUp',
    tagline: 'Online 2 vs 2',
    icon: Handshake,
    face: 'bg-gradient-mode-pass',
    line: 'bg-royal-light',
    accent: '--color-royal-light',
  },
  {
    mode: 'multi-color',
    title: 'Multi-Color\nMode',
    tagline: 'Two colors each',
    icon: Palette,
    face: 'bg-gradient-mode-multi',
    line: 'bg-player-red',
    accent: '--color-player-red-light',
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
  /** The host (this player): their picture fills the ring. */
  hostId: string;
  roomName: string;
  code: string;
  /** The game has started (otherwise the room is still in its lobby). */
  playing: boolean;
  onRejoin: () => void;
}

/** Reminds a host of the room they stepped away from but never closed, with a one-tap way back in. */
export function RejoinBanner({ hostId, roomName, code, playing, onRejoin }: RejoinBannerProps) {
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
        <HostAvatar userId={hostId} size={36} crown fallback={<Crown size={16} color={gold} fill={gold} />} />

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

/** Two cards per row. */
export function GameModeGrid({ onSelect }: { onSelect: (mode: GameMode) => void }) {
  const rows = GAME_MODES.flatMap((item, index) => (index % 2 === 0 ? [GAME_MODES.slice(index, index + 2)] : []));
  return (
    <Animated.View entering={enter.fadeUp(3)} className="gap-2">
      {rows.map((row) => (
        <View key={row[0].mode} className="flex-row gap-2">
          {row.map((item) => (
            <GameModeCard key={item.mode} {...item} onPress={() => onSelect(item.mode)} />
          ))}
        </View>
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
      className="flex-1 items-center gap-0.5 rounded-input border-2 border-gold bg-night-deep px-2 py-3 shadow-glow-gold">
      <View pointerEvents="none" className="absolute inset-[3px] rounded-input border border-gold-faint" />
      <RewardArt kind={kind} size={58} />
      <AppText variant="pageTitle" tone="heading" raised>
        +{amount}
      </AppText>
      <AppText variant="bodyStrong" tone="default">
        {label}
      </AppText>
    </View>
  );
}

/** A small gold laurel sprig curling up beside the welcome title. */
function LaurelSprig({ flip = false }: { flip?: boolean }) {
  const [pale, gold, dark] = useThemeColors(['--color-gold-pale', '--color-gold', '--color-gold-dark']);
  const leaves = [
    { x: 15, y: 34, r: -40 },
    { x: 10, y: 25, r: -60 },
    { x: 8, y: 16, r: -80 },
    { x: 20, y: 28, r: 10 },
    { x: 16, y: 18, r: -10 },
    { x: 14, y: 9, r: -30 },
  ];
  return (
    <Svg width={24} height={42} viewBox="0 0 24 42" style={flip ? { transform: [{ scaleX: -1 }] } : undefined}>
      <Defs>
        <LinearGradient id="sprig-leaf" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={pale} />
          <Stop offset="1" stopColor={gold} />
        </LinearGradient>
      </Defs>
      <Path d="M20 41 Q8 30 12 4" stroke={dark} strokeWidth={1.6} fill="none" />
      {leaves.map(({ x, y, r }) => (
        <Ellipse key={`${x}-${y}`} cx={x} cy={y} rx={5.5} ry={2.4} fill="url(#sprig-leaf)" stroke={dark} strokeWidth={0.6} transform={`rotate(${r} ${x} ${y})`} />
      ))}
    </Svg>
  );
}

/** Red ribbon curls streaming out from behind both sides of the chest. */
function ChestRibbon({ width }: { width: number }) {
  const [light, dark, gold] = useThemeColors(['--color-player-red', '--color-burgundy-dark', '--color-gold']);
  const curl = (
    <G>
      <Path d="M86 34 Q56 22 34 36 Q20 46 4 40 L12 52 L2 60 Q24 66 40 52 Q58 38 86 46 Z" fill="url(#chest-ribbon)" stroke={gold} strokeWidth={1} />
      <Path d="M40 52 Q30 58 22 57 L28 50 Z" fill={dark} />
    </G>
  );
  return (
    <Svg width={width} height={width * 0.22} viewBox="0 0 300 66" style={{ position: 'absolute', bottom: 18 }}>
      <Defs>
        <LinearGradient id="chest-ribbon" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={light} />
          <Stop offset="1" stopColor={dark} />
        </LinearGradient>
      </Defs>
      {curl}
      <G transform="translate(300 0) scale(-1 1)">{curl}</G>
    </Svg>
  );
}

const CHEST_COINS = [
  [48, 70], [64, 58], [82, 48], [100, 44], [120, 50], [140, 60], [156, 72],
  [74, 62], [96, 56], [118, 62],
  [70, 72], [92, 64], [112, 68], [56, 78], [132, 76], [100, 76], [84, 80], [118, 82],
] as const;

/** An open treasure chest heaped with gold coins and a diamond, glowing from inside. */
function OpenChest({ width }: { width: number }) {
  const [pale, gold, dark, deep, red, wine, wineDark, glow, gemLight, gem, gemDark] = useThemeColors([
    '--color-gold-pale',
    '--color-gold',
    '--color-gold-dark',
    '--color-gold-deep',
    '--color-player-red',
    '--color-burgundy',
    '--color-burgundy-dark',
    '--color-gold-glow',
    '--color-player-blue-light',
    '--color-mode-blue',
    '--color-player-blue-dark',
  ]);
  const band = (x: number, y: number, w: number, h: number) => (
    <G>
      <Rect x={x} y={y} width={w} height={h} rx={2.5} fill="url(#chest-gold)" stroke={deep} strokeWidth={1} />
      <Rect x={x + 1.5} y={y + 1} width={w - 3} height={1.5} rx={0.75} fill={pale} opacity={0.7} />
    </G>
  );
  return (
    <Svg width={width} height={width * 0.8} viewBox="0 0 200 160">
      <Defs>
        <LinearGradient id="chest-gold" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={pale} />
          <Stop offset="0.4" stopColor={gold} />
          <Stop offset="1" stopColor={dark} />
        </LinearGradient>
        <LinearGradient id="chest-coin" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={pale} />
          <Stop offset="0.5" stopColor={gold} />
          <Stop offset="1" stopColor={dark} />
        </LinearGradient>
        <LinearGradient id="chest-red" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={red} />
          <Stop offset="1" stopColor={wineDark} />
        </LinearGradient>
        <LinearGradient id="chest-lid" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={wine} />
          <Stop offset="1" stopColor={wineDark} />
        </LinearGradient>
        <RadialGradient id="chest-glow" cx="50%" cy="60%" r="50%">
          <Stop offset="0" stopColor={pale} stopOpacity={1} />
          <Stop offset="0.5" stopColor={glow} stopOpacity={0.8} />
          <Stop offset="1" stopColor={glow} stopOpacity={0} />
        </RadialGradient>
      </Defs>

      {/* Lid thrown open behind the treasure: red outside, dark lining, gold trim and straps. */}
      <Path d="M26 76 L34 20 Q100 0 166 20 L174 76 Z" fill="url(#chest-red)" stroke={gold} strokeWidth={3} strokeLinejoin="round" />
      <Path d="M40 74 L46 30 Q100 14 154 30 L160 74 Z" fill="url(#chest-lid)" />
      <Path d="M58 75 L62 16" stroke="url(#chest-gold)" strokeWidth={11} />
      <Path d="M142 75 L138 16" stroke="url(#chest-gold)" strokeWidth={11} />
      <Path d="M34 20 Q100 0 166 20" stroke={pale} strokeWidth={1.2} fill="none" opacity={0.8} />

      {/* Light pouring out of the chest. */}
      <Ellipse cx={100} cy={62} rx={86} ry={46} fill="url(#chest-glow)" />

      {/* The coin heap, with a diamond resting on top. */}
      <Path d="M28 84 Q54 40 100 38 Q148 40 172 84 Z" fill="url(#chest-coin)" stroke={dark} strokeWidth={1} />
      {CHEST_COINS.map(([x, y]) => (
        <G key={`${x}-${y}`}>
          <Ellipse cx={x} cy={y + 1.6} rx={11} ry={4.6} fill={dark} />
          <Ellipse cx={x} cy={y} rx={11} ry={4.6} fill="url(#chest-coin)" stroke={deep} strokeWidth={0.6} />
          <Ellipse cx={x} cy={y} rx={6.5} ry={2.6} fill="none" stroke={dark} strokeWidth={0.8} />
        </G>
      ))}
      <G transform="translate(108 20) scale(1.05)">
        <Polygon points="12,17 18,9 30,9 36,17 24,40" fill={gem} />
        <Polygon points="12,17 36,17 24,40" fill={gemDark} />
        <Polygon points="18,17 30,17 24,40" fill={gem} />
        <Polygon points="18,9 24,17 30,9" fill={gemLight} />
        <Polygon points="12,17 18,9 18,17" fill={gemLight} opacity={0.75} />
        <Polygon points="12,17 18,9 30,9 36,17 24,40" fill="none" stroke={gemLight} strokeWidth={1} />
      </G>

      {/* The chest body: red planks bound in gold, with a lock plate. */}
      <Path d="M20 82 H180 L176 144 Q176 148 172 148 H28 Q24 148 24 144 Z" fill="url(#chest-red)" stroke={deep} strokeWidth={1.5} />
      <Path d="M30 104 H170 M30 124 H170" stroke={wineDark} strokeWidth={1.2} opacity={0.7} />
      {band(16, 78, 168, 13)}
      {band(22, 138, 156, 11)}
      {band(46, 80, 16, 68)}
      {band(138, 80, 16, 68)}
      {[54, 146].map((x) => [98, 118].map((y) => <Circle key={`${x}-${y}`} cx={x} cy={y} r={2} fill={deep} opacity={0.6} />))}
      <Rect x={84} y={86} width={32} height={34} rx={6} fill="url(#chest-gold)" stroke={deep} strokeWidth={1.4} />
      <Circle cx={100} cy={100} r={4.5} fill={deep} />
      <Path d="M98 102 L96.5 112 H103.5 L102 102 Z" fill={deep} />

      {/* A few coins spilled in front. */}
      {[[36, 152], [52, 156], [164, 153]].map(([x, y]) => (
        <Ellipse key={`${x}-${y}`} cx={x} cy={y} rx={9} ry={3.6} fill="url(#chest-coin)" stroke={deep} strokeWidth={0.6} />
      ))}
    </Svg>
  );
}

const CHEST_STAGE = 260;
const CHEST_WIDTH = 210;
const CHEST_HEIGHT = CHEST_WIDTH * 0.8;
/** How far the chest rises above the card's top edge. */
const CHEST_OVERHANG = 118;

/** Shown once after sign-up, so new players know the welcome coins and diamond are already in their wallet. */
export function WelcomeKitModal({ visible, name, onCollect }: { visible: boolean; name: string; onCollect: () => void }) {
  const [gold, success] = useThemeColors(['--color-gold-light', '--color-success']);
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onCollect}>
      <View className="flex-1 items-center justify-center bg-shadow px-5">
        <Animated.View entering={enter.pop(0)} accessibilityViewIsModal className="w-full max-w-sm" style={{ paddingTop: CHEST_OVERHANG }}>
          <View
            className="w-full items-center gap-3 rounded-card border-2 border-gold-light bg-gradient-glass px-4 pb-5 shadow-glow-gold"
            style={{ paddingTop: CHEST_HEIGHT - CHEST_OVERHANG + 10 }}>
            <View pointerEvents="none" className="absolute inset-[5px] rounded-card-inner border border-gold-line" />

            <View className="w-full flex-row items-center justify-center gap-1.5">
              <LaurelSprig />
              <AppText variant="fancyTitle" tone="heading" align="center" numberOfLines={1} adjustsFontSizeToFit raised accessibilityRole="header" className="shrink">
                Welcome to LudoQuest!
              </AppText>
              <LaurelSprig flip />
            </View>
            <AppText variant="bodyStrong" tone="default" align="center" className="-mt-1 px-2">
              {`${name}, here's a special welcome gift to kickstart your journey! 🎲`}
            </AppText>

            <View className="mt-1 w-full flex-row gap-3">
              <WelcomeTile kind="coins" amount={formatCount(WELCOME_REWARD.coins)} label="Coins" />
              <WelcomeTile kind="gems" amount={String(WELCOME_REWARD.gems)} label={WELCOME_REWARD.gems === 1 ? 'Diamond' : 'Diamonds'} />
            </View>

            <View className="flex-row items-center gap-2">
              <Sparkle size={14} color={gold} fill={gold} />
              <CircleCheck size={18} color={success} strokeWidth={2.6} />
              <AppText variant="label" tone="success">
                Already added to your wallet!
              </AppText>
              <Sparkle size={14} color={gold} fill={gold} />
            </View>

            <Button label="Let's Play!" size="lg" labelVariant="fancy" trailingIcon={ChevronRight} fullWidth onPress={onCollect} />
          </View>

          {/* The chest sits on the card's top edge, haloed and wrapped in a ribbon. */}
          <View pointerEvents="none" className="absolute inset-x-0 top-0 items-center">
            <View className="items-center justify-center" style={{ width: CHEST_STAGE, height: CHEST_HEIGHT }}>
              <RayBurst size={CHEST_STAGE} />
              <Sparkles width={CHEST_STAGE} height={CHEST_HEIGHT} />
              <ChestRibbon width={CHEST_STAGE + 50} />
              <OpenChest width={CHEST_WIDTH} />
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

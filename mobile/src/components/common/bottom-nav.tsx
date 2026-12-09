import { router } from 'expo-router';
import { Gamepad2, House, User, Users, type LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Dice } from '@/components/game/dice';
import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { useThemeColors } from '@/hooks/use-theme-color';
import { pressScale } from '@/theme/motion';
import { cn } from '@/utils/class-names';

export type NavTab = 'home' | 'games' | 'friends' | 'profile';

const TAB_ROUTES = { games: '/history', friends: '/friends', profile: '/profile' } as const;

/** Opens a tab. Tabs replace each other, so Back from any of them returns to home. */
export function goToTab(tab: NavTab, from: NavTab): void {
  if (tab === from) return;
  if (tab === 'home') router.dismissTo('/home');
  else if (from === 'home') router.push(TAB_ROUTES[tab]);
  else router.replace(TAB_ROUTES[tab]);
}

interface TabItem {
  tab: NavTab;
  label: string;
  icon: LucideIcon;
}

const LEFT_TABS: readonly TabItem[] = [
  { tab: 'home', label: 'Home', icon: House },
  { tab: 'games', label: 'Games', icon: Gamepad2 },
];
const RIGHT_TABS: readonly TabItem[] = [
  { tab: 'friends', label: 'Friends', icon: Users },
  { tab: 'profile', label: 'Profile', icon: User },
];

/** Size of the raised gold dice button in the middle of the bar. */
const PLAY_BUTTON_SIZE = 78;

export interface BottomNavProps {
  active: NavTab;
  onSelect: (tab: NavTab) => void;
  /** The big dice button in the middle: the quickest way into a game. */
  onPlay: () => void;
}

function TabButton({ tab, label, icon: Icon, selected, onSelect }: TabItem & { selected: boolean; onSelect: (tab: NavTab) => void }) {
  const [activeColor, idleColor] = useThemeColors(['--color-gold-light', '--color-text-soft']);

  return (
    <BouncyPressable
      onPress={() => onSelect(tab)}
      scaleTo={pressScale.subtle}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      className={cn(
        'flex-1 items-center gap-0.5 rounded-input border py-1.5',
        selected ? 'border-gold-line bg-gradient-nav-active' : 'border-transparent',
      )}>
      <Icon size={22} color={selected ? activeColor : idleColor} strokeWidth={2.2} fill={selected ? activeColor : 'transparent'} />
      <AppText variant="tiny" tone={selected ? 'default' : 'soft'} numberOfLines={1}>
        {label}
      </AppText>
    </BouncyPressable>
  );
}

/** Dark tab bar with a gold edge and a raised gold-ringed dice "play" button; pads itself for the home-indicator area. */
export function BottomNav({ active, onSelect, onPlay }: BottomNavProps) {
  const insets = useSafeAreaInsets();
  const renderTabs = (tabs: readonly TabItem[]) =>
    tabs.map((item) => <TabButton key={item.tab} {...item} selected={item.tab === active} onSelect={onSelect} />);

  return (
    <View>
      <View
        accessibilityRole="tablist"
        className="flex-row items-center gap-1 rounded-t-card border-x border-t border-gold-line bg-nav px-2 pt-1.5 shadow-card"
        style={{ paddingBottom: Math.max(insets.bottom, 8) }}>
        {renderTabs(LEFT_TABS)}
        <View style={{ width: PLAY_BUTTON_SIZE + 6 }} />
        {renderTabs(RIGHT_TABS)}
      </View>

      <View className="absolute inset-x-0 -top-7 items-center" pointerEvents="box-none">
        <BouncyPressable
          onPress={onPlay}
          accessibilityRole="button"
          accessibilityLabel="Play now"
          className="rounded-full bg-gradient-gold-rim p-1 shadow-glow-gold"
          style={{ width: PLAY_BUTTON_SIZE, height: PLAY_BUTTON_SIZE }}>
          <View className="h-full w-full items-center justify-center rounded-full border border-gold-pale bg-navy-deep">
            <View pointerEvents="none" className="absolute inset-2 rounded-full bg-gold-faint" />
            <Dice value={5} size={PLAY_BUTTON_SIZE * 0.5} />
          </View>
        </BouncyPressable>
      </View>
    </View>
  );
}

import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { CATEGORY_META } from '@/components/shop/shop-ui';
import { AppText } from '@/components/ui/app-text';
import { useThemeColors } from '@/hooks/use-theme-color';
import { CATALOG, ownsItem, type ShopCategory, type ShopState } from '@/services/shop-service';
import { enter } from '@/theme/motion';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const RING_SIZE = 92;
const RING_STROKE = 7;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2 - 2;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;
const FILL_MS = 1100;
const FILL_DELAY_MS = 250;
const CATEGORIES = Object.keys(CATALOG) as ShopCategory[];

/** The gold ring that fills to the share of the shop the player owns. */
function ProgressRing({ share }: { share: number }) {
  const [pale, light, gold, dark, track] = useThemeColors(['--color-gold-pale', '--color-gold-light', '--color-gold', '--color-gold-dark', '--color-gold-faint']);
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withDelay(FILL_DELAY_MS, withTiming(share, { duration: FILL_MS, easing: Easing.out(Easing.cubic) })));
  }, [progress, share]);
  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: RING_LENGTH * (1 - progress.get()) }));
  const c = RING_SIZE / 2;
  return (
    <View style={{ width: RING_SIZE, height: RING_SIZE }} className="items-center justify-center">
      <Svg width={RING_SIZE} height={RING_SIZE} style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id="collection-ring" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={pale} />
            <Stop offset="0.4" stopColor={light} />
            <Stop offset="0.75" stopColor={gold} />
            <Stop offset="1" stopColor={dark} />
          </LinearGradient>
        </Defs>
        <Circle cx={c} cy={c} r={RING_RADIUS + RING_STROKE / 2 + 1.5} fill="none" stroke={dark} strokeWidth={1} opacity={0.6} />
        <Circle cx={c} cy={c} r={RING_RADIUS} fill="none" stroke={track} strokeWidth={RING_STROKE} />
        <AnimatedCircle
          cx={c}
          cy={c}
          r={RING_RADIUS}
          fill="none"
          stroke="url(#collection-ring)"
          strokeWidth={RING_STROKE}
          strokeLinecap="round"
          strokeDasharray={`${RING_LENGTH} ${RING_LENGTH}`}
          animatedProps={animatedProps}
          transform={`rotate(-90 ${c} ${c})`}
        />
        <Circle cx={c} cy={c} r={RING_RADIUS - RING_STROKE / 2 - 3} fill="none" stroke={light} strokeWidth={0.6} opacity={0.35} />
      </Svg>
      <AppText variant="h2" tone="heading" raised>
        {Math.round(share * 100)}%
      </AppText>
      <AppText variant="micro" tone="muted">
        Collected
      </AppText>
    </View>
  );
}

/** One category's tally: its icon, name, owned / total and a thin gold bar. */
function CategoryTally({ category, owned, total }: { category: ShopCategory; owned: number; total: number }) {
  const [gold] = useThemeColors(['--color-gold-light']);
  const { tab, icon: Icon } = CATEGORY_META[category];
  const complete = owned >= total;
  return (
    <View className="w-1/2 gap-1 p-1">
      <View className="flex-row items-center gap-1.5">
        <Icon size={13} color={gold} strokeWidth={2.4} />
        <AppText variant="micro" tone="soft" numberOfLines={1} className="flex-1">
          {tab}
        </AppText>
        <AppText variant="micro" tone={complete ? 'success' : 'heading'}>
          {owned}/{total}
        </AppText>
      </View>
      <View className="h-1 overflow-hidden rounded-full bg-track">
        <View className={complete ? 'h-full rounded-full bg-success' : 'h-full rounded-full bg-gradient-gold'} style={{ width: `${total > 0 ? (owned / total) * 100 : 0}%` }} />
      </View>
    </View>
  );
}

/** The top of the shop: how much of the royal collection the player owns, overall and per category. */
export function CollectionShowcase({ shop }: { shop: ShopState }) {
  const tallies = CATEGORIES.map((category) => ({
    category,
    owned: CATALOG[category].filter((item) => ownsItem(shop, item)).length,
    total: CATALOG[category].length,
  }));
  const owned = tallies.reduce((sum, t) => sum + t.owned, 0);
  const total = tallies.reduce((sum, t) => sum + t.total, 0);
  const share = total > 0 ? owned / total : 0;
  return (
    <Animated.View
      entering={enter.fadeUp(0)}
      accessible
      accessibilityLabel={`Your royal collection: ${owned} of ${total} items, ${Math.round(share * 100)} percent. ${tallies.map((t) => `${CATEGORY_META[t.category].tab} ${t.owned} of ${t.total}`).join(', ')}.`}
      className="rounded-card bg-gradient-gold-rim p-[1.5px] shadow-glow-gold">
      <View className="flex-row items-center gap-3 overflow-hidden rounded-[16.5px] bg-gradient-glass px-3 py-3">
        <View pointerEvents="none" className="absolute inset-x-0 top-0 h-1/2 bg-gradient-gloss opacity-10" />
        <ProgressRing share={share} />
        <View className="flex-1 gap-1">
          <AppText variant="serifTitle" tone="heading" numberOfLines={1} adjustsFontSizeToFit raised>
            Your Royal Collection
          </AppText>
          <AppText variant="micro" tone="muted" numberOfLines={1}>
            {owned} of {total} treasures unlocked
          </AppText>
          <View className="-mx-1 mt-0.5 flex-row flex-wrap">
            {tallies.map((t) => (
              <CategoryTally key={t.category} {...t} />
            ))}
          </View>
        </View>
      </View>
    </Animated.View>
  );
}

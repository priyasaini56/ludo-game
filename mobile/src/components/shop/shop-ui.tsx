import {
  Check,
  ChevronLeft,
  ChevronRight,
  CircleUserRound,
  Crown,
  Eye,
  Gift,
  LayoutGrid,
  Palette,
  Plus,
  User,
  Sparkles as SparklesIcon,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LudoQuestLogo } from '@/components/common/ludo-quest-logo';
import { RewardArt, Sparkles } from '@/components/game/ludo-victory-screen';
import { BackButton } from '@/components/player/player-ui';
import { BannerScene, ShopItemArt, TitlePlaque, VelvetCushion } from '@/components/shop/shop-art';
import { AppText } from '@/components/ui/app-text';
import { BouncyPressable } from '@/components/ui/bouncy-pressable';
import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/ui/form-message';
import { useThemeColors } from '@/hooks/use-theme-color';
import { formatCount, type PlayerRecord } from '@/services/player-service';
import { isStarter, RARITY_LABELS, priceIn, type Currency, type Rarity, type ShopCategory, type ShopItem } from '@/services/shop-service';
import { enter, pressScale } from '@/theme/motion';
import { cn } from '@/utils/class-names';

export const CATEGORY_META: Record<ShopCategory, { tab: string; title: string; unit: string; collection: string; pitch: string; icon: LucideIcon }> = {
  board: { tab: 'Boards', title: 'Featured Boards', unit: 'Boards', collection: 'Royal Board Collection', pitch: 'Iconic boards with stunning designs and effects!', icon: LayoutGrid },
  pawn: { tab: 'Pawns', title: 'Featured Pawns', unit: 'Pawn Sets', collection: 'Royal Pawn Collection', pitch: 'Stand out with pawns full of style!', icon: User },
  theme: { tab: 'Themes', title: 'Featured Themes', unit: 'Themes', collection: 'Palace Theme Collection', pitch: 'Set the scene with royal backdrops!', icon: Palette },
  avatar: { tab: 'Avatars', title: 'Featured Frames', unit: 'Frames', collection: 'Crown Frame Collection', pitch: 'Frame your profile like true royalty!', icon: CircleUserRound },
};

type FrameShape = 'card' | 'input' | 'full';

const FRAME_RADIUS: Record<FrameShape, readonly [outer: string, inner: string]> = {
  card: ['rounded-card', 'rounded-[16.5px]'],
  input: ['rounded-input', 'rounded-[10.5px]'],
  full: ['rounded-full', 'rounded-full'],
};

/** A thin polished-gold rim around its content: the shop's signature edge. */
function GoldFrame({ shape = 'card', glow = false, className, innerClassName, children }: {
  shape?: FrameShape;
  glow?: boolean;
  className?: string;
  innerClassName?: string;
  children: ReactNode;
}) {
  const [outer, inner] = FRAME_RADIUS[shape];
  return (
    <View className={cn(outer, 'bg-gradient-gold-rim p-[1.5px]', glow && 'shadow-glow-gold', className)}>
      <View className={cn(inner, 'overflow-hidden', innerClassName)}>{children}</View>
    </View>
  );
}

/** The player's coins in a gold-rimmed pill, with a green plus badge at the end. */
function CoinPill({ value }: { value: number }) {
  const [white] = useThemeColors(['--color-white']);
  return (
    <GoldFrame shape="full" glow innerClassName="h-9 flex-row items-center gap-1.5 bg-night-deep pr-1 pl-0.5">
      <View accessible accessibilityLabel={`${formatCount(value)} coins`} className="flex-row items-center gap-1.5">
        <RewardArt kind="coin" size={28} />
        <AppText variant="label" tone="heading">
          {formatCount(value)}
        </AppText>
      </View>
      <View importantForAccessibility="no-hide-descendants" className="h-6.5 w-6.5 items-center justify-center rounded-full border border-success bg-gradient-claimed">
        <Plus size={15} color={white} strokeWidth={3.4} />
      </View>
    </GoldFrame>
  );
}

/** Back button, the logo in the middle and the player's coins. */
export function ShopHeader({ record }: { record?: PlayerRecord }) {
  return (
    <View className="h-14 flex-row items-center justify-between">
      <View pointerEvents="box-none" className="absolute inset-0 items-center justify-center">
        <LudoQuestLogo width={104} />
      </View>
      <BackButton />
      {record && (
        <CoinPill value={record.coins} />
      )}
    </View>
  );
}

const PLAQUE_HEIGHT = 52;

export function ShopTitle({ width }: { width: number }) {
  return (
    <Animated.View entering={enter.fade()} className="items-center gap-1">
      <View className="items-center justify-center" style={{ width, height: PLAQUE_HEIGHT }}>
        <View className="absolute inset-0">
          <TitlePlaque width={width} height={PLAQUE_HEIGHT} />
        </View>
        <AppText variant="h1" tone="heading" raised accessibilityRole="header">
          Game Shop
        </AppText>
      </View>
      <AppText variant="caption" tone="soft" align="center">
        Unlock premium boards, pawns, themes and more!
      </AppText>
    </Animated.View>
  );
}

export function RoyalTabs({ value, onChange }: { value: ShopCategory; onChange: (next: ShopCategory) => void }) {
  const [onGold, gold] = useThemeColors(['--color-text-on-gold', '--color-gold-light']);
  return (
    <View accessibilityRole="tablist" className="flex-row gap-1.5">
      {(Object.keys(CATEGORY_META) as ShopCategory[]).map((category) => {
        const selected = category === value;
        const { tab, icon: Icon } = CATEGORY_META[category];
        return (
          <BouncyPressable
            key={category}
            onPress={() => onChange(category)}
            scaleTo={pressScale.subtle}
            accessibilityRole="tab"
            accessibilityLabel={tab}
            accessibilityState={{ selected }}
            className="flex-1">
            <GoldFrame
              shape="full"
              glow={selected}
              innerClassName={cn('h-11 flex-row items-center justify-center gap-1.5 px-1', selected ? 'bg-gradient-gold' : 'bg-gradient-tile')}>
              <Icon size={16} color={selected ? onGold : gold} fill={selected ? onGold : gold} fillOpacity={0.25} strokeWidth={2.4} />
              <AppText variant="label" tone={selected ? 'onGold' : 'heading'} numberOfLines={1} adjustsFontSizeToFit>
                {tab}
              </AppText>
            </GoldFrame>
          </BouncyPressable>
        );
      })}
    </View>
  );
}

const RARITY_BADGE: Record<Rarity, string> = {
  common: 'border-silver-light bg-gradient-rarity-common',
  rare: 'border-player-blue-light bg-gradient-rarity-rare',
  epic: 'border-royal-light bg-gradient-rarity-epic',
  legendary: 'border-gold-pale bg-gradient-gold',
};

export function RarityBadge({ rarity, className }: { rarity: Rarity; className?: string }) {
  const [onGold] = useThemeColors(['--color-text-on-gold']);
  const legendary = rarity === 'legendary';
  return (
    <View className={cn('flex-row items-center gap-0.5 rounded-full border px-2 py-0.5 shadow-soft', RARITY_BADGE[rarity], className)}>
      {legendary && <Crown size={10} color={onGold} fill={onGold} strokeWidth={2.4} />}
      <AppText variant="badge" tone={legendary ? 'onGold' : 'default'}>
        {RARITY_LABELS[rarity]}
      </AppText>
    </View>
  );
}

const BANNER_HEIGHT = 172;
const BANNER_ART = 118;
/** Boards are drawn 1.2× as wide as the art size; the column fits the widest art. */
const BANNER_ART_COLUMN = BANNER_ART * 1.2 + 8;

/** The tab's collection: swipeable featured items shown on a velvet cushion before a castle at sunset. */
export function CollectionBanner({ category, items, width, onExplore, onViewAll }: {
  category: ShopCategory;
  items: readonly ShopItem[];
  width: number;
  /** Tapping the featured item opens it. */
  onExplore: (item: ShopItem) => void;
  /** The button jumps to the category's full list. */
  onViewAll: () => void;
}) {
  const [gold] = useThemeColors(['--color-gold-light']);
  const [page, setPage] = useState(0);
  const inner = width - 3;
  const handleEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => setPage(Math.round(event.nativeEvent.contentOffset.x / inner));
  if (width <= 0 || items.length === 0) return null;
  return (
    <Animated.View entering={enter.fadeUp(1)} className="gap-2">
      <GoldFrame glow innerClassName="bg-night-deep">
        <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={handleEnd} style={{ width: inner }}>
          {items.map((item) => (
            <View key={item.id} style={{ width: inner, height: BANNER_HEIGHT }}>
              <BannerScene width={inner} height={BANNER_HEIGHT} />
              <Sparkles width={inner} height={BANNER_HEIGHT} />
              <View className="flex-1 flex-row items-center pl-3.5">
                <View className="flex-1 gap-1 py-3 pr-1">
                  <Crown size={24} color={gold} fill={gold} strokeWidth={1.6} />
                  <AppText variant="fancy" tone="heading" numberOfLines={2} raised>
                    {CATEGORY_META[category].collection}
                  </AppText>
                  <AppText variant="caption" tone="soft" numberOfLines={2}>
                    {CATEGORY_META[category].pitch}
                  </AppText>
                  <BouncyPressable onPress={onViewAll} accessibilityRole="button" accessibilityLabel={`View all ${CATEGORY_META[category].unit.toLowerCase()}`} className="mt-1.5 self-start">
                    <GoldFrame shape="full" glow innerClassName="flex-row items-center gap-1 bg-night-deep px-3.5 py-1.5">
                      <AppText variant="label" tone="heading">
                        View All {CATEGORY_META[category].unit}
                      </AppText>
                      <ChevronRight size={15} color={gold} strokeWidth={3} />
                    </GoldFrame>
                  </BouncyPressable>
                </View>
                <Pressable
                  onPress={() => onExplore(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`Preview ${item.name}`}
                  className="items-center justify-end pr-1.5 pb-2"
                  style={{ width: BANNER_ART_COLUMN, height: BANNER_HEIGHT }}>
                  <View className="absolute bottom-3">
                    <VelvetCushion width={BANNER_ART_COLUMN - 6} />
                  </View>
                  <View style={{ marginBottom: 18 }}>
                    <ShopItemArt item={item} size={BANNER_ART} />
                  </View>
                </Pressable>
              </View>
            </View>
          ))}
        </ScrollView>
      </GoldFrame>
      {items.length > 1 && (
        <View className="flex-row justify-center gap-1.5" accessibilityLabel={`Featured ${page + 1} of ${items.length}`}>
          {items.map((item, i) => (
            <View key={item.id} className={cn('h-1.5 rounded-full', i === page ? 'w-5 bg-gold-light' : 'w-1.5 bg-gold-faint')} />
          ))}
        </View>
      )}
    </Animated.View>
  );
}

export interface ItemOwnership {
  owned: boolean;
  equipped: boolean;
}

/** The card's gold price pill, or Owned / Equipped once the player has it. */
function PriceTag({ item, owned, equipped }: { item: ShopItem } & ItemOwnership) {
  const [success] = useThemeColors(['--color-success']);
  if (owned) {
    return (
      <View className={cn('h-8 flex-row items-center justify-center gap-1 rounded-full border-2 px-3', equipped ? 'border-success bg-success-deep' : 'border-gold-line bg-night-deep')}>
        <Check size={13} color={success} strokeWidth={3} />
        <AppText variant="badge" tone={equipped ? 'success' : 'soft'} numberOfLines={1}>
          {equipped ? 'Equipped' : 'Owned'}
        </AppText>
      </View>
    );
  }
  return (
    <GoldFrame shape="full" glow innerClassName="h-8 flex-row items-center justify-center gap-1 bg-night-deep pr-3 pl-0.5">
      <RewardArt kind="coin" size={24} />
      <AppText variant="cardTitle" tone="default" numberOfLines={1}>
        {formatCount(priceIn(item, 'coins'))}
      </AppText>
    </GoldFrame>
  );
}

const CARD_WIDTH = 118;
const CARD_GAP = 8;
/** Boards draw 1.2× this wide, so they fill the card. */
const CARD_ART = 88;

function ItemCard({ item, owned, equipped, drawArt = true, onOpen }: { item: ShopItem; drawArt?: boolean; onOpen: () => void } & ItemOwnership) {
  const legendary = item.rarity === 'legendary';
  return (
    <BouncyPressable
      onPress={onOpen}
      scaleTo={pressScale.subtle}
      accessibilityRole="button"
      accessibilityLabel={`${item.name}, ${RARITY_LABELS[item.rarity]}. ${owned ? (equipped ? 'Equipped' : 'Owned') : `${formatCount(item.coins)} coins or ${item.gems} diamonds`}`}
      className={cn(
        'items-center overflow-hidden rounded-card border bg-gradient-glass px-1 pt-6 pb-2.5',
        legendary ? 'border-gold-light shadow-glow-gold' : equipped ? 'border-success' : 'border-gold-line',
      )}
      style={{ width: CARD_WIDTH }}>
      <View pointerEvents="none" className="absolute inset-x-0 top-0 h-1/2 bg-gradient-gloss opacity-10" />
      <RarityBadge rarity={item.rarity} className="absolute top-1.5 right-1.5" />
      <View className="items-center justify-center" style={{ height: CARD_ART + 4 }}>
        {drawArt ? <ShopItemArt item={item} size={CARD_ART} /> : <View className="rounded-input bg-gold-faint opacity-40" style={{ width: CARD_ART * 0.8, height: CARD_ART * 0.6 }} />}
      </View>
      <AppText variant="cardTitle" tone="default" align="center" numberOfLines={1} adjustsFontSizeToFit raised className="mt-1 w-full px-1">
        {item.name}
      </AppText>
      <View className="mt-2">
        <PriceTag item={item} owned={owned} equipped={equipped} />
      </View>
    </BouncyPressable>
  );
}

function ScrollArrow({ direction, onPress }: { direction: 'left' | 'right'; onPress: () => void }) {
  const [gold] = useThemeColors(['--color-gold-light']);
  const Icon = direction === 'left' ? ChevronLeft : ChevronRight;
  return (
    <BouncyPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={direction === 'left' ? 'Scroll back' : 'Scroll forward'}
      className={cn('absolute top-1/2 -mt-4.5', direction === 'left' ? '-left-2.5' : '-right-2.5')}>
      <GoldFrame shape="full" className="shadow-soft" innerClassName="h-9 w-9 items-center justify-center bg-night-deep">
        <Icon size={20} color={gold} strokeWidth={3} />
      </GoldFrame>
    </BouncyPressable>
  );
}

/** Cards whose artwork is drawn as soon as a row appears; the rest follow one at a time, or as soon as they scroll into view. */
const FIRST_CARDS = 3;
const NEXT_CARD_MS = 90;

export interface ShopSectionProps {
  category: ShopCategory;
  items: readonly ShopItem[];
  ownership: (item: ShopItem) => ItemOwnership;
  onOpen: (item: ShopItem) => void;
  index?: number;
}

/** One category's title and a sideways row of item cards; the free starter goes last. */
export function ShopSection({ category, items, ownership, onOpen, index = 0 }: ShopSectionProps) {
  const [gold] = useThemeColors(['--color-gold-light']);
  const [offset, setOffset] = useState(0);
  const scroller = useRef<ScrollViewInstance>(null);
  const { title, unit, icon: Icon } = CATEGORY_META[category];
  const shown = [...items].sort((a, b) => Number(isStarter(a)) - Number(isStarter(b)));
  const page = (CARD_WIDTH + CARD_GAP) * 2;
  const scrollBy = (delta: number) => scroller.current?.scrollTo({ x: Math.max(0, offset + delta), animated: true });
  // Drawing every card's SVG at once made the shop slow to open, so later cards start as light placeholders.
  const [revealed, setRevealed] = useState(FIRST_CARDS);
  useEffect(() => {
    if (revealed >= shown.length) return;
    const timer = setTimeout(() => setRevealed((count) => count + 1), NEXT_CARD_MS);
    return () => clearTimeout(timer);
  }, [revealed, shown.length]);
  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = event.nativeEvent.contentOffset.x;
    setOffset(x);
    const inView = Math.ceil((x + event.nativeEvent.layoutMeasurement.width) / (CARD_WIDTH + CARD_GAP)) + 1;
    setRevealed((count) => Math.max(count, inView));
  };

  return (
    <Animated.View entering={enter.fadeUp(index)}>
      <GoldFrame glow innerClassName="gap-2.5 bg-gradient-glass px-3 pt-3 pb-3.5">
        <View className="flex-row items-center gap-2 px-1">
          <Icon size={22} color={gold} fill={gold} fillOpacity={0.35} strokeWidth={2.2} />
          <AppText variant="serifTitle" tone="heading" numberOfLines={1} raised className="flex-1">
            {title}
          </AppText>
          <AppText variant="caption" tone="default">
            {items.length} {unit}
          </AppText>
          <ChevronRight size={16} color={gold} strokeWidth={2.8} />
        </View>
        <View>
          <ScrollView
            ref={scroller}
            horizontal
            showsHorizontalScrollIndicator={false}
            onScroll={handleScroll}
            scrollEventThrottle={32}
            contentContainerStyle={{ gap: CARD_GAP, paddingVertical: 4, paddingHorizontal: 2 }}>
            {shown.map((item, i) => (
              <ItemCard key={item.id} item={item} {...ownership(item)} drawArt={i < revealed} onOpen={() => onOpen(item)} />
            ))}
          </ScrollView>
          {offset > 4 && <ScrollArrow direction="left" onPress={() => scrollBy(-page)} />}
          {shown.length > 2 && <ScrollArrow direction="right" onPress={() => scrollBy(page)} />}
        </View>
      </GoldFrame>
    </Animated.View>
  );
}

const PERKS: readonly { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Eye, title: 'Preview', text: 'See it up close first' },
  { icon: Crown, title: 'Collect', text: 'Build your collection' },
  { icon: SparklesIcon, title: 'Rarity', text: 'Common to Legendary' },
  { icon: Gift, title: 'Specials', text: 'Seasonal items soon' },
];

export function PerksStrip({ index = 0 }: { index?: number }) {
  const [gold] = useThemeColors(['--color-gold-light']);
  return (
    <Animated.View entering={enter.fadeUp(index)}>
      <GoldFrame innerClassName="flex-row bg-gradient-glass px-0.5 py-2.5">
        {PERKS.map(({ icon: Icon, title, text }, i) => (
          <View key={title} className={cn('flex-1 items-center gap-1 px-1', i > 0 && 'border-l border-gold-faint')}>
            <GoldFrame shape="full" innerClassName="h-8 w-8 items-center justify-center bg-night-deep">
              <Icon size={15} color={gold} strokeWidth={2.2} />
            </GoldFrame>
            <AppText variant="cardTitle" tone="heading" align="center" numberOfLines={1} adjustsFontSizeToFit>
              {title}
            </AppText>
            <AppText variant="micro" tone="muted" align="center" numberOfLines={2}>
              {text}
            </AppText>
          </View>
        ))}
      </GoldFrame>
    </Animated.View>
  );
}

function CurrencyOption({ currency, price, balance, selected, onSelect }: {
  currency: Currency;
  price: number;
  balance: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const label = currency === 'coins' ? 'Coins' : 'Diamonds';
  return (
    <BouncyPressable
      onPress={onSelect}
      scaleTo={pressScale.subtle}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`Pay ${formatCount(price)} ${label.toLowerCase()}. You have ${formatCount(balance)}.`}
      className="flex-1">
      <GoldFrame
        shape="input"
        glow={selected}
        innerClassName={cn('items-center gap-0.5 py-2.5', selected ? 'bg-gradient-winner' : 'bg-night-deep')}>
        <View className="flex-row items-center gap-1.5">
          <RewardArt kind={currency === 'coins' ? 'coin' : 'gems'} size={26} />
          <AppText variant="h3" tone="heading">
            {formatCount(price)}
          </AppText>
        </View>
        <AppText variant="micro" tone={balance >= price ? 'soft' : 'error'}>
          {label} · You have {formatCount(balance)}
        </AppText>
      </GoldFrame>
    </BouncyPressable>
  );
}

export interface PurchaseSheetProps {
  item: ShopItem | null;
  owned: boolean;
  equipped: boolean;
  wallet: { coins: number; gems: number };
  busy: boolean;
  error: string | null;
  /** True right after this item was bought, to celebrate it. */
  justBought: boolean;
  onBuy: (currency: Currency) => void;
  onEquip: () => void;
  onClose: () => void;
}

const SHEET_ART = 160;

/** The item up close on its cushion, with coins or diamonds to buy it, or Equip once it's owned. */
export function PurchaseSheet({ item, owned, equipped, wallet, busy, error, justBought, onBuy, onEquip, onClose }: PurchaseSheetProps) {
  const insets = useSafeAreaInsets();
  const [gold, success] = useThemeColors(['--color-gold-light', '--color-success']);
  const [currency, setCurrency] = useState<Currency>('coins');
  const [shownId, setShownId] = useState<string | null>(null);
  // A different item starts on coins again.
  if (item && item.id !== shownId) {
    setShownId(item.id);
    setCurrency('coins');
  }

  const price = item ? priceIn(item, currency) : 0;
  const balance = currency === 'coins' ? wallet.coins : wallet.gems;
  const short = price - balance;
  const unit = currency === 'coins' ? 'Coins' : 'Diamonds';

  return (
    <Modal visible={item !== null} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View className="flex-1 justify-end">
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" className="absolute inset-0 bg-shadow" />
        {item && (
          <View className="w-full max-w-md self-center rounded-t-card bg-gradient-gold-rim px-0.5 pt-0.5 shadow-card">
            <View className="rounded-t-[16.5px] bg-gradient-victory px-5 pt-4" style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
              <View pointerEvents="none" className="absolute inset-x-1.5 top-1.5 bottom-0 rounded-t-[14px] border-x border-t border-gold-faint" />
              <View className="flex-row items-center gap-2">
                <RarityBadge rarity={item.rarity} />
                <AppText variant="overline" tone="gold">
                  {CATEGORY_META[item.category].tab}
                </AppText>
                <View className="flex-1" />
                <BouncyPressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close">
                  <GoldFrame shape="full" innerClassName="h-9 w-9 items-center justify-center bg-night-deep">
                    <X size={18} color={gold} strokeWidth={2.6} />
                  </GoldFrame>
                </BouncyPressable>
              </View>

              <View className="items-center justify-end pt-2" style={{ height: SHEET_ART + 40 }}>
                <Sparkles width={SHEET_ART * 1.9} height={SHEET_ART + 40} />
                <View className="absolute bottom-0">
                  <VelvetCushion width={SHEET_ART * 1.15} />
                </View>
                <Animated.View entering={enter.pop()} key={item.id} style={{ marginBottom: 24 }}>
                  <ShopItemArt item={item} size={SHEET_ART} />
                </Animated.View>
              </View>

              <AppText variant="fancy" tone="heading" align="center" raised className="mt-2">
                {item.name}
              </AppText>
              <AppText variant="body" tone="soft" align="center" className="mt-0.5">
                {item.description}
              </AppText>

              <View className="mt-4 gap-3">
                {justBought && (
                  <Animated.View entering={enter.pop()} className="flex-row items-center justify-center gap-2 rounded-full border border-success bg-gradient-claimed py-2">
                    <Check size={16} color={success} strokeWidth={3} />
                    <AppText variant="label">Unlocked! It&apos;s in your collection now.</AppText>
                  </Animated.View>
                )}
                {owned ? (
                  equipped ? (
                    <View className="h-12 flex-row items-center justify-center gap-2 rounded-full border border-success bg-success-deep">
                      <Check size={18} color={success} strokeWidth={3} />
                      <AppText variant="h3" tone="success">
                        Equipped
                      </AppText>
                    </View>
                  ) : (
                    <Button label="Equip Now" onPress={onEquip} loading={busy} />
                  )
                ) : (
                  <>
                    <View accessibilityRole="radiogroup" className="flex-row gap-2.5">
                      <CurrencyOption currency="coins" price={item.coins} balance={wallet.coins} selected={currency === 'coins'} onSelect={() => setCurrency('coins')} />
                      <CurrencyOption currency="gems" price={item.gems} balance={wallet.gems} selected={currency === 'gems'} onSelect={() => setCurrency('gems')} />
                    </View>
                    <Button label={`Buy for ${formatCount(price)} ${unit}`} onPress={() => onBuy(currency)} loading={busy} disabled={short > 0} />
                    {short > 0 && (
                      <AppText variant="caption" tone="error" align="center">
                        You need {formatCount(short)} more {unit.toLowerCase()}. Win matches and claim rewards to earn more!
                      </AppText>
                    )}
                  </>
                )}
                {error && <FormMessage message={error} />}
              </View>
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}

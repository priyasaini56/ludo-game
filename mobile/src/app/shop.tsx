import { useRef, useState, type RefObject } from 'react';
import { useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LoadGate } from '@/components/player/player-ui';
import { CollectionShowcase } from '@/components/shop/collection-showcase';
import {
  CollectionBanner,
  PerksStrip,
  PurchaseSheet,
  RoyalTabs,
  ShopHeader,
  ShopSection,
  ShopTitle,
  type ItemOwnership,
} from '@/components/shop/shop-ui';
import { Screen } from '@/components/ui/screen';
import { useLoadable } from '@/services/player-service';
import { buyItem, cachedShop, CATALOG, equipItem, fetchShop, isStarter, ownsItem, RARITIES, type Currency, type ShopCategory, type ShopItem, type ShopState } from '@/services/shop-service';

/** Each tab shows its own items first, then the category that goes with it. */
const PAIRED: Record<ShopCategory, ShopCategory> = { board: 'pawn', pawn: 'board', theme: 'avatar', avatar: 'theme' };

const FEATURED_COUNT = 3;
/** Matches the Screen's `max-w-md` and this page's `px-4`. */
const MAX_CONTENT_WIDTH = 448;
const CONTENT_PADDING = 16;
/** Top of the palace's hanging banners, as a fraction of screen height: they frame the title. */
const BANNER_TOP = 0.07;

/** The category's grandest items: rarest first, then priciest; the free starter only if nothing else is on sale. */
function featuredOf(category: ShopCategory): ShopItem[] {
  const forSale = CATALOG[category].filter((item) => !isStarter(item));
  return [...(forSale.length > 0 ? forSale : CATALOG[category])]
    .sort((a, b) => RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity) || b.coins - a.coins)
    .slice(0, FEATURED_COUNT);
}

/** Leaves a little of the banner showing above a section the page scrolls to. */
const SCROLL_MARGIN = 8;

function ShopBody({ initial, scrollRef }: { initial: ShopState; scrollRef: RefObject<ScrollViewInstance | null> }) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  /** Where the tab's own item list starts, for the banner's View All button. */
  const sectionY = useRef(0);
  const viewAll = () => scrollRef.current?.scrollTo({ y: Math.max(0, sectionY.current + insets.top - SCROLL_MARGIN), animated: true });
  const [shop, setShop] = useState(initial);
  // Fresh data replaces the cached copy the page opened with.
  const [opened, setOpened] = useState(initial);
  if (opened !== initial) {
    setOpened(initial);
    setShop(initial);
  }
  const [tab, setTab] = useState<ShopCategory>('board');
  const [selected, setSelected] = useState<ShopItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justBoughtId, setJustBoughtId] = useState<string | null>(null);
  const contentWidth = Math.min(width, MAX_CONTENT_WIDTH) - CONTENT_PADDING * 2;

  const ownership = (item: ShopItem): ItemOwnership => ({ owned: ownsItem(shop, item), equipped: shop.equipped[item.category] === item.id });

  const open = (item: ShopItem) => {
    setError(null);
    setJustBoughtId(null);
    setSelected(item);
  };

  const run = async (action: () => Promise<void>, onDone?: () => void) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      setShop(await fetchShop());
      onDone?.();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const buy = (currency: Currency) => {
    if (!selected) return;
    const item = selected;
    void run(() => buyItem(item, currency), () => setJustBoughtId(item.id));
  };
  const equip = () => {
    if (selected) void run(() => equipItem(selected));
  };

  return (
    <>
      <ShopHeader record={shop.record} />
      <ShopTitle width={contentWidth} />
      <CollectionShowcase shop={shop} />
      <RoyalTabs value={tab} onChange={setTab} />
      <CollectionBanner key={tab} category={tab} items={featuredOf(tab)} width={contentWidth} onExplore={open} onViewAll={viewAll} />
      {[tab, PAIRED[tab]].map((category, i) => (
        <View key={category} onLayout={i === 0 ? (event) => (sectionY.current = event.nativeEvent.layout.y) : undefined}>
          <ShopSection category={category} items={CATALOG[category]} ownership={ownership} onOpen={open} index={i + 2} />
        </View>
      ))}
      <PerksStrip index={4} />
      <PurchaseSheet
        item={selected}
        {...(selected ? ownership(selected) : { owned: false, equipped: false })}
        wallet={{ coins: shop.record.coins, gems: shop.record.gems }}
        busy={busy}
        error={error}
        justBought={selected !== null && selected.id === justBoughtId}
        onBuy={buy}
        onEquip={equip}
        onClose={() => !busy && setSelected(null)}
      />
    </>
  );
}

/** Boards, pawn sets, background themes and avatar frames, bought with coins or diamonds. */
export default function ShopScreen() {
  const state = useLoadable(fetchShop);
  const scrollRef = useRef<ScrollViewInstance>(null);
  // A return visit opens straight away on the last copy while the fresh one loads.
  const [cached] = useState(cachedShop);
  const shown = state.status === 'ready' ? state.data : state.status === 'loading' ? cached : null;
  return (
    <Screen scroll scrollRef={scrollRef} bannerTop={BANNER_TOP} contentClassName="gap-3 px-4 pt-1 pb-8">
      {shown ? (
        <ShopBody initial={shown} scrollRef={scrollRef} />
      ) : (
        <>
          <ShopHeader />
          <LoadGate state={state}>{(data) => <ShopBody initial={data} scrollRef={scrollRef} />}</LoadGate>
        </>
      )}
    </Screen>
  );
}

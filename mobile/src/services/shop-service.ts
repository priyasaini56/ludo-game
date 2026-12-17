// Like player_stats, player_items has no RLS yet, so the wallet checks here run on the phone.
import { useEffect, useSyncExternalStore } from 'react';

import type { ColorToken } from '@/hooks/use-theme-color';
import { getCachedUser } from '@/services/auth-service';
import { creditWallet, failWith, fetchMyRecord, requireUser, type PlayerRecord } from '@/services/player-service';
import { isRecord } from '@/services/room-service';
import { supabase } from '@/services/supabase-client';

export type ShopCategory = 'board' | 'pawn' | 'theme' | 'avatar';
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
export type Currency = 'coins' | 'gems';

export const RARITIES: readonly Rarity[] = ['common', 'rare', 'epic', 'legendary'];

export const RARITY_LABELS: Record<Rarity, string> = {
  common: 'Common',
  rare: 'Rare',
  epic: 'Epic',
  legendary: 'Legendary',
};

/** The metal of a board's trim, studs' settings, star cells and emblems. */
export type BoardMetal = 'gold' | 'silver' | 'bronze';

/** The inlay pattern worked into each home base. */
export type BoardPattern =
  | 'none'
  | 'damask'
  | 'lattice'
  | 'blossom'
  | 'stars'
  | 'rays'
  | 'scales'
  | 'laurel'
  | 'mandala'
  | 'frost'
  | 'chevron'
  | 'waves'
  | 'planks'
  | 'checker';

/** The crest in each home base and in the centre. */
export type BoardEmblem =
  | 'none'
  | 'crown'
  | 'gem'
  | 'lotus'
  | 'planet'
  | 'sun'
  | 'shield'
  | 'fleur'
  | 'flame'
  | 'snowflake'
  | 'leaf'
  | 'anchor'
  | 'compass'
  | 'star';

/** The board's overall look: its frame, track tiles, home plates and the scenery around it in the shop. */
export type BoardDesign = 'classic' | 'royal';

/** How the home bases are shaded: soft velvet, a cut jewel, or glossy lacquer. */
export type BoardFinish = 'velvet' | 'jewel' | 'lacquer';

export type PawnStyle = 'classic' | 'neon' | 'emblem' | 'profile' | 'genz' | 'crown' | 'figurine' | 'crystal';

interface ItemBase {
  id: string;
  name: string;
  /** A few words under the name on the card. */
  tagline: string;
  description: string;
  rarity: Rarity;
  /** Both prices are 0 for a category's free starter item. */
  coins: number;
  gems: number;
}

export interface BoardItem extends ItemBase {
  category: 'board';
  design: BoardDesign;
  /** The frame's two-tone material. */
  rim: readonly [light: ColorToken, dark: ColorToken];
  metal: BoardMetal;
  /** The gem set into the frame. */
  stud: ColorToken;
  /** Track tiles and the lines between them. */
  path: ColorToken;
  line: ColorToken;
  glow: ColorToken;
  pattern: BoardPattern;
  emblem: BoardEmblem;
  finish: BoardFinish;
}

export interface PawnItem extends ItemBase {
  category: 'pawn';
  style: PawnStyle;
}

export interface ThemeItem extends ItemBase {
  category: 'theme';
  sky: readonly [top: ColorToken, bottom: ColorToken];
  glow: ColorToken;
}

export interface AvatarItem extends ItemBase {
  category: 'avatar';
  rim: readonly [light: ColorToken, dark: ColorToken];
  gem: ColorToken;
  crowned: boolean;
}

export type ShopItem = BoardItem | PawnItem | ThemeItem | AvatarItem;

/** TESTING ONLY: every paid item costs 1 coin so the whole shop can be tried out. Set to false before release. */
const TEST_PRICES = true;

function withTestPrices<T extends ShopItem>(items: T[]): T[] {
  return items.map((item) => (TEST_PRICES && !isStarter(item) ? { ...item, coins: 1 } : item));
}

// Prices grow with rarity; diamonds are about 125 coins each, since a win pays at most one.
// Listed in the order the shop shows them; the free starter comes last so the row opens on items to buy.
export const BOARDS: readonly BoardItem[] = withTestPrices<BoardItem>([
  { id: 'board-royal-classic', category: 'board', design: 'royal', name: 'Royal Classic', tagline: 'Timeless & premium', description: 'Polished gold, ruby studs and crowned homes on ivory damask.', rarity: 'rare', coins: 2500, gems: 20, rim: ['--color-gold-light', '--color-gold-dark'], metal: 'gold', stud: '--color-player-red', path: '--color-board-path', line: '--color-board-line', glow: '--color-gold', pattern: 'damask', emblem: 'crown', finish: 'velvet' },
  { id: 'board-classic', category: 'board', design: 'classic', name: 'Classic Board', tagline: 'Where it all begins', description: 'The gold-rimmed board every champion starts on.', rarity: 'common', coins: 0, gems: 0, rim: ['--color-gold-light', '--color-gold-dark'], metal: 'gold', stud: '--color-gold-light', path: '--color-board-path', line: '--color-board-line', glow: '--color-gold', pattern: 'none', emblem: 'none', finish: 'velvet' },
]);

export const PAWNS: readonly PawnItem[] = withTestPrices<PawnItem>([
  { id: 'pawn-profile', category: 'pawn', name: 'Profile Pawns', tagline: 'You on the token', description: 'A portrait medallion on every pawn.', rarity: 'rare', coins: 1800, gems: 15, style: 'profile' },
  { id: 'pawn-crown', category: 'pawn', name: 'Royal Crown', tagline: 'A royal touch', description: 'Classic pawns crowned in polished gold.', rarity: 'epic', coins: 3000, gems: 24, style: 'crown' },
  { id: 'pawn-genz', category: 'pawn', name: 'Gen Z Crew', tagline: 'Fun & expressive', description: 'Headphones on, shades on, vibes up.', rarity: 'rare', coins: 2000, gems: 16, style: 'genz' },
  { id: 'pawn-crystal', category: 'pawn', name: 'Crystal Pawns', tagline: 'Premium & glowing', description: 'Cut gemstones on glowing rings that sparkle with every move.', rarity: 'legendary', coins: 5000, gems: 40, style: 'crystal' },
  { id: 'pawn-emblem', category: 'pawn', name: 'Emblem Pawns', tagline: 'Choose your team', description: 'Each pawn carries a golden shield for its team.', rarity: 'rare', coins: 1500, gems: 12, style: 'emblem' },
  { id: 'pawn-figurine', category: 'pawn', name: 'Avatar Figurines', tagline: 'Unique characters', description: 'Hooded heroes with gold-trimmed cloaks.', rarity: 'epic', coins: 3500, gems: 28, style: 'figurine' },
  { id: 'pawn-neon', category: 'pawn', name: 'Neon Pawns', tagline: 'Bright & electric', description: 'Outlined in glowing neon so they pop on any board.', rarity: 'common', coins: 600, gems: 5, style: 'neon' },
  { id: 'pawn-classic', category: 'pawn', name: 'Classic Pawns', tagline: 'The original set', description: 'Glossy pawns in the four player colours.', rarity: 'common', coins: 0, gems: 0, style: 'classic' },
]);

export const THEMES: readonly ThemeItem[] = withTestPrices<ThemeItem>([
  { id: 'theme-midnight-palace', category: 'theme', name: 'Midnight Palace', tagline: 'The classic night', description: 'The teal palace night sky with a warm gold glow.', rarity: 'common', coins: 0, gems: 0, sky: ['--color-night-light', '--color-night-deep'], glow: '--color-gold' },
  { id: 'theme-emerald-night', category: 'theme', name: 'Emerald Night', tagline: 'Deep & lush', description: 'A deep green sky over the palace gardens.', rarity: 'common', coins: 700, gems: 6, sky: ['--color-emerald', '--color-night-deep'], glow: '--color-mode-green' },
  { id: 'theme-royal-velvet', category: 'theme', name: 'Royal Velvet', tagline: 'Rich & regal', description: 'Velvet purple drapes with a soft violet shine.', rarity: 'rare', coins: 1600, gems: 13, sky: ['--color-royal-dark', '--color-night-deep'], glow: '--color-royal-light' },
  { id: 'theme-crimson-dusk', category: 'theme', name: 'Crimson Dusk', tagline: 'Bold & fiery', description: 'The last red light of the evening over the arena.', rarity: 'rare', coins: 1800, gems: 15, sky: ['--color-burgundy', '--color-night-deep'], glow: '--color-player-red-light' },
  { id: 'theme-ocean-depths', category: 'theme', name: 'Ocean Depths', tagline: 'Cool & calm', description: 'Sapphire water with glowing light from the deep.', rarity: 'epic', coins: 2800, gems: 22, sky: ['--color-navy-light', '--color-navy-deep'], glow: '--color-robot-glow' },
  { id: 'theme-golden-hour', category: 'theme', name: 'Golden Hour', tagline: 'Warm & legendary', description: 'A blazing gold sunset for true champions.', rarity: 'legendary', coins: 4500, gems: 36, sky: ['--color-gold-dark', '--color-burgundy-dark'], glow: '--color-gold-light' },
]);

export const AVATARS: readonly AvatarItem[] = withTestPrices<AvatarItem>([
  { id: 'avatar-classic-ring', category: 'avatar', name: 'Classic Ring', tagline: 'Simple & clean', description: 'A polished silver ring around your avatar.', rarity: 'common', coins: 0, gems: 0, rim: ['--color-silver-light', '--color-silver-dark'], gem: '--color-gold', crowned: false },
  { id: 'avatar-bronze-laurel', category: 'avatar', name: 'Bronze Laurel', tagline: 'Earned & proud', description: 'A warm bronze frame for rising players.', rarity: 'common', coins: 600, gems: 5, rim: ['--color-bronze-light', '--color-bronze-dark'], gem: '--color-gold-light', crowned: false },
  { id: 'avatar-ruby-crest', category: 'avatar', name: 'Ruby Crest', tagline: 'Fierce & fiery', description: 'Set with rubies for players who love to capture.', rarity: 'rare', coins: 1500, gems: 12, rim: ['--color-player-red-light', '--color-burgundy-dark'], gem: '--color-player-red', crowned: false },
  { id: 'avatar-emerald-crest', category: 'avatar', name: 'Emerald Crest', tagline: 'Lucky & calm', description: 'Emeralds for a lucky streak.', rarity: 'rare', coins: 1500, gems: 12, rim: ['--color-player-green-light', '--color-emerald-dark'], gem: '--color-player-green', crowned: false },
  { id: 'avatar-sapphire-crest', category: 'avatar', name: 'Sapphire Crest', tagline: 'Cool & sharp', description: 'Deep blue sapphires and a silver shine.', rarity: 'epic', coins: 2600, gems: 20, rim: ['--color-player-blue-light', '--color-navy-deep'], gem: '--color-mode-blue', crowned: false },
  { id: 'avatar-golden-crown', category: 'avatar', name: 'Golden Crown', tagline: 'Rule the board', description: 'A gold frame topped with a royal crown.', rarity: 'legendary', coins: 4500, gems: 36, rim: ['--color-gold-light', '--color-gold-dark'], gem: '--color-player-red', crowned: true },
]);

export const CATALOG: Record<ShopCategory, readonly ShopItem[]> = {
  board: BOARDS,
  pawn: PAWNS,
  theme: THEMES,
  avatar: AVATARS,
};

const CATEGORIES = Object.keys(CATALOG) as ShopCategory[];
const ITEMS_BY_ID = new Map<string, ShopItem>(CATEGORIES.flatMap((category) => CATALOG[category].map((item) => [item.id, item] as const)));

export function isStarter(item: ShopItem): boolean {
  return item.coins === 0 && item.gems === 0;
}

export function priceIn(item: ShopItem, currency: Currency): number {
  return currency === 'coins' ? item.coins : item.gems;
}

export interface ShopState {
  record: PlayerRecord;
  /** Bought item ids; starter items are owned without being listed. */
  owned: ReadonlySet<string>;
  equipped: Record<ShopCategory, string>;
}

export function ownsItem(state: ShopState, item: ShopItem): boolean {
  return isStarter(item) || state.owned.has(item.id);
}

function starterOf(category: ShopCategory): string {
  return CATALOG[category].find(isStarter)?.id ?? CATALOG[category][0].id;
}

export async function fetchShop(): Promise<ShopState> {
  const user = await requireUser();
  const [record, items] = await Promise.all([
    fetchMyRecord(),
    supabase.from('player_items').select('item_id, equipped').eq('user_id', user.id),
  ]);
  if (items.error) failWith(items.error);

  const owned = new Set<string>();
  const equipped = Object.fromEntries(CATEGORIES.map((category) => [category, starterOf(category)])) as Record<ShopCategory, string>;
  for (const row of items.data ?? []) {
    if (!isRecord(row) || typeof row.item_id !== 'string') continue;
    // Rows for items since removed from the catalog are ignored.
    const item = ITEMS_BY_ID.get(row.item_id);
    if (!item) continue;
    owned.add(item.id);
    if (row.equipped === true) equipped[item.category] = item.id;
  }
  rememberEquipped(user.id, equipped);
  lastShop = { userId: user.id, state: { record, owned, equipped } };
  return lastShop.state;
}

/** The last shop state fetched this session, so the shop can open at once and refresh behind the scenes. */
let lastShop: { userId: string; state: ShopState } | null = null;

export function cachedShop(): ShopState | null {
  const userId = getCachedUser()?.id;
  return lastShop && lastShop.userId === userId ? lastShop.state : null;
}

const UNIQUE_VIOLATION = '23505';

export async function buyItem(item: ShopItem, currency: Currency): Promise<void> {
  if (isStarter(item)) return;
  const user = await requireUser();
  const price = priceIn(item, currency);
  const record = await fetchMyRecord();
  const balance = currency === 'coins' ? record.coins : record.gems;
  if (balance < price) throw new Error(`You need ${price - balance} more ${currency === 'coins' ? 'coins' : 'diamonds'}.`);

  // The row goes in first so a double tap can't charge twice: the second insert hits the primary key.
  const inserted = await supabase
    .from('player_items')
    .insert({ user_id: user.id, item_id: item.id, category: item.category, currency, price });
  if (inserted.error) {
    if (inserted.error.code === UNIQUE_VIOLATION) throw new Error('You already own this item.');
    failWith(inserted.error);
  }

  try {
    await creditWallet(currency === 'coins' ? -price : 0, currency === 'gems' ? -price : 0);
  } catch (error) {
    // Payment failed, so take the item back rather than give it away.
    await supabase.from('player_items').delete().eq('user_id', user.id).eq('item_id', item.id);
    throw error;
  }
}

/** Equipping a starter item just clears the category, since starters are the fallback. */
export async function equipItem(item: ShopItem): Promise<void> {
  const user = await requireUser();
  const cleared = await supabase
    .from('player_items')
    .update({ equipped: false })
    .eq('user_id', user.id)
    .eq('category', item.category)
    .eq('equipped', true);
  if (cleared.error) failWith(cleared.error);
  if (isStarter(item)) return;

  const set = await supabase.from('player_items').update({ equipped: true }).eq('user_id', user.id).eq('item_id', item.id);
  if (set.error) failWith(set.error);
}

/** What the signed-in player has equipped, shared by every screen that shows skins (the match board, mostly). */
let equippedCache: { userId: string; ids: Record<ShopCategory, string> } | null = null;
let equippedLoading: string | null = null;
const equippedListeners = new Set<() => void>();

function rememberEquipped(userId: string, ids: Record<ShopCategory, string>): void {
  equippedCache = { userId, ids: { ...ids } };
  equippedListeners.forEach((listener) => listener());
}

function subscribeEquipped(listener: () => void): () => void {
  equippedListeners.add(listener);
  return () => equippedListeners.delete(listener);
}

async function loadEquipped(userId: string): Promise<void> {
  if (equippedLoading === userId) return;
  equippedLoading = userId;
  try {
    const { data, error } = await supabase.from('player_items').select('item_id').eq('user_id', userId).eq('equipped', true);
    // Without the table (or offline) the starters stay on, which is what a new player has anyway.
    if (error) return;
    const ids = Object.fromEntries(CATEGORIES.map((category) => [category, starterOf(category)])) as Record<ShopCategory, string>;
    for (const row of data ?? []) {
      const item = isRecord(row) && typeof row.item_id === 'string' ? ITEMS_BY_ID.get(row.item_id) : undefined;
      if (item) ids[item.category] = item.id;
    }
    rememberEquipped(userId, ids);
  } finally {
    equippedLoading = null;
  }
}

function equippedOf<T extends ShopItem>(items: readonly T[], id: string | undefined): T {
  return items.find((item) => item.id === id) ?? items.find(isStarter) ?? items[0];
}

export interface EquippedItems {
  board: BoardItem;
  pawn: PawnItem;
  theme: ThemeItem;
  avatar: AvatarItem;
}

/** The player's equipped skins, starters until they load; the shop keeps this current after each buy or equip. */
export function useEquippedItems(): EquippedItems {
  const cache = useSyncExternalStore(subscribeEquipped, () => equippedCache);
  const userId = getCachedUser()?.id;
  const ids = cache && cache.userId === userId ? cache.ids : null;
  useEffect(() => {
    if (userId && !ids) void loadEquipped(userId);
  }, [userId, ids]);
  return {
    board: equippedOf(BOARDS, ids?.board),
    pawn: equippedOf(PAWNS, ids?.pawn),
    theme: equippedOf(THEMES, ids?.theme),
    avatar: equippedOf(AVATARS, ids?.avatar),
  };
}

// Paid hints during a match. Each hint in the same match costs more than the one before, so a hint
// is a lifeline rather than a way to have the game played for you. The price resets in a new match.
import { creditWallet, fetchMyRecord } from '@/services/player-service';

/** The first hints of a match; after these each one costs HINT_STEP more than the last. */
const HINT_PRICES = [10, 25, 50, 100] as const;
const HINT_STEP = 100;

/** What the next hint costs when `used` hints have already been bought this match. */
export function hintCost(used: number): number {
  const last = HINT_PRICES.length - 1;
  return used <= last ? HINT_PRICES[used] : HINT_PRICES[last] + (used - last) * HINT_STEP;
}

export async function fetchCoinBalance(): Promise<number> {
  return (await fetchMyRecord()).coins;
}

/** Takes `cost` coins from the signed-in player's wallet, or throws if they don't have enough. */
export async function payForHint(cost: number): Promise<void> {
  const coins = await fetchCoinBalance();
  if (coins < cost) throw new Error(`You need ${cost - coins} more coins for this hint.`);
  await creditWallet(-cost, 0);
}

/** Gives the coins back, e.g. when the turn moved on before the paid hint could be shown. */
export async function refundHint(cost: number): Promise<void> {
  await creditWallet(cost, 0);
}

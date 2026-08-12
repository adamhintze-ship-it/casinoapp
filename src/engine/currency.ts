/* ============================================================
   DUAL CURRENCY — the sweepstakes model
   ------------------------------------------------------------
   Two currencies that must never be confused with each other:

   GOLD (GC)   Bought in packages or given away. Play only.
               Never redeemable, never worth anything outside
               the app. This is what the revenue is actually
               made of.

   SWEEPS (SC) Cannot be bought at any price. Arrives free —
               bundled with a Gold purchase, from the daily
               bonus, or by postal request. Redeemable for
               prizes at 1 SC ≈ $1 once it has been played
               through once.

   The separation is what makes the model work: players are
   sold Gold, and Sweeps rides along as a free promotional
   entry. Blurring the two is the single most common dark
   pattern in this category, so everything here is built to
   keep them legible — separate balances, separate bet ladders,
   an explicit mode switch, and a redeemable figure that never
   counts un-played-through Sweeps.
   ============================================================ */

export type Currency = 'GC' | 'SC';

export interface Wallet {
  gc: number;
  /** Total Sweeps held, played through or not. */
  sc: number;
  /** Sweeps still needing to be wagered before the balance can be redeemed. */
  scPlaythrough: number;
}

export const CURRENCY_NAME: Record<Currency, string> = {
  GC: 'Gold Coins',
  SC: 'Sweeps Coins',
};

export const CURRENCY_SHORT: Record<Currency, string> = { GC: 'GC', SC: 'SC' };

/** Gold is a big-number currency; Sweeps tracks dollars. */
export function fmt(currency: Currency, n: number): string {
  return (
    CURRENCY_SHORT[currency] +
    ' ' +
    n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  );
}

export function fmtShort(currency: Currency, n: number): string {
  if (currency === 'SC') return fmt('SC', n);
  return 'GC ' + Math.round(n).toLocaleString('en-US');
}

/* ---------- bet ladders ------------------------------------- */

export const BET_LADDER: Record<Currency, number[]> = {
  GC: [2000, 5000, 10000, 20000, 40000, 60000, 100000],
  SC: [0.2, 0.5, 1, 2, 5, 10, 20],
};

export const DEFAULT_BET: Record<Currency, number> = { GC: 20000, SC: 1 };

/** Live-table chip denominations. */
export const CHIP_LADDER: Record<Currency, number[]> = {
  GC: [5000, 25000, 100000, 500000],
  SC: [1, 5, 20, 100],
};

/* ---------- the store --------------------------------------- */

export interface CoinPack {
  id: string;
  price: number;
  gc: number;
  /** Free Sweeps bundled with the purchase. Never sold. */
  sc: number;
  tag?: 'popular' | 'best';
}

export const PACKS: readonly CoinPack[] = [
  { id: 'p1', price: 4.99, gc: 25_000, sc: 5 },
  { id: 'p2', price: 9.99, gc: 55_000, sc: 10, tag: 'popular' },
  { id: 'p3', price: 19.99, gc: 120_000, sc: 20 },
  { id: 'p4', price: 49.99, gc: 325_000, sc: 50, tag: 'best' },
  { id: 'p5', price: 99.99, gc: 700_000, sc: 100 },
];

/** First purchase multiplies the Gold only — never the Sweeps. */
export const FIRST_PURCHASE_GC_MULT = 3;

export function packGold(pack: CoinPack, firstPurchase: boolean): number {
  return firstPurchase ? pack.gc * FIRST_PURCHASE_GC_MULT : pack.gc;
}

/** Gold per dollar, for the "value" label on each tier. */
export const goldPerDollar = (pack: CoinPack, first: boolean) =>
  packGold(pack, first) / pack.price;

/* ---------- redemption -------------------------------------- */

/** Sweeps must be wagered once before the balance can be redeemed. */
export const PLAYTHROUGH_MULTIPLIER = 1;

/** Minimum redemption, in Sweeps. */
export const MIN_REDEEM = 50;

/** Prize value of one Sweeps Coin, in dollars. */
export const SC_PRIZE_VALUE = 1;

export type RedeemBlock =
  | { ok: true; amount: number }
  | { ok: false; reason: 'playthrough'; remaining: number }
  | { ok: false; reason: 'minimum'; have: number; need: number }
  | { ok: false; reason: 'kyc' };

export function canRedeem(wallet: Wallet, verified: boolean): RedeemBlock {
  if (wallet.scPlaythrough > 0) {
    return { ok: false, reason: 'playthrough', remaining: wallet.scPlaythrough };
  }
  if (wallet.sc < MIN_REDEEM) {
    return { ok: false, reason: 'minimum', have: wallet.sc, need: MIN_REDEEM };
  }
  if (!verified) return { ok: false, reason: 'kyc' };
  return { ok: true, amount: wallet.sc };
}

/** Sweeps that would be redeemable right now, ignoring the minimum. */
export const redeemableNow = (w: Wallet): number => (w.scPlaythrough > 0 ? 0 : w.sc);

/** How far through the playthrough requirement the player is, 0..1. */
export function playthroughProgress(w: Wallet, awarded: number): number {
  if (awarded <= 0) return 1;
  return Math.max(0, Math.min(1, 1 - w.scPlaythrough / awarded));
}

/* ---------- free entry -------------------------------------- */

/**
 * The no-purchase route. A sweepstakes needs a genuinely free
 * path to the redeemable currency or it stops being a
 * sweepstakes, so this is load-bearing, not a courtesy.
 */
export const DAILY_FREE_GC = 10_000;
export const DAILY_FREE_SC = 0.3;

/** Extra Sweeps per consecutive day, capped. */
export const STREAK_SC_STEP = 0.1;
export const STREAK_SC_CAP = 1.5;

export function dailyReward(streakDay: number): { gc: number; sc: number } {
  return {
    gc: DAILY_FREE_GC + Math.min(streakDay, 10) * 2_000,
    sc: Math.min(STREAK_SC_CAP, DAILY_FREE_SC + streakDay * STREAK_SC_STEP),
  };
}

/** Sweeps granted per postal request, per the published terms. */
export const AMOE_SC_PER_REQUEST = 5;
export const AMOE_MAX_PER_DAY = 1;

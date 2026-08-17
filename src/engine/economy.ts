/* ============================================================
   THE ROOM — heat, tiers, loyalty
   ------------------------------------------------------------
   HEAT is the app's signature system. It rises while you play,
   cools while you don't, and drives the entire interface's
   colour temperature, motion tempo and ember density.

   It also drives a real, disclosed loyalty multiplier on points
   and cashback. It never touches game odds — the reel weights,
   the crash curve and the wheel are identical at heat 0 and
   heat 1. Heat changes what the room looks like and what your
   play earns back, not what you are likely to win.
   ============================================================ */

export type Band = 'cold' | 'warm' | 'hot' | 'blazing';

export const BANDS: { id: Band; at: number; label: string; mult: number }[] = [
  { id: 'cold', at: 0, label: 'Cold', mult: 1 },
  { id: 'warm', at: 0.25, label: 'Warm', mult: 1.25 },
  { id: 'hot', at: 0.55, label: 'Hot', mult: 1.6 },
  { id: 'blazing', at: 0.82, label: 'Blazing', mult: 2.2 },
];

export function bandOf(heat: number): (typeof BANDS)[number] {
  let out = BANDS[0]!;
  for (const b of BANDS) if (heat >= b.at) out = b;
  return out;
}

/** Loyalty multiplier at the current heat. Shown in the UI. */
export const heatMult = (heat: number): number => bandOf(heat).mult;

/**
 * Heat gained by resolving a round.
 *
 * Calibrated against a ~1.5s spin cycle and the decay below:
 * roughly 11 rounds to Warm, 24 to Hot, 36 to Blazing. Slower
 * than that and the meter never reads as a live system; faster
 * and it pins at Blazing and stops meaning anything.
 */
export function heatGain(bet: number, win: number, balanceRef: number): number {
  // Stake relative to bankroll, so a $2 spin on $20 counts as
  // much as a $100 spin on $1,000 — heat tracks engagement, not
  // how rich the player is.
  const commitment = Math.min(1, bet / Math.max(1, balanceRef * 0.05));
  const base = 0.03 + commitment * 0.03;
  const winBoost = win > 0 ? Math.min(0.16, (win / Math.max(bet, 0.01)) * 0.012) : 0;
  return base + winBoost;
}

/** Heat lost per second of not playing. Full → cold in ~3 min. */
export const HEAT_DECAY_PER_SEC = 0.0055;

export function decayHeat(heat: number, seconds: number): number {
  return Math.max(0, heat - HEAT_DECAY_PER_SEC * seconds);
}

/* ---------- club tiers -------------------------------------- */

export interface Tier {
  id: string;
  name: string;
  at: number;
  cashback: number;
  perk: string;
}

export const TIERS: readonly Tier[] = [
  { id: 'bronze', name: 'Bronze', at: 0, cashback: 0.004, perk: 'Weekly cashback' },
  { id: 'silver', name: 'Silver', at: 2500, cashback: 0.008, perk: 'Faster withdrawals' },
  { id: 'gold', name: 'Gold', at: 6000, cashback: 0.014, perk: 'Priority support' },
  { id: 'platinum', name: 'Platinum', at: 14000, cashback: 0.022, perk: 'Named host line' },
  { id: 'onyx', name: 'Onyx', at: 32000, cashback: 0.032, perk: 'Private tables' },
];

export function tierOf(points: number): Tier {
  let out = TIERS[0]!;
  for (const t of TIERS) if (points >= t.at) out = t;
  return out;
}

export function nextTier(points: number): Tier | null {
  return TIERS.find((t) => t.at > points) ?? null;
}

export function tierProgress(points: number): number {
  const cur = tierOf(points);
  const nxt = nextTier(points);
  if (!nxt) return 1;
  return (points - cur.at) / (nxt.at - cur.at);
}

/** Points earned per unit wagered, before the heat multiplier. */
export const POINTS_PER_UNIT = 1.2;

export function pointsFor(bet: number, heat: number): number {
  return Math.round(bet * POINTS_PER_UNIT * heatMult(heat));
}

/* ---------- jackpot ----------------------------------------- */

/** Progressive seeded at 1.2M, fed by a slice of every stake. */
export const JACKPOT_CONTRIB = 0.008;

/* ---------- session limits ---------------------------------- */

/**
 * In a sweepstakes app the only control that touches real money
 * is the purchase limit. Gold is bought and has no cash-out
 * value, so once a purchase has cleared the spend cap, gating
 * how fast the player then spins it is theatre — the money is
 * already gone. Sweeps is different: it carries prize value, so
 * it gets a genuine weekly loss cap on top.
 */
export interface Limits {
  /** Real money, USD, per week, in the store. */
  spendWeekly: number;
  /** Net Sweeps lost per week before play is paused. */
  scLossWeekly: number;
  realityCheckMin: number;
  /** epoch ms; play is blocked until then */
  breakUntil: number | null;
}

export const DEFAULT_LIMITS: Limits = {
  spendWeekly: 100,
  scLossWeekly: 100,
  realityCheckMin: 60,
  breakUntil: null,
};

export type LimitBlock =
  | { ok: true }
  | { ok: false; reason: 'break'; until: number }
  | { ok: false; reason: 'loss'; used: number; cap: number }
  | { ok: false; reason: 'spend'; used: number; cap: number }
  | { ok: false; reason: 'funds' };

/**
 * Tightening a limit applies immediately; loosening is held for
 * 24h. That asymmetry is the whole point of a limit — it has to
 * survive the moment you most want to remove it.
 */
export const LOOSEN_DELAY_MS = 24 * 60 * 60 * 1000;

export function canStake(
  bet: number,
  balance: number,
  isSweeps: boolean,
  scLossThisWeek: number,
  limits: Limits,
  now: number,
): LimitBlock {
  if (limits.breakUntil && now < limits.breakUntil) {
    return { ok: false, reason: 'break', until: limits.breakUntil };
  }
  if (isSweeps && scLossThisWeek >= limits.scLossWeekly) {
    return { ok: false, reason: 'loss', used: scLossThisWeek, cap: limits.scLossWeekly };
  }
  if (balance < bet) return { ok: false, reason: 'funds' };
  return { ok: true };
}

export function canSpend(
  usd: number,
  spentThisWeek: number,
  limits: Limits,
  now: number,
): LimitBlock {
  if (limits.breakUntil && now < limits.breakUntil) {
    return { ok: false, reason: 'break', until: limits.breakUntil };
  }
  if (spentThisWeek + usd > limits.spendWeekly) {
    return { ok: false, reason: 'spend', used: spentThisWeek, cap: limits.spendWeekly };
  }
  return { ok: true };
}

export const usd = (n: number): string =>
  '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/* ---------- formatting -------------------------------------- */

export const money = (n: number): string =>
  '$' +
  n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const moneyShort = (n: number): string =>
  '$' + Math.round(n).toLocaleString('en-US');

export const mult = (n: number): string => n.toFixed(2) + '×';

export function duration(ms: number): string {
  const m = Math.floor(ms / 60000);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

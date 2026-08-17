/* ============================================================
   LIGHTNING ROULETTE — European single zero
   37 pockets, house edge 2.70%, RTP 97.30% on every bet type.
   ============================================================ */

import type { Rng } from './rng';

export const POCKETS = 37;

export const RED = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

export type BetKey =
  | 'red'
  | 'black'
  | 'zero'
  | 'low'
  | 'high'
  | 'even'
  | 'odd'
  | 'd1'
  | 'd2'
  | 'd3';

export interface BetDef {
  key: BetKey;
  label: string;
  /** total returned per unit staked on a win, stake included */
  returns: number;
  hits: (n: number) => boolean;
}

export const BETS: readonly BetDef[] = [
  { key: 'red', label: 'Red', returns: 2, hits: (n) => n !== 0 && RED.has(n) },
  { key: 'black', label: 'Black', returns: 2, hits: (n) => n !== 0 && !RED.has(n) },
  { key: 'zero', label: '0', returns: 36, hits: (n) => n === 0 },
  { key: 'low', label: '1–18', returns: 2, hits: (n) => n >= 1 && n <= 18 },
  { key: 'even', label: 'Even', returns: 2, hits: (n) => n !== 0 && n % 2 === 0 },
  { key: 'high', label: '19–36', returns: 2, hits: (n) => n >= 19 && n <= 36 },
  { key: 'odd', label: 'Odd', returns: 2, hits: (n) => n % 2 === 1 },
  { key: 'd1', label: '1st 12', returns: 3, hits: (n) => n >= 1 && n <= 12 },
  { key: 'd2', label: '2nd 12', returns: 3, hits: (n) => n >= 13 && n <= 24 },
  { key: 'd3', label: '3rd 12', returns: 3, hits: (n) => n >= 25 && n <= 36 },
];

const BY_KEY = new Map(BETS.map((b) => [b.key, b]));

export const spinWheel = (rng: Rng): number => Math.floor(rng() * POCKETS);

/** Total returned to the player (stake included on winners). */
export function settle(bets: Partial<Record<BetKey, number>>, n: number): number {
  let out = 0;
  for (const [k, amt] of Object.entries(bets)) {
    if (!amt) continue;
    const def = BY_KEY.get(k as BetKey);
    if (def && def.hits(n)) out += amt * def.returns;
  }
  return out;
}

export function pocketColor(n: number): string {
  if (n === 0) return '#1E5B3E';
  return RED.has(n) ? '#8E1F2B' : '#242028';
}

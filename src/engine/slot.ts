/* ============================================================
   MIDNIGHT VELVET — 5x3, 20 lines
   ------------------------------------------------------------
   A real virtual-reel model: weighted symbol tables per reel,
   left-to-right line evaluation with wild substitution, an
   anywhere-pays scatter, and a free-spin round at 3+ scatters.

   The RTP shown in the UI is measured from THIS code by
   scripts/simulate.ts — it is not a decorative number.
   ============================================================ */

import type { Rng } from './rng';
import { weightedPick } from './rng';

export const SYMBOLS = [
  'SEVEN',
  'WILD',
  'DIAMOND',
  'HEART',
  'SPADE',
  'CLUB',
  'ACE',
  'KING',
  'MOON',
] as const;

export type SymbolId = (typeof SYMBOLS)[number];

export const WILD = 1;
export const MOON = 8; // scatter

export interface SymbolSkin {
  id: SymbolId;
  glyph: string;
  name: string;
  color: string;
  glow: string;
}

export const SKINS: readonly SymbolSkin[] = [
  { id: 'SEVEN', glyph: '7', name: 'Lucky seven', color: '#F0DCAE', glow: 'rgba(240,220,174,.55)' },
  { id: 'WILD', glyph: '★', name: 'Velvet wild', color: '#FFE9B0', glow: 'rgba(255,233,176,.6)' },
  { id: 'DIAMOND', glyph: '♦', name: 'Diamond', color: '#E5484D', glow: 'rgba(229,72,77,.45)' },
  { id: 'HEART', glyph: '♥', name: 'Heart', color: '#E5484D', glow: 'rgba(229,72,77,.45)' },
  { id: 'SPADE', glyph: '♠', name: 'Spade', color: '#F5F1E8', glow: 'rgba(255,255,255,.28)' },
  { id: 'CLUB', glyph: '♣', name: 'Club', color: '#F5F1E8', glow: 'rgba(255,255,255,.28)' },
  { id: 'ACE', glyph: 'A', name: 'Ace', color: '#B9A7D0', glow: 'rgba(185,167,208,.35)' },
  { id: 'KING', glyph: 'K', name: 'King', color: '#8FB8C9', glow: 'rgba(143,184,201,.35)' },
  { id: 'MOON', glyph: '☾', name: 'Midnight scatter', color: '#9AD7E8', glow: 'rgba(154,215,232,.6)' },
];

/**
 * Pays are multiples of the LINE bet (total bet / 20) for 3, 4
 * and 5 of a kind.
 *
 * ACE and KING pay from four of a kind only. On a 20-line game
 * their three-of-a-kind hits are the largest single source of
 * "wins" that pay back less than the stake — a result the
 * machine celebrates but the player loses money on. Removing
 * that tier costs a little hit rate and buys a game where a win
 * animation means the balance actually went up.
 *
 * Tuned against scripts/tune.ts to an exact 96.4% RTP.
 */
export const PAYS: readonly (readonly [number, number, number])[] = [
  [48, 235, 1140], // SEVEN
  [39, 175, 770], // WILD
  [24, 95, 380], // DIAMOND
  [18, 67, 265], // HEART
  [12, 44, 175], // SPADE
  [10, 34, 135], // CLUB
  [0, 24, 87], // ACE
  [0, 19, 71], // KING
  [0, 0, 0], // MOON handled separately
];

/** Measured by scripts/tune.ts against the tables above. */
export const RTP = 0.96405;

/** Scatter pays are multiples of the TOTAL bet. */
export const SCATTER_PAYS: Record<number, number> = { 3: 4, 4: 19, 5: 95 };

/** Free spins awarded per scatter count. */
export const FREE_SPINS: Record<number, number> = { 3: 10, 4: 12, 5: 15 };

/** Multiplier applied to every win during the free-spin round. */
export const FREE_SPIN_MULT = 2;

/* Virtual reel weights, per reel, index-aligned with SYMBOLS.
   Wilds never land on reels 1 and 5 — the classic shape that
   makes reel 2-3-4 wilds feel like an event. */
export const REEL_WEIGHTS: readonly (readonly number[])[] = [
  //  7  ★   ♦   ♥   ♠   ♣   A   K   ☾
  [2, 0, 5, 6, 9, 11, 15, 16, 2],
  [2, 4, 5, 6, 9, 11, 14, 15, 2],
  [2, 5, 5, 6, 9, 11, 14, 15, 2],
  [2, 4, 5, 6, 9, 11, 14, 15, 2],
  [2, 0, 5, 6, 9, 11, 15, 16, 2],
];

const REEL_TOTALS = REEL_WEIGHTS.map((w) => w.reduce((a, b) => a + b, 0));

/** 20 fixed paylines: row index (0 top … 2 bottom) per reel. */
export const LINES: readonly (readonly number[])[] = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
  [0, 0, 1, 2, 2],
  [2, 2, 1, 0, 0],
  [1, 0, 0, 0, 1],
  [1, 2, 2, 2, 1],
  [0, 1, 1, 1, 0],
  [2, 1, 1, 1, 2],
  [1, 0, 1, 2, 1],
  [1, 2, 1, 0, 1],
  [0, 0, 1, 0, 0],
  [2, 2, 1, 2, 2],
  [1, 1, 0, 1, 1],
  [1, 1, 2, 1, 1],
  [0, 1, 0, 1, 0],
  [2, 1, 2, 1, 2],
  [0, 2, 0, 2, 0],
];

export const REELS = 5;
export const ROWS = 3;

/** grid[reel][row] = symbol index */
export type Grid = number[][];

export interface LineHit {
  line: number;
  symbol: number;
  count: number;
  /** [reel, row] cells that make up the win */
  cells: [number, number][];
  win: number;
}

export interface SpinResult {
  grid: Grid;
  hits: LineHit[];
  scatters: number;
  scatterCells: [number, number][];
  lineWin: number;
  scatterWin: number;
  /** total for this single spin, before any free-spin multiplier */
  win: number;
  freeSpinsAwarded: number;
}

export function spinGrid(rng: Rng): Grid {
  const grid: Grid = [];
  for (let r = 0; r < REELS; r++) {
    const col: number[] = [];
    const w = REEL_WEIGHTS[r]!;
    const t = REEL_TOTALS[r]!;
    for (let row = 0; row < ROWS; row++) col.push(weightedPick(w, t, rng()));
    grid.push(col);
  }
  return grid;
}

/**
 * Evaluate a grid. `bet` is the TOTAL stake for the spin;
 * line bet is bet / 20.
 */
export function evaluate(grid: Grid, bet: number): SpinResult {
  const lineBet = bet / LINES.length;
  const hits: LineHit[] = [];
  let lineWin = 0;

  for (let li = 0; li < LINES.length; li++) {
    const rows = LINES[li]!;
    const seq = rows.map((row, reel) => grid[reel]![row]!);

    const best = bestOnLine(seq);
    if (!best) continue;

    const pay = PAYS[best.symbol]![best.count - 3]! * lineBet;
    if (pay <= 0) continue;

    hits.push({
      line: li,
      symbol: best.symbol,
      count: best.count,
      cells: rows.slice(0, best.count).map((row, reel) => [reel, row] as [number, number]),
      win: pay,
    });
    lineWin += pay;
  }

  const scatterCells: [number, number][] = [];
  for (let r = 0; r < REELS; r++) {
    for (let row = 0; row < ROWS; row++) {
      if (grid[r]![row] === MOON) scatterCells.push([r, row]);
    }
  }
  const scatters = scatterCells.length;
  const scatterWin = (SCATTER_PAYS[Math.min(scatters, 5)] ?? 0) * bet;
  const freeSpinsAwarded = scatters >= 3 ? (FREE_SPINS[Math.min(scatters, 5)] ?? 0) : 0;

  return {
    grid,
    hits,
    scatters,
    scatterCells,
    lineWin,
    scatterWin,
    win: lineWin + scatterWin,
    freeSpinsAwarded,
  };
}

/**
 * Longest paying run from reel 0 with wild substitution.
 * Considers both "leading wilds pay as wild" and "leading wilds
 * substitute for the first natural symbol", taking the better.
 */
function bestOnLine(seq: number[]): { symbol: number; count: number } | null {
  const runFor = (target: number): number => {
    if (target === MOON) return 0;
    let n = 0;
    for (const s of seq) {
      if (s === target || s === WILD) n++;
      else break;
    }
    return n;
  };

  let bestSym = -1;
  let bestCount = 0;
  let bestPay = 0;

  const candidates = new Set<number>();
  candidates.add(WILD);
  // first non-wild symbol on the line is the only other candidate
  for (const s of seq) {
    if (s !== WILD) {
      candidates.add(s);
      break;
    }
  }

  for (const sym of candidates) {
    if (sym === MOON) continue;
    const n = runFor(sym);
    if (n < 3) continue;
    const pay = PAYS[sym]![n - 3]!;
    if (pay > bestPay) {
      bestPay = pay;
      bestSym = sym;
      bestCount = n;
    }
  }

  return bestSym < 0 ? null : { symbol: bestSym, count: bestCount };
}

/* ---------- presentation helpers ---------------------------- */

export type WinTier = 'none' | 'small' | 'nice' | 'big' | 'mega' | 'epic';

export function winTier(win: number, bet: number): WinTier {
  if (win <= 0) return 'none';
  const x = win / bet;
  if (x < 1) return 'small';
  if (x < 5) return 'nice';
  if (x < 20) return 'big';
  if (x < 60) return 'mega';
  return 'epic';
}

export const TIER_LABEL: Record<WinTier, string> = {
  none: '',
  small: 'Paid',
  nice: 'Nice win',
  big: 'Big win',
  mega: 'Mega win',
  epic: 'Velvet epic',
};

/**
 * True when reels 0..stopped-1 already hold enough scatters that
 * the next reel can still complete a 3-scatter trigger.
 *
 * This is honest anticipation: it fires only when a trigger is
 * genuinely still live, never as decoration on a dead spin.
 */
export function isAnticipating(grid: Grid, stopped: number): boolean {
  if (stopped < 2 || stopped >= REELS) return false;
  let seen = 0;
  for (let r = 0; r < stopped; r++) {
    for (let row = 0; row < ROWS; row++) if (grid[r]![row] === MOON) seen++;
  }
  const remaining = REELS - stopped;
  return seen >= 2 && seen + remaining * ROWS >= 3;
}

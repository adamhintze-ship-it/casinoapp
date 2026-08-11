/* ============================================================
   EXACT RTP SOLVER
   ------------------------------------------------------------
   Because reel cells are drawn independently, the expected
   return of a payline can be enumerated exactly (9^5 = 59,049
   combinations) instead of sampled, and the scatter count is an
   exact convolution of five binomials. That makes the slot's
   RTP a closed-form number we can solve against a target rather
   than chase with Monte Carlo.

     npx tsx scripts/tune.ts [targetRTP]
   ============================================================ */

import {
  FREE_SPINS,
  FREE_SPIN_MULT,
  LINES,
  MOON,
  PAYS,
  REELS,
  REEL_WEIGHTS,
  ROWS,
  SCATTER_PAYS,
  SYMBOLS,
  WILD,
} from '../src/engine/slot.ts';

const NS = SYMBOLS.length;

const prob = REEL_WEIGHTS.map((w) => {
  const t = w.reduce((a, b) => a + b, 0);
  return w.map((x) => x / t);
});

/** Best paytable multiple on one line, in line-bet units. */
function linePay(seq: number[], pays: readonly (readonly number[])[]): number {
  const run = (target: number) => {
    if (target === MOON) return 0;
    let n = 0;
    for (const s of seq) {
      if (s === target || s === WILD) n++;
      else break;
    }
    return n;
  };

  const cands = new Set<number>([WILD]);
  for (const s of seq) {
    if (s !== WILD) {
      cands.add(s);
      break;
    }
  }

  let best = 0;
  for (const sym of cands) {
    if (sym === MOON) continue;
    const n = run(sym);
    if (n < 3) continue;
    best = Math.max(best, pays[sym]![n - 3]!);
  }
  return best;
}

/** Exact E[paytable multiple] on a single line. */
function expectedLine(pays: readonly (readonly number[])[]): number {
  const seq = [0, 0, 0, 0, 0];
  let ev = 0;

  const walk = (reel: number, p: number) => {
    if (p === 0) return;
    if (reel === REELS) {
      const pay = linePay(seq, pays);
      if (pay > 0) ev += p * pay;
      return;
    }
    const pr = prob[reel]!;
    for (let s = 0; s < NS; s++) {
      if (pr[s] === 0) continue;
      seq[reel] = s;
      walk(reel + 1, p * pr[s]!);
    }
  };

  walk(0, 1);
  return ev;
}

/** Exact distribution of total scatters across the 5x3 grid. */
function scatterDist(): number[] {
  let dist = [1];
  for (let r = 0; r < REELS; r++) {
    const p = prob[r]![MOON]!;
    // Binomial(ROWS, p) for this reel
    const b: number[] = [];
    for (let k = 0; k <= ROWS; k++) {
      const c = k === 0 || k === ROWS ? 1 : ROWS;
      b.push(c * Math.pow(p, k) * Math.pow(1 - p, ROWS - k));
    }
    const next = new Array(dist.length + ROWS).fill(0);
    for (let i = 0; i < dist.length; i++) {
      for (let k = 0; k <= ROWS; k++) next[i + k] += dist[i]! * b[k]!;
    }
    dist = next;
  }
  return dist;
}

export function exactRtp(pays: readonly (readonly number[])[], scatterPays: Record<number, number>) {
  const eLine = expectedLine(pays); // == E[line win]/bet across all 20 lines
  const dist = scatterDist();

  let eScatter = 0;
  let awarded = 0;
  for (let k = 0; k < dist.length; k++) {
    const kk = Math.min(k, 5);
    eScatter += dist[k]! * (scatterPays[kk] ?? 0);
    if (k >= 3) awarded += dist[k]! * (FREE_SPINS[kk] ?? 0);
  }

  const W = eLine + eScatter;
  // Each free spin can retrigger, so total free spins per base
  // spin converges to A/(1-A).
  const chain = awarded / (1 - awarded);
  const rtp = W * (1 + FREE_SPIN_MULT * chain);

  // Probability a line pays at all (any line, any symbol).
  return { eLine, eScatter, W, awarded, chain, rtp, dist };
}

/* A hand-shaped candidate. ACE and KING pay from 4 of a kind
   only: on a 20-line game their 3-of-a-kind hits are the single
   biggest source of "wins" that return less than the stake, and
   a payout that is really a loss is worth removing. */
const CANDIDATE: readonly (readonly number[])[] = [
  [50, 250, 1200], // SEVEN
  [40, 180, 800], // WILD
  [25, 100, 400], // DIAMOND
  [18, 70, 280], // HEART
  [12, 45, 180], // SPADE
  [10, 35, 140], // CLUB
  [0, 25, 90], // ACE
  [0, 20, 75], // KING
  [0, 0, 0], // MOON
];
const CANDIDATE_SCATTER: Record<number, number> = { 3: 4, 4: 20, 5: 100 };

const target = Number(process.argv[2] ?? 0.964);

const cand = exactRtp(CANDIDATE, CANDIDATE_SCATTER);
console.log('\n── candidate paytable ───────────────');
console.log(`  EXACT RTP            ${(cand.rtp * 100).toFixed(3)}%`);
console.log(`  scale to target      ×${(target / cand.rtp).toFixed(4)}`);

/* Search: trim only the 4x and 5x tiers (where nearly all the
   EV sits) in round steps, and report anything that lands
   within a whisker of the target. */
console.log('\n── trim search ──────────────────────');
const step = (x: number) => (x >= 500 ? 10 : x >= 100 ? 5 : x >= 20 ? 1 : 1);
for (let f = 0.985; f <= 1.0005; f += 0.0015) {
  const trial = PAYS.map((p) =>
    p.map((x, i) => {
      if (i === 0 || x === 0) return x;
      const s = step(x);
      return Math.round((x * f) / s) * s;
    }),
  );
  const r = exactRtp(trial, SCATTER_PAYS);
  const hit = Math.abs(r.rtp - target) < 0.0002;
  console.log(
    `  f=${f.toFixed(4)}  RTP ${(r.rtp * 100).toFixed(3)}%  ` +
      `[${trial.map((p) => p.join('/')).slice(0, 3).join('  ')}]${hit ? '  <<<' : ''}`,
  );
  if (hit) {
    console.log('\n  ── winning table ──');
    trial.forEach((p, i) =>
      console.log(`  [${p.map((x) => String(x).padStart(4)).join(', ')}], // ${SYMBOLS[i]}`),
    );
    console.log('');
  }
}

const base = exactRtp(PAYS, SCATTER_PAYS);
console.log('\n── current paytable ─────────────────');
console.log(`  E[line win] / bet    ${base.eLine.toFixed(5)}`);
console.log(`  E[scatter] / bet     ${base.eScatter.toFixed(5)}`);
console.log(`  free spins / spin    ${base.awarded.toFixed(5)}  (1 in ${(1 / (base.dist.slice(3).reduce((a, b) => a + b, 0))).toFixed(0)} trigger)`);
console.log(`  retrigger chain      ${base.chain.toFixed(5)}`);
console.log(`  EXACT RTP            ${(base.rtp * 100).toFixed(3)}%`);

const scale = target / base.rtp;
console.log(`\n  scale to hit ${(target * 100).toFixed(2)}%   ×${scale.toFixed(4)}`);

const scaled = PAYS.map((p) => p.map((x) => Math.round(x * scale)));
const scaledScatter: Record<number, number> = {};
for (const [k, v] of Object.entries(SCATTER_PAYS)) {
  scaledScatter[Number(k)] = Math.round(v * scale * 10) / 10;
}

const after = exactRtp(scaled, scaledScatter);
console.log(`  RTP after rounding   ${(after.rtp * 100).toFixed(3)}%`);
console.log('\n── suggested PAYS ───────────────────');
scaled.forEach((p, i) => {
  console.log(`  [${p.map((x) => String(x).padStart(5)).join(', ')}], // ${SYMBOLS[i]}`);
});
console.log(`  scatter: ${JSON.stringify(scaledScatter)}`);
console.log(`  lines:   ${LINES.length}\n`);

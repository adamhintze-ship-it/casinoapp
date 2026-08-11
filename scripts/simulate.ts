/* ============================================================
   RTP MEASUREMENT
   ------------------------------------------------------------
   Runs the shipped engines over a large sample so the numbers
   printed in the UI are measured, not asserted.

     npm run sim
   ============================================================ */

import { mulberry32 } from '../src/engine/rng.ts';
import {
  evaluate,
  spinGrid,
  FREE_SPIN_MULT,
  LINES,
  SKINS,
  type SpinResult,
} from '../src/engine/slot.ts';
import { crashPoint } from '../src/engine/ascent.ts';
import { BETS, settle, spinWheel } from '../src/engine/roulette.ts';

const SPINS = 20_000_000;
const BET = 1;

function simulateSlot() {
  const rng = mulberry32(0xc0ffee);
  let staked = 0;
  let returned = 0;
  let hits = 0;
  let features = 0;
  let best = 0;

  const tierCount = { small: 0, nice: 0, big: 0, mega: 0, epic: 0 };

  const resolve = (res: SpinResult, mult: number) => {
    returned += res.win * mult;
    if (res.win > 0) hits++;
    const x = (res.win * mult) / BET;
    if (x > best) best = x;
    if (x > 0 && x < 1) tierCount.small++;
    else if (x < 5) tierCount.nice++;
    else if (x < 20) tierCount.big++;
    else if (x < 60) tierCount.mega++;
    else if (x >= 60) tierCount.epic++;
  };

  for (let i = 0; i < SPINS; i++) {
    staked += BET;
    const res = evaluate(spinGrid(rng), BET);
    resolve(res, 1);

    if (res.freeSpinsAwarded > 0) {
      features++;
      // Free spins are not re-staked; wins carry the round multiplier.
      let left = res.freeSpinsAwarded;
      let guard = 0;
      while (left > 0 && guard < 500) {
        left--;
        guard++;
        const fs = evaluate(spinGrid(rng), BET);
        resolve(fs, FREE_SPIN_MULT);
        if (fs.freeSpinsAwarded > 0) left += fs.freeSpinsAwarded; // retrigger
      }
    }
  }

  return {
    rtp: returned / staked,
    hitRate: hits / SPINS,
    featureRate: features / SPINS,
    featureEvery: SPINS / features,
    best,
    tierCount,
  };
}

function simulateCrash(rounds = 2_000_000) {
  // Two reference strategies, both should land near 99%.
  const server = 'velour-sim-server-seed';
  const client = 'velour-sim-client';
  let stakedA = 0;
  let retA = 0;
  let stakedB = 0;
  let retB = 0;
  let instant = 0;
  let sum = 0;

  for (let n = 1; n <= rounds; n++) {
    const c = crashPoint(server, client, n);
    if (c <= 1.0) instant++;
    sum += Math.min(c, 1e6);

    stakedA += 1;
    if (c >= 2) retA += 2;

    stakedB += 1;
    if (c >= 1.5) retB += 1.5;
  }

  return {
    rtpAt2x: retA / stakedA,
    rtpAt1_5x: retB / stakedB,
    instantBustRate: instant / rounds,
    medianish: sum / rounds,
  };
}

function simulateRoulette(rounds = 5_000_000) {
  const rng = mulberry32(0x5eed);
  const out: Record<string, number> = {};
  for (const b of BETS) {
    let staked = 0;
    let ret = 0;
    for (let i = 0; i < rounds / BETS.length; i++) {
      staked += 1;
      ret += settle({ [b.key]: 1 }, spinWheel(rng));
    }
    out[b.key] = ret / staked;
  }
  return out;
}

const pct = (x: number) => (x * 100).toFixed(2) + '%';

console.log('\n── MIDNIGHT VELVET ──────────────────');
console.log(`  lines            ${LINES.length}`);
console.log(`  symbols          ${SKINS.length}`);
console.log(`  sample           ${SPINS.toLocaleString('en-US')} spins`);
const s = simulateSlot();
console.log(`  RTP              ${pct(s.rtp)}`);
console.log(`  hit rate         ${pct(s.hitRate)}`);
console.log(`  feature          1 in ${s.featureEvery.toFixed(0)} spins`);
console.log(`  best single      ${s.best.toFixed(0)}x`);
console.log(`  win tiers        ${JSON.stringify(s.tierCount)}`);

console.log('\n── THE ASCENT ──────────────────────');
const c = simulateCrash();
console.log(`  RTP @ 2.00x      ${pct(c.rtpAt2x)}`);
console.log(`  RTP @ 1.50x      ${pct(c.rtpAt1_5x)}`);
console.log(`  instant bust     ${pct(c.instantBustRate)}`);

console.log('\n── LIGHTNING ROULETTE ─────────────');
const r = simulateRoulette();
for (const [k, v] of Object.entries(r)) {
  console.log(`  ${k.padEnd(16)} ${pct(v)}`);
}
console.log('');

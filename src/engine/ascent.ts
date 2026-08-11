/* ============================================================
   THE ASCENT — provably fair climb
   ------------------------------------------------------------
   A rope climbs; the multiplier rises; you cash out before the
   rope snaps. The snap point for every round is fixed BEFORE
   the round starts and is derived from
   HMAC-SHA256(serverSeed, `${clientSeed}:${nonce}`).

   The SHA-256 of the server seed is shown to the player up
   front, and the seed itself is revealed on rotation, so any
   past round can be recomputed and checked by hand.

   The edge lives entirely in the constant below: the snap curve
   is 99/(1-u), so P(snap >= m) = 99/(100m) and the return is a
   flat 99.00% at every cash-out target. No target is smarter
   than any other, which is the honest version of this game.
   ============================================================ */

import { hmacSha256, sha256 } from './rng';

/** 100 minus the house edge, in percent. 99 → 99.00% RTP. */
export const EDGE_CONSTANT = 99;

/** Deterministic snap point for a round, in multiplier units. */
export function crashPoint(serverSeed: string, clientSeed: string, nonce: number): number {
  const hash = hmacSha256(serverSeed, `${clientSeed}:${nonce}`);

  // 52 bits of the hash → uniform u in [0, 1).
  const h = parseInt(hash.slice(0, 13), 16);
  const u = h / 2 ** 52;

  const raw = Math.floor(EDGE_CONSTANT / (1 - u)) / 100;
  return Math.min(1e6, Math.max(1.0, raw));
}

export interface RoundProof {
  serverSeed: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  crash: number;
}

export function proveRound(
  serverSeed: string,
  clientSeed: string,
  nonce: number,
): RoundProof {
  return {
    serverSeed,
    serverSeedHash: sha256(serverSeed),
    clientSeed,
    nonce,
    crash: crashPoint(serverSeed, clientSeed, nonce),
  };
}

/**
 * Multiplier as a function of elapsed time. Exponential, so the
 * climb accelerates and the decision to hold gets progressively
 * more expensive — the mechanic the whole game rests on.
 */
export const GROWTH = 0.00012;

export function multiplierAt(msElapsed: number): number {
  return Math.max(1, Math.floor(100 * Math.pow(Math.E, GROWTH * msElapsed)) / 100);
}

/** Inverse: how long until the rope reaches a given multiplier. */
export function timeToReach(mult: number): number {
  return Math.log(mult) / GROWTH;
}

/** Colour band for a multiplier chip in the history rail. */
export function multColor(m: number): { bg: string; fg: string } {
  if (m < 1.2) return { bg: 'rgba(229,72,77,.18)', fg: '#E5484D' };
  if (m < 2) return { bg: 'rgba(255,255,255,.06)', fg: 'rgba(245,241,232,.7)' };
  if (m < 5) return { bg: 'rgba(110,208,138,.14)', fg: '#6ED08A' };
  if (m < 20) return { bg: 'rgba(240,220,174,.16)', fg: '#F0DCAE' };
  return { bg: 'rgba(229,72,77,.22)', fg: '#FFD9A0' };
}

/* ---------- ambient table ----------------------------------- */

const HANDLES = [
  'nightporter', 'v_ellis', 'ruby.kane', 'mx_orlov', 'thirteen', 'saint_c',
  'aurelia', 'goldtooth', 'p.mercer', 'quietriot', 'lune', 'cassavetes',
  'no_regrets', 'mrs_vega', 'tallboy', 'oleander', 'k.reyes', 'velvetine',
];

export interface TablePlayer {
  id: number;
  who: string;
  stake: number;
  /** multiplier this player intends to cash at */
  target: number;
  cashedAt: number | null;
}

/**
 * Other players at the table. They are cosmetic ambience, not
 * counterparties — nothing they do changes your snap point,
 * which is already fixed by the seed before the round opens.
 */
export function seedTable(rng: () => number, n = 22): TablePlayer[] {
  const out: TablePlayer[] = [];
  for (let i = 0; i < n; i++) {
    const who = HANDLES[Math.floor(rng() * HANDLES.length)]!;
    const suffix = rng() < 0.35 ? String(Math.floor(rng() * 90) + 10) : '';
    // Most players bail early; a few hold for the moon.
    const roll = rng();
    const target =
      roll < 0.55
        ? 1.15 + rng() * 1.1
        : roll < 0.85
          ? 2.2 + rng() * 3.2
          : 5 + rng() * 45;
    out.push({
      id: i,
      who: who + suffix,
      stake: [2, 5, 10, 20, 25, 50, 100, 250][Math.floor(rng() * 8)]!,
      target: Math.round(target * 100) / 100,
      cashedAt: null,
    });
  }
  return out;
}

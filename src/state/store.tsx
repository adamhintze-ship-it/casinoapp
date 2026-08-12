/* ============================================================
   VELOUR — STORE
   ============================================================ */

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from 'react';
import { sha256, randomHex } from '../engine/rng';
import {
  DEFAULT_LIMITS,
  JACKPOT_CONTRIB,
  bandOf,
  decayHeat,
  heatGain,
  pointsFor,
  tierOf,
} from '../engine/economy';
import {
  DEFAULT_BET,
  PLAYTHROUGH_MULTIPLIER,
  fmt,
  type Currency,
} from '../engine/currency';
import type { Action, Screen, State, Txn } from './types';
import { sfx } from '../juice/audio';
import { haptic } from '../juice/haptics';

const KEY = 'velour.v2';

const seed0 = randomHex(24);

const initial: State = {
  ready: false,
  onboarded: false,
  screen: 'onboard',
  prev: 'lobby',

  wallet: { gc: 280_567, sc: 37.12, scPlaythrough: 12.4 },
  currency: 'GC',
  bets: { ...DEFAULT_BET },
  scAwarded: 49.52,

  points: 7240,
  heat: 0,
  band: 'cold',
  jackpot: 1_284_902,

  freeSpins: 0,
  freeSpinTotal: 0,

  limits: DEFAULT_LIMITS,
  pendingLimits: null,
  spentThisWeek: 0,
  scLossThisWeek: 0,
  netThisSession: 0,

  firstPurchaseUsed: false,
  verified: false,

  sessionStart: Date.now(),
  lastRealityCheck: Date.now(),
  realityCheckDue: false,

  serverSeed: seed0,
  serverSeedHash: sha256(seed0),
  clientSeed: 'velvet-' + randomHex(4),
  nonce: 0,
  prevServerSeed: null,

  streak: 4,
  dailyClaimed: null,
  amoeClaimed: null,
  claimedPerks: [],
  cashbackReady: 88,

  txns: [
    {
      id: 't1',
      kind: 'purchase',
      label: 'Gold pack · 55,000',
      amount: -9.99,
      unit: 'USD',
      at: Date.now() - 86_400_000,
    },
    {
      id: 't2',
      kind: 'redeem',
      label: 'Redeemed to Visa',
      amount: -120,
      unit: 'SC',
      at: Date.now() - 777_600_000,
    },
    {
      id: 't3',
      kind: 'bonus',
      label: 'Daily bonus · night 3',
      amount: 0.6,
      unit: 'SC',
      at: Date.now() - 172_800_000,
    },
  ],
  recentGames: ['midnight-velvet', 'the-ascent', 'lightning-roulette'],

  sound: true,
  haptics: true,

  toast: null,
  toastId: 0,
};

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Balance of the currency currently in play. */
export const activeBalance = (s: State): number =>
  s.currency === 'GC' ? s.wallet.gc : s.wallet.sc;

export const activeBet = (s: State): number => s.bets[s.currency];

function credit(s: State, amount: number): State['wallet'] {
  return s.currency === 'GC'
    ? { ...s.wallet, gc: r2(s.wallet.gc + amount) }
    : { ...s.wallet, sc: r2(s.wallet.sc + amount) };
}

function reducer(s: State, a: Action): State {
  switch (a.t) {
    case 'hydrate':
      return { ...s, ...a.state, ready: true };

    case 'go':
      if (a.screen === s.screen) return s;
      return { ...s, screen: a.screen, prev: s.screen };

    case 'onboarded':
      return { ...s, onboarded: true, screen: 'lobby', prev: 'onboard' };

    case 'currency':
      return a.value === s.currency ? s : { ...s, currency: a.value, freeSpins: 0 };

    case 'bet':
      return { ...s, bets: { ...s.bets, [s.currency]: a.value } };

    case 'stake': {
      const cost = a.free ? 0 : a.amount;
      const sweeps = s.currency === 'SC';
      // Wagering Sweeps burns down the playthrough requirement.
      const wallet = sweeps
        ? {
            ...s.wallet,
            sc: r2(s.wallet.sc - cost),
            scPlaythrough: r2(Math.max(0, s.wallet.scPlaythrough - a.amount)),
          }
        : { ...s.wallet, gc: r2(s.wallet.gc - cost) };

      return {
        ...s,
        wallet,
        points: s.points + pointsFor(sweeps ? a.amount * 100 : a.amount / 200, s.heat),
        jackpot: s.jackpot + (sweeps ? a.amount * 40 : a.amount * JACKPOT_CONTRIB),
        scLossThisWeek: sweeps ? r2(s.scLossThisWeek + cost) : s.scLossThisWeek,
        netThisSession: r2(s.netThisSession - cost),
      };
    }

    case 'settle': {
      if (a.win <= 0) return s;
      const sweeps = s.currency === 'SC';
      return {
        ...s,
        wallet: credit(s, a.win),
        scLossThisWeek: sweeps ? r2(Math.max(0, s.scLossThisWeek - a.win)) : s.scLossThisWeek,
        netThisSession: r2(s.netThisSession + a.win),
      };
    }

    case 'refund':
      return { ...s, wallet: credit(s, a.amount), netThisSession: r2(s.netThisSession + a.amount) };

    case 'heat': {
      const h = Math.max(0, Math.min(1, a.value));
      const band = bandOf(h).id;
      return h === s.heat && band === s.band ? s : { ...s, heat: h, band };
    }

    case 'jackpotTick':
      return { ...s, jackpot: s.jackpot + a.by };

    case 'freeSpins':
      return {
        ...s,
        freeSpins: s.freeSpins + a.add,
        freeSpinTotal: s.freeSpins === 0 ? a.add : s.freeSpinTotal + a.add,
      };

    case 'useFreeSpin': {
      const left = Math.max(0, s.freeSpins - 1);
      return { ...s, freeSpins: left, freeSpinTotal: left === 0 ? 0 : s.freeSpinTotal };
    }

    case 'purchase': {
      const txn: Txn = {
        id: 'p' + Date.now(),
        kind: 'purchase',
        label: `Gold pack · ${a.gc.toLocaleString('en-US')}`,
        amount: -a.usd,
        unit: 'USD',
        at: Date.now(),
      };
      return {
        ...s,
        wallet: {
          gc: r2(s.wallet.gc + a.gc),
          sc: r2(s.wallet.sc + a.sc),
          // Free Sweeps arrive with a playthrough requirement.
          scPlaythrough: r2(s.wallet.scPlaythrough + a.sc * PLAYTHROUGH_MULTIPLIER),
        },
        scAwarded: r2(s.scAwarded + a.sc),
        spentThisWeek: r2(s.spentThisWeek + a.usd),
        firstPurchaseUsed: true,
        txns: [txn, ...s.txns].slice(0, 14),
      };
    }

    case 'redeem': {
      const txn: Txn = {
        id: 'r' + Date.now(),
        kind: 'redeem',
        label: 'Redeemed to Visa ···· 4417',
        amount: -a.sc,
        unit: 'SC',
        at: Date.now(),
      };
      return {
        ...s,
        wallet: { ...s.wallet, sc: r2(s.wallet.sc - a.sc) },
        scAwarded: r2(Math.max(0, s.scAwarded - a.sc)),
        txns: [txn, ...s.txns].slice(0, 14),
      };
    }

    case 'verify':
      return { ...s, verified: true };

    case 'toast':
      return { ...s, toast: a.msg, toastId: s.toastId + 1 };

    case 'clearToast':
      return { ...s, toast: null };

    case 'setLimits':
      return a.immediate
        ? { ...s, limits: a.limits, pendingLimits: null }
        : { ...s, pendingLimits: { limits: a.limits, at: Date.now() } };

    case 'applyPendingLimits':
      return s.pendingLimits ? { ...s, limits: s.pendingLimits.limits, pendingLimits: null } : s;

    case 'takeBreak':
      return {
        ...s,
        limits: { ...s.limits, breakUntil: Date.now() + a.ms },
        screen: 'account',
      };

    case 'realityCheck':
      return { ...s, realityCheckDue: a.due };

    case 'ackReality':
      return { ...s, realityCheckDue: false, lastRealityCheck: Date.now() };

    case 'claimCashback': {
      if (s.cashbackReady <= 0) return s;
      const txn: Txn = {
        id: 'c' + Date.now(),
        kind: 'cashback',
        label: 'Cashback · ' + tierOf(s.points).name,
        amount: s.cashbackReady,
        unit: 'GC',
        at: Date.now(),
      };
      return {
        ...s,
        wallet: { ...s.wallet, gc: r2(s.wallet.gc + s.cashbackReady * 1000) },
        cashbackReady: 0,
        txns: [txn, ...s.txns].slice(0, 14),
      };
    }

    case 'redeemPerk':
      return { ...s, points: s.points - a.cost, claimedPerks: [...s.claimedPerks, a.id] };

    case 'claimDaily': {
      const day = new Date().toDateString();
      if (s.dailyClaimed === day) return s;
      const txn: Txn = {
        id: 'b' + Date.now(),
        kind: 'bonus',
        label: `Daily bonus · night ${s.streak + 1}`,
        amount: a.sc,
        unit: 'SC',
        at: Date.now(),
      };
      return {
        ...s,
        wallet: {
          gc: r2(s.wallet.gc + a.gc),
          sc: r2(s.wallet.sc + a.sc),
          scPlaythrough: r2(s.wallet.scPlaythrough + a.sc * PLAYTHROUGH_MULTIPLIER),
        },
        scAwarded: r2(s.scAwarded + a.sc),
        dailyClaimed: day,
        streak: s.streak + 1,
        txns: [txn, ...s.txns].slice(0, 14),
      };
    }

    case 'claimAmoe': {
      const day = new Date().toDateString();
      if (s.amoeClaimed === day) return s;
      const txn: Txn = {
        id: 'a' + Date.now(),
        kind: 'amoe',
        label: 'Postal request · free entry',
        amount: a.sc,
        unit: 'SC',
        at: Date.now(),
      };
      return {
        ...s,
        wallet: {
          ...s.wallet,
          sc: r2(s.wallet.sc + a.sc),
          scPlaythrough: r2(s.wallet.scPlaythrough + a.sc * PLAYTHROUGH_MULTIPLIER),
        },
        scAwarded: r2(s.scAwarded + a.sc),
        amoeClaimed: day,
        txns: [txn, ...s.txns].slice(0, 14),
      };
    }

    case 'rotateSeed':
      return {
        ...s,
        prevServerSeed: s.serverSeed,
        serverSeed: a.server,
        serverSeedHash: a.hash,
        nonce: 0,
      };

    case 'clientSeed':
      return { ...s, clientSeed: a.value, nonce: 0 };

    case 'nonce':
      return { ...s, nonce: s.nonce + 1 };

    case 'touchGame':
      return {
        ...s,
        recentGames: [a.id, ...s.recentGames.filter((g) => g !== a.id)].slice(0, 8),
      };

    case 'sound':
      return { ...s, sound: a.on };

    case 'haptics':
      return { ...s, haptics: a.on };

    case 'resetSession':
      return {
        ...s,
        sessionStart: Date.now(),
        lastRealityCheck: Date.now(),
        netThisSession: 0,
        realityCheckDue: false,
      };

    default:
      return s;
  }
}

/* ---------- persistence ------------------------------------- */

const PERSIST: (keyof State)[] = [
  'onboarded', 'wallet', 'currency', 'bets', 'scAwarded', 'points', 'jackpot',
  'limits', 'spentThisWeek', 'scLossThisWeek', 'firstPurchaseUsed', 'verified',
  'serverSeed', 'serverSeedHash', 'clientSeed', 'nonce', 'streak', 'dailyClaimed',
  'amoeClaimed', 'claimedPerks', 'cashbackReady', 'txns', 'recentGames', 'sound',
  'haptics', 'freeSpins',
];

function load(): Partial<State> {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<State>;
    const out: Partial<State> = {};
    for (const k of PERSIST) {
      if (parsed[k] !== undefined) (out as Record<string, unknown>)[k] = parsed[k];
    }
    return out;
  } catch {
    return {};
  }
}

function save(s: State): void {
  try {
    const out: Record<string, unknown> = {};
    for (const k of PERSIST) out[k] = s[k];
    localStorage.setItem(KEY, JSON.stringify(out));
  } catch {
    /* private mode / quota — the app works fine without it */
  }
}

/* ---------- context ----------------------------------------- */

interface Api {
  s: State;
  d: React.Dispatch<Action>;
  go(screen: Screen): void;
  toast(msg: string): void;
  /** Balance of the currency in play. */
  bal: number;
  /** Bet size for the currency in play. */
  bet: number;
  /** Format an amount in the currency in play. */
  money(n: number): string;
  setCurrency(c: Currency): void;
  /** Resolve a round: adds heat, fires band-up feedback. */
  bump(bet: number, win: number): void;
}

const Ctx = createContext<Api | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [s, d] = useReducer(reducer, initial);
  const heatRef = useRef(0);
  const lastTick = useRef(Date.now());
  const bandRef = useRef('cold');

  useEffect(() => {
    const saved = load();
    d({ t: 'hydrate', state: { ...saved, screen: saved.onboarded ? 'lobby' : 'onboard' } });
  }, []);

  useEffect(() => {
    if (s.ready) save(s);
  }, [s]);

  useEffect(() => {
    const iv = setInterval(() => {
      const now = Date.now();
      const dt = (now - lastTick.current) / 1000;
      lastTick.current = now;

      const next = decayHeat(heatRef.current, dt);
      if (next !== heatRef.current) {
        heatRef.current = next;
        d({ t: 'heat', value: next });
      }
      d({ t: 'jackpotTick', by: Math.random() * 9 });
    }, 250);
    return () => clearInterval(iv);
  }, []);

  useEffect(() => {
    if (!s.ready) return;
    const iv = setInterval(() => {
      const due = Date.now() - s.lastRealityCheck > s.limits.realityCheckMin * 60000;
      if (due && !s.realityCheckDue) d({ t: 'realityCheck', due: true });
    }, 5000);
    return () => clearInterval(iv);
  }, [s.ready, s.lastRealityCheck, s.limits.realityCheckMin, s.realityCheckDue]);

  useEffect(() => {
    if (!s.pendingLimits) return;
    const wait = s.pendingLimits.at + 24 * 3600 * 1000 - Date.now();
    const to = setTimeout(() => d({ t: 'applyPendingLimits' }), Math.max(0, wait));
    return () => clearTimeout(to);
  }, [s.pendingLimits]);

  useEffect(() => {
    if (!s.toast) return;
    const to = setTimeout(() => d({ t: 'clearToast' }), 2600);
    return () => clearTimeout(to);
  }, [s.toast, s.toastId]);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--heat', s.heat.toFixed(3));
    root.dataset.band = s.band;
    root.dataset.currency = s.currency;
  }, [s.heat, s.band, s.currency]);

  const api = useMemo<Api>(() => {
    const bal = activeBalance(s);
    return {
      s,
      d,
      bal,
      bet: activeBet(s),
      money: (n: number) => fmt(s.currency, n),
      go: (screen) => d({ t: 'go', screen }),
      toast: (msg) => d({ t: 'toast', msg }),
      setCurrency: (c) => {
        if (c === s.currency) return;
        d({ t: 'currency', value: c });
        sfx.chip();
        haptic.tap();
      },
      bump: (bet, win) => {
        // Normalise so Gold's 10,000x larger numbers do not make
        // heat behave differently between the two currencies.
        const norm = s.currency === 'GC' ? bet / 20_000 : bet;
        const normWin = s.currency === 'GC' ? win / 20_000 : win;
        const normBal = s.currency === 'GC' ? bal / 20_000 : bal;
        const gain = heatGain(norm, normWin, normBal);
        const next = Math.min(1, heatRef.current + gain);
        heatRef.current = next;
        d({ t: 'heat', value: next });

        const order = ['cold', 'warm', 'hot', 'blazing'];
        const nb = bandOf(next);
        if (nb.id !== bandRef.current) {
          const rising = order.indexOf(nb.id) > order.indexOf(bandRef.current);
          bandRef.current = nb.id;
          if (rising) {
            sfx.bandUp(order.indexOf(nb.id));
            haptic.band();
            d({ t: 'toast', msg: `${nb.label} · ${nb.mult}× club points` });
          }
        }
      },
    };
  }, [s]);

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useStore(): Api {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore outside StoreProvider');
  return v;
}

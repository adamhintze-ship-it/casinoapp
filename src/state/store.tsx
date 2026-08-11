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
import type { Action, Screen, State, Txn } from './types';
import { sfx } from '../juice/audio';
import { haptic } from '../juice/haptics';

const KEY = 'velour.v1';

const seed0 = randomHex(24);

const initial: State = {
  ready: false,
  onboarded: false,
  screen: 'onboard',
  prev: 'lobby',

  balance: 1286,
  bonusLocked: 140,
  wagered: 2030,
  wagerTarget: 3500,

  bet: 2,
  points: 7240,
  heat: 0,
  band: 'cold',
  jackpot: 1284902,

  freeSpins: 0,
  freeSpinTotal: 0,

  limits: DEFAULT_LIMITS,
  pendingLimits: null,
  depositedThisWeek: 180,
  lossThisWeek: 95,
  netThisSession: 0,

  sessionStart: Date.now(),
  lastRealityCheck: Date.now(),
  realityCheckDue: false,

  serverSeed: seed0,
  serverSeedHash: sha256(seed0),
  clientSeed: 'velvet-' + randomHex(4),
  nonce: 0,
  prevServerSeed: null,

  streak: 4,
  lastPlayDay: '',
  dailyClaimed: null,
  claimedPerks: [],
  cashbackReady: 88,

  txns: [
    { id: 't1', kind: 'deposit', label: 'Deposit · Visa', amount: 100, at: Date.now() - 86400000 },
    { id: 't2', kind: 'withdraw', label: 'Withdrawal · Visa', amount: -420, at: Date.now() - 777600000 },
    { id: 't3', kind: 'cashback', label: 'Cashback · Gold', amount: 14.6, at: Date.now() - 864000000 },
  ],
  recentGames: ['midnight-velvet', 'the-ascent', 'lightning-roulette'],

  sound: true,
  haptics: true,

  toast: null,
  toastId: 0,
};

const round2 = (n: number) => Math.round(n * 100) / 100;

function reducer(s: State, a: Action): State {
  switch (a.t) {
    case 'hydrate':
      return { ...s, ...a.state, ready: true };

    case 'go':
      if (a.screen === s.screen) return s;
      return { ...s, screen: a.screen, prev: s.screen };

    case 'onboarded':
      return { ...s, onboarded: true, screen: 'lobby', prev: 'onboard' };

    case 'bet':
      return { ...s, bet: a.value };

    case 'stake': {
      // A free spin costs nothing but still earns points.
      const cost = a.free ? 0 : a.amount;
      return {
        ...s,
        balance: round2(s.balance - cost),
        points: s.points + pointsFor(a.amount, s.heat),
        wagered: s.wagered + a.amount,
        jackpot: s.jackpot + a.amount * JACKPOT_CONTRIB,
        lossThisWeek: round2(s.lossThisWeek + cost),
        netThisSession: round2(s.netThisSession - cost),
      };
    }

    case 'settle': {
      if (a.win <= 0) return s;
      return {
        ...s,
        balance: round2(s.balance + a.win),
        // Winnings claw back against the weekly loss figure, so
        // the cap tracks net position rather than turnover.
        lossThisWeek: round2(Math.max(0, s.lossThisWeek - a.win)),
        netThisSession: round2(s.netThisSession + a.win),
      };
    }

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

    case 'deposit': {
      const txn: Txn = {
        id: 'd' + Date.now(),
        kind: 'deposit',
        label: 'Deposit · Visa',
        amount: a.amount,
        at: Date.now(),
      };
      return {
        ...s,
        balance: round2(s.balance + a.amount),
        bonusLocked: round2(s.bonusLocked + a.bonus),
        wagerTarget: a.bonus > 0 ? s.wagerTarget + a.bonus * 25 : s.wagerTarget,
        depositedThisWeek: round2(s.depositedThisWeek + a.amount),
        txns: [txn, ...s.txns].slice(0, 12),
      };
    }

    case 'withdraw': {
      const txn: Txn = {
        id: 'w' + Date.now(),
        kind: 'withdraw',
        label: 'Withdrawal · Visa',
        amount: -a.amount,
        at: Date.now(),
      };
      return {
        ...s,
        balance: round2(s.balance - a.amount),
        txns: [txn, ...s.txns].slice(0, 12),
      };
    }

    case 'toast':
      return { ...s, toast: a.msg, toastId: s.toastId + 1 };

    case 'clearToast':
      return { ...s, toast: null };

    case 'setLimits':
      return a.immediate
        ? { ...s, limits: a.limits, pendingLimits: null }
        : { ...s, pendingLimits: { limits: a.limits, at: Date.now() } };

    case 'applyPendingLimits':
      return s.pendingLimits
        ? { ...s, limits: s.pendingLimits.limits, pendingLimits: null }
        : s;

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
        at: Date.now(),
      };
      return {
        ...s,
        balance: round2(s.balance + s.cashbackReady),
        cashbackReady: 0,
        txns: [txn, ...s.txns].slice(0, 12),
      };
    }

    case 'redeemPerk':
      return {
        ...s,
        points: s.points - a.cost,
        claimedPerks: [...s.claimedPerks, a.id],
      };

    case 'claimDaily': {
      const day = new Date().toDateString();
      if (s.dailyClaimed === day) return s;
      const txn: Txn = {
        id: 'b' + Date.now(),
        kind: 'bonus',
        label: `Nightly streak · day ${s.streak + 1}`,
        amount: a.amount,
        at: Date.now(),
      };
      return {
        ...s,
        balance: round2(s.balance + a.amount),
        dailyClaimed: day,
        streak: s.streak + 1,
        txns: [txn, ...s.txns].slice(0, 12),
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
  'onboarded', 'balance', 'bonusLocked', 'wagered', 'wagerTarget', 'bet', 'points',
  'jackpot', 'limits', 'depositedThisWeek', 'lossThisWeek', 'serverSeed',
  'serverSeedHash', 'clientSeed', 'nonce', 'streak', 'dailyClaimed', 'claimedPerks',
  'cashbackReady', 'txns', 'recentGames', 'sound', 'haptics', 'freeSpins',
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
  /** Resolve a round: adds heat, fires band-up feedback. */
  bump(bet: number, win: number): void;
}

const Ctx = createContext<Api | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [s, d] = useReducer(reducer, initial);
  const heatRef = useRef(0);
  const lastTick = useRef(Date.now());
  const bandRef = useRef('cold');

  // hydrate once
  useEffect(() => {
    const saved = load();
    d({ t: 'hydrate', state: { ...saved, screen: saved.onboarded ? 'lobby' : 'onboard' } });
  }, []);

  // persist
  useEffect(() => {
    if (s.ready) save(s);
  }, [s]);

  // heat decay + jackpot drift + reality check, 4Hz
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

  // reality check timer
  useEffect(() => {
    if (!s.ready) return;
    const iv = setInterval(() => {
      const due = Date.now() - s.lastRealityCheck > s.limits.realityCheckMin * 60000;
      if (due && !s.realityCheckDue) d({ t: 'realityCheck', due: true });
    }, 5000);
    return () => clearInterval(iv);
  }, [s.ready, s.lastRealityCheck, s.limits.realityCheckMin, s.realityCheckDue]);

  // pending (loosened) limits become active after the delay
  useEffect(() => {
    if (!s.pendingLimits) return;
    const wait = s.pendingLimits.at + 24 * 3600 * 1000 - Date.now();
    const to = setTimeout(() => d({ t: 'applyPendingLimits' }), Math.max(0, wait));
    return () => clearTimeout(to);
  }, [s.pendingLimits]);

  // auto-dismiss toasts
  useEffect(() => {
    if (!s.toast) return;
    const to = setTimeout(() => d({ t: 'clearToast' }), 2600);
    return () => clearTimeout(to);
  }, [s.toast, s.toastId]);

  // push heat into CSS so the whole app reacts
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--heat', s.heat.toFixed(3));
    root.dataset.band = s.band;
  }, [s.heat, s.band]);

  const api = useMemo<Api>(
    () => ({
      s,
      d,
      go: (screen) => d({ t: 'go', screen }),
      toast: (msg) => d({ t: 'toast', msg }),
      bump: (bet, win) => {
        const gain = heatGain(bet, win, s.balance);
        const next = Math.min(1, heatRef.current + gain);
        heatRef.current = next;
        d({ t: 'heat', value: next });

        const nb = bandOf(next);
        if (nb.id !== bandRef.current) {
          const rising =
            ['cold', 'warm', 'hot', 'blazing'].indexOf(nb.id) >
            ['cold', 'warm', 'hot', 'blazing'].indexOf(bandRef.current);
          bandRef.current = nb.id;
          if (rising) {
            sfx.bandUp(['cold', 'warm', 'hot', 'blazing'].indexOf(nb.id));
            haptic.band();
            d({ t: 'toast', msg: `${nb.label} · ${nb.mult}× club points` });
          }
        }
      },
    }),
    [s],
  );

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useStore(): Api {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore outside StoreProvider');
  return v;
}

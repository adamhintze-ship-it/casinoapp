import type { Limits } from '../engine/economy';

export type Screen =
  | 'onboard'
  | 'lobby'
  | 'browse'
  | 'slot'
  | 'ascent'
  | 'live'
  | 'offers'
  | 'club'
  | 'cashier'
  | 'withdraw'
  | 'account';

export const TAB_SCREENS: Screen[] = ['lobby', 'browse', 'offers', 'club', 'account'];

export interface Txn {
  id: string;
  kind: 'deposit' | 'withdraw' | 'cashback' | 'bonus';
  label: string;
  amount: number;
  at: number;
}

export interface State {
  ready: boolean;
  onboarded: boolean;
  screen: Screen;
  prev: Screen;

  balance: number;
  /** Bonus funds still locked behind wagering. */
  bonusLocked: number;
  wagered: number;
  wagerTarget: number;

  bet: number;
  points: number;
  heat: number;
  band: string;
  jackpot: number;

  freeSpins: number;
  freeSpinTotal: number;

  limits: Limits;
  pendingLimits: { limits: Limits; at: number } | null;
  depositedThisWeek: number;
  lossThisWeek: number;
  netThisSession: number;

  sessionStart: number;
  lastRealityCheck: number;
  realityCheckDue: boolean;

  serverSeed: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  prevServerSeed: string | null;

  streak: number;
  lastPlayDay: string;
  dailyClaimed: string | null;
  claimedPerks: string[];
  cashbackReady: number;

  txns: Txn[];
  recentGames: string[];

  sound: boolean;
  haptics: boolean;

  toast: string | null;
  toastId: number;
}

export type Action =
  | { t: 'hydrate'; state: Partial<State> }
  | { t: 'go'; screen: Screen }
  | { t: 'onboarded' }
  | { t: 'bet'; value: number }
  | { t: 'stake'; amount: number; free?: boolean }
  | { t: 'settle'; win: number; bet: number }
  | { t: 'heat'; value: number }
  | { t: 'jackpotTick'; by: number }
  | { t: 'freeSpins'; add: number }
  | { t: 'useFreeSpin' }
  | { t: 'deposit'; amount: number; bonus: number }
  | { t: 'withdraw'; amount: number }
  | { t: 'toast'; msg: string }
  | { t: 'clearToast' }
  | { t: 'setLimits'; limits: Limits; immediate: boolean }
  | { t: 'applyPendingLimits' }
  | { t: 'takeBreak'; ms: number }
  | { t: 'realityCheck'; due: boolean }
  | { t: 'ackReality' }
  | { t: 'claimCashback' }
  | { t: 'redeemPerk'; id: string; cost: number; label: string }
  | { t: 'claimDaily'; amount: number }
  | { t: 'rotateSeed'; server: string; hash: string }
  | { t: 'clientSeed'; value: string }
  | { t: 'nonce' }
  | { t: 'touchGame'; id: string }
  | { t: 'sound'; on: boolean }
  | { t: 'haptics'; on: boolean }
  | { t: 'resetSession' };

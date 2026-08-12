import type { Limits } from '../engine/economy';
import type { Currency, Wallet } from '../engine/currency';

export type Screen =
  | 'onboard'
  | 'lobby'
  | 'browse'
  | 'slot'
  | 'ascent'
  | 'live'
  | 'offers'
  | 'club'
  | 'store'
  | 'redeem'
  | 'account';

export const TAB_SCREENS: Screen[] = ['lobby', 'browse', 'offers', 'club', 'account'];

export interface Txn {
  id: string;
  kind: 'purchase' | 'redeem' | 'cashback' | 'bonus' | 'amoe';
  label: string;
  /** Signed amount in the currency named by `unit`. */
  amount: number;
  unit: Currency | 'USD';
  at: number;
}

export interface State {
  ready: boolean;
  onboarded: boolean;
  screen: Screen;
  prev: Screen;

  wallet: Wallet;
  currency: Currency;
  /** Bet size is remembered per currency — the ladders differ by 10,000x. */
  bets: Record<Currency, number>;
  /** Total Sweeps ever awarded, for playthrough progress display. */
  scAwarded: number;

  points: number;
  heat: number;
  band: string;
  jackpot: number;

  freeSpins: number;
  freeSpinTotal: number;

  limits: Limits;
  pendingLimits: { limits: Limits; at: number } | null;
  /** Real money spent in the store this week, USD. */
  spentThisWeek: number;
  /** Net Sweeps lost this week — the only wagering with prize value. */
  scLossThisWeek: number;
  netThisSession: number;

  firstPurchaseUsed: boolean;
  verified: boolean;

  sessionStart: number;
  lastRealityCheck: number;
  realityCheckDue: boolean;

  serverSeed: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  prevServerSeed: string | null;

  streak: number;
  dailyClaimed: string | null;
  amoeClaimed: string | null;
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
  | { t: 'currency'; value: Currency }
  | { t: 'bet'; value: number }
  | { t: 'stake'; amount: number; free?: boolean }
  | { t: 'settle'; win: number }
  | { t: 'refund'; amount: number }
  | { t: 'heat'; value: number }
  | { t: 'jackpotTick'; by: number }
  | { t: 'freeSpins'; add: number }
  | { t: 'useFreeSpin' }
  | { t: 'purchase'; packId: string; usd: number; gc: number; sc: number }
  | { t: 'redeem'; sc: number }
  | { t: 'verify' }
  | { t: 'toast'; msg: string }
  | { t: 'clearToast' }
  | { t: 'setLimits'; limits: Limits; immediate: boolean }
  | { t: 'applyPendingLimits' }
  | { t: 'takeBreak'; ms: number }
  | { t: 'realityCheck'; due: boolean }
  | { t: 'ackReality' }
  | { t: 'claimCashback' }
  | { t: 'redeemPerk'; id: string; cost: number }
  | { t: 'claimDaily'; gc: number; sc: number }
  | { t: 'claimAmoe'; sc: number }
  | { t: 'rotateSeed'; server: string; hash: string }
  | { t: 'clientSeed'; value: string }
  | { t: 'nonce' }
  | { t: 'touchGame'; id: string }
  | { t: 'sound'; on: boolean }
  | { t: 'haptics'; on: boolean }
  | { t: 'resetSession' };

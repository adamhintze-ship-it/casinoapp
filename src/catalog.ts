/* ============================================================
   GAME CATALOG
   ------------------------------------------------------------
   Slot skins all run the Midnight Velvet engine, so they share
   its measured 96.4% RTP. That is how real catalogs work — one
   certified maths model, many cabinets — and it means the RTP
   printed on every tile is the number the code actually pays.
   ============================================================ */

import { RTP } from './engine/slot';

export type GameKind = 'slot' | 'crash' | 'live';

export interface Game {
  id: string;
  name: string;
  kind: GameKind;
  mark: string;
  tag: string;
  provider: string;
  rtp: number;
  volatility: 'low' | 'medium' | 'high' | 'extreme';
  bg: string;
  /** live tables only */
  seats?: string;
  limits?: string;
}

const G = (a: string, b: string) => `linear-gradient(150deg,${a},${b})`;

export const GAMES: readonly Game[] = [
  {
    id: 'midnight-velvet',
    name: 'Midnight Velvet',
    kind: 'slot',
    mark: '7',
    tag: 'Signature',
    provider: 'Velour Studio',
    rtp: RTP,
    volatility: 'high',
    bg: G('#4A1526', '#1A0B20'),
  },
  {
    id: 'the-ascent',
    name: 'The Ascent',
    kind: 'crash',
    mark: '↗',
    tag: 'Provably fair',
    provider: 'Velour Studio',
    rtp: 0.99,
    volatility: 'extreme',
    bg: G('#2A0F33', '#0D0715'),
  },
  {
    id: 'lightning-roulette',
    name: 'Lightning Roulette',
    kind: 'live',
    mark: '⊙',
    tag: 'Live',
    provider: 'Velour Live',
    rtp: 0.973,
    volatility: 'medium',
    bg: G('#123A2C', '#07160F'),
    seats: '48 seated',
    limits: '$5 – $2,500',
  },
  {
    id: 'gilded-ember',
    name: 'Gilded Ember',
    kind: 'slot',
    mark: '★',
    tag: 'New',
    provider: 'Nine Lions',
    rtp: RTP,
    volatility: 'high',
    bg: G('#5A3A12', '#1E1408'),
  },
  {
    id: 'obsidian-reels',
    name: 'Obsidian Reels',
    kind: 'slot',
    mark: '♠',
    tag: 'Jackpot',
    provider: 'Aurum',
    rtp: RTP,
    volatility: 'high',
    bg: G('#232232', '#0E0E16'),
  },
  {
    id: 'crimson-court',
    name: 'Crimson Court',
    kind: 'slot',
    mark: '♥',
    tag: 'Hot',
    provider: 'Redstone',
    rtp: RTP,
    volatility: 'medium',
    bg: G('#6A1520', '#20080D'),
  },
  {
    id: 'emerald-vault',
    name: 'Emerald Vault',
    kind: 'slot',
    mark: '♣',
    tag: 'Top',
    provider: 'Nine Lions',
    rtp: RTP,
    volatility: 'low',
    bg: G('#123A2C', '#08170F'),
  },
  {
    id: 'sapphire-nine',
    name: 'Sapphire Nine',
    kind: 'slot',
    mark: '9',
    tag: 'New',
    provider: 'Bluewave',
    rtp: RTP,
    volatility: 'medium',
    bg: G('#16305E', '#080F1E'),
  },
  {
    id: 'royal-ascot',
    name: 'Royal Ascot',
    kind: 'slot',
    mark: 'K',
    tag: 'Hot',
    provider: 'Aurum',
    rtp: RTP,
    volatility: 'high',
    bg: G('#3A2352', '#150C20'),
  },
  {
    id: 'amber-fortune',
    name: 'Amber Fortune',
    kind: 'slot',
    mark: 'A',
    tag: 'Top',
    provider: 'Redstone',
    rtp: RTP,
    volatility: 'medium',
    bg: G('#6B4A10', '#211705'),
  },
  {
    id: 'velour-blackjack',
    name: 'Velour Blackjack',
    kind: 'live',
    mark: '♦',
    tag: 'Live',
    provider: 'Velour Live',
    rtp: 0.995,
    volatility: 'low',
    bg: G('#2A1030', '#0D0715'),
    seats: '6 seats',
    limits: '$25 – $5,000',
  },
  {
    id: 'baccarat-salon',
    name: 'Baccarat Salon',
    kind: 'live',
    mark: '⧫',
    tag: 'Live',
    provider: 'Velour Live',
    rtp: 0.989,
    volatility: 'low',
    bg: G('#4A1526', '#160710'),
    seats: '31 seated',
    limits: '$10 – $10,000',
  },
];

export const byId = (id: string): Game => GAMES.find((g) => g.id === id) ?? GAMES[0]!;

export const LIVE_TABLES = GAMES.filter((g) => g.kind === 'live');

export const FILTERS = ['All', 'Slots', 'Live', 'High RTP', 'New', 'Jackpot'] as const;
export type Filter = (typeof FILTERS)[number];

export function applyFilter(f: Filter): Game[] {
  switch (f) {
    case 'All':
      return [...GAMES];
    case 'Slots':
      return GAMES.filter((g) => g.kind === 'slot');
    case 'Live':
      return GAMES.filter((g) => g.kind === 'live');
    case 'High RTP':
      return GAMES.filter((g) => g.rtp >= 0.965);
    case 'New':
      return GAMES.filter((g) => g.tag === 'New');
    case 'Jackpot':
      return GAMES.filter((g) => g.tag === 'Jackpot' || g.tag === 'Signature');
    default:
      return [...GAMES];
  }
}

/** Where a tile should navigate. */
export const screenFor = (g: Game) =>
  g.kind === 'crash' ? 'ascent' : g.kind === 'live' ? 'live' : 'slot';

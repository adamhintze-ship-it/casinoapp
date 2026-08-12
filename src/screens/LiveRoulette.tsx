/* Lightning Roulette — European single zero, 37 pockets.
   Every bet type returns 97.30%; there is no "better" side of
   the table, which the sheet says out loud. */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useStore } from '../state/store';
import { BETS, pocketColor, settle, spinWheel, type BetKey } from '../engine/roulette';
import { systemRng } from '../engine/rng';
import { canStake } from '../engine/economy';
import { CHIP_LADDER } from '../engine/currency';
import { sfx } from '../juice/audio';
import { haptic } from '../juice/haptics';
import { Odometer } from '../components/bits';
import { CurrencyToggle } from '../components/CurrencyToggle';

type Phase = 'bet' | 'spin' | 'result';

const BET_SECONDS = 15;
const CHIP_SKINS = [
  { bg: 'linear-gradient(180deg,#2B4E8C,#16233F)', fg: '#F5F1E8' },
  { bg: 'linear-gradient(180deg,#1E5B3E,#0F3524)', fg: '#F5F1E8' },
  { bg: 'linear-gradient(180deg,#8E1F2B,#4A0F16)', fg: '#F5F1E8' },
  { bg: 'linear-gradient(180deg,#F0DCAE,#B98C36)', fg: '#1A1008' },
];

/** Chip face: Gold gets k-notation so four digits still fit. */
const chipFace = (v: number, sc: boolean) =>
  sc ? '$' + v : v >= 1000 ? Math.round(v / 1000) + 'k' : String(v);

const GRID: { key: BetKey; h: number; fs: number; bg: string; border?: string }[] = [
  { key: 'red', h: 56, fs: 14, bg: 'linear-gradient(180deg,#8E1F2B,#5C1119)' },
  { key: 'black', h: 56, fs: 14, bg: 'linear-gradient(180deg,#242028,#141118)', border: '1px solid rgba(255,255,255,.1)' },
  { key: 'zero', h: 56, fs: 14, bg: 'linear-gradient(180deg,#1E5B3E,#0F3524)' },
  { key: 'low', h: 46, fs: 13, bg: 'rgba(255,255,255,.05)' },
  { key: 'even', h: 46, fs: 13, bg: 'rgba(255,255,255,.05)' },
  { key: 'high', h: 46, fs: 13, bg: 'rgba(255,255,255,.05)' },
  { key: 'd1', h: 44, fs: 12.5, bg: 'rgba(255,255,255,.04)' },
  { key: 'd2', h: 44, fs: 12.5, bg: 'rgba(255,255,255,.04)' },
  { key: 'd3', h: 44, fs: 12.5, bg: 'rgba(255,255,255,.04)' },
];

const rng = systemRng();
const label = (k: BetKey) => BETS.find((b) => b.key === k)!.label;

const SEATS = [
  'ruby.kane', 'nightporter', 'mx_orlov', 'saint_c', 'aurelia', 'p.mercer',
  'thirteen', 'velvetine', 'k.reyes', 'oleander', 'tallboy', 'lune',
];

/** Other seats at the table. Ambience only — their bets are not
    counterparties to yours and do not touch the wheel. */
function TableActivity({
  phase,
  num,
  scale,
  face,
}: {
  phase: Phase;
  num: number;
  scale: number;
  face: (v: number) => string;
}) {
  const [rows, setRows] = useState<{ who: string; bet: string; amt: number }[]>([]);

  useEffect(() => {
    if (phase !== 'bet') return;
    const iv = setInterval(() => {
      const who = SEATS[Math.floor(rng() * SEATS.length)]!;
      const def = BETS[Math.floor(rng() * BETS.length)]!;
      const amt = [5, 10, 25, 50, 100, 250][Math.floor(rng() * 6)]! * scale;
      setRows((r) => [{ who, bet: def.label, amt }, ...r].slice(0, 3));
    }, 1100);
    return () => clearInterval(iv);
  }, [phase]);

  useEffect(() => {
    if (phase === 'bet') setRows([]);
  }, [phase]);

  return (
    <div style={{ padding: '14px 18px 0', minHeight: 96 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          marginBottom: 8,
          fontSize: 10,
          letterSpacing: '.18em',
          textTransform: 'uppercase',
          color: 'var(--t4)',
        }}
      >
        <span
          style={{
            width: 5,
            height: 5,
            borderRadius: 3,
            background: 'var(--up)',
            animation: 'pulseGlow 2s infinite',
          }}
        />
        At this table
      </div>
      {phase === 'bet' ? (
        rows.map((r, i) => (
          <div
            key={r.who + i + r.amt}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '6px 10px',
              marginBottom: 4,
              borderRadius: 9,
              background: 'var(--fill-1)',
              border: '1px solid var(--line-1)',
              fontSize: 11,
              animation: 'tickUp .3s var(--ease) both',
            }}
          >
            <span style={{ flex: 1, color: 'var(--t2)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {r.who}
            </span>
            <span style={{ color: 'var(--t3)' }}>{r.bet}</span>
            <span className="num" style={{ color: 'var(--accent-hi)', fontWeight: 800 }}>
              {face(r.amt)}
            </span>
          </div>
        ))
      ) : (
        <div style={{ fontSize: 11.5, color: 'var(--t3)', padding: '6px 2px' }}>
          {phase === 'spin' ? 'Wheel in motion — bets locked.' : `Landed on ${num}.`}
        </div>
      )}
    </div>
  );
}

export function LiveRoulette() {
  const { s, d, go, toast, bump, bal, money } = useStore();
  const CHIPS = CHIP_LADDER[s.currency].map((v, i) => ({ v, ...CHIP_SKINS[i]! }));
  const [phase, setPhase] = useState<Phase>('bet');
  const [left, setLeft] = useState(BET_SECONDS);
  const [chip, setChip] = useState(() => CHIP_LADDER[s.currency][1]!);
  const [bets, setBets] = useState<Partial<Record<BetKey, number>>>({});
  const [num, setNum] = useState(32);
  const [payout, setPayout] = useState<number | null>(null);
  const [history, setHistory] = useState<number[]>([32, 15, 4, 0, 27, 11, 33, 8]);

  const timers = useRef<number[]>([]);
  const betsRef = useRef(bets);
  useEffect(() => {
    betsRef.current = bets;
  }, [bets]);
  // Chip denominations differ by 5,000x between the modes.
  useEffect(() => {
    setChip(CHIP_LADDER[s.currency][1]!);
    setBets({});
  }, [s.currency]);

  const clear = () => {
    timers.current.forEach((t) => {
      clearTimeout(t);
      clearInterval(t);
    });
    timers.current = [];
  };
  useEffect(() => clear, []);

  const totalStaked = Object.values(bets).reduce<number>((a, b) => a + (b ?? 0), 0);

  const roll = useCallback(() => {
    setPhase('spin');
    const flicker = window.setInterval(() => {
      setNum(Math.floor(rng() * 37));
      sfx.wheelTick();
    }, 130);
    timers.current.push(flicker);

    timers.current.push(
      window.setTimeout(() => {
        clearInterval(flicker);
        const n = spinWheel(rng);
        const staked = Object.values(betsRef.current).reduce<number>((a, b) => a + (b ?? 0), 0);
        const won = settle(betsRef.current, n);

        setNum(n);
        setPayout(won);
        setPhase('result');
        setHistory((h) => [n, ...h].slice(0, 8));

        if (staked > 0) {
          bump(staked, won);
          if (won > 0) {
            d({ t: 'settle', win: won });
            sfx.win(won > staked * 8 ? 'big' : 'nice');
            haptic.win();
          } else {
            sfx.error();
          }
        }

        timers.current.push(
          window.setTimeout(() => {
            setBets({});
            setPayout(null);
            setLeft(BET_SECONDS);
            setPhase('bet');
          }, 4500),
        );
      }, 2800),
    );
  }, [d, bump]);

  // betting countdown
  useEffect(() => {
    if (phase !== 'bet') return;
    const iv = window.setInterval(() => {
      setLeft((l) => {
        if (l <= 1) {
          clearInterval(iv);
          roll();
          return 0;
        }
        return l - 1;
      });
    }, 1000);
    timers.current.push(iv);
    return () => clearInterval(iv);
  }, [phase, roll]);

  const place = (k: BetKey) => {
    if (phase !== 'bet') return;
    const gate = canStake(
      chip,
      bal,
      s.currency === 'SC',
      s.scLossThisWeek,
      s.limits,
      Date.now(),
    );
    if (!gate.ok) {
      sfx.error();
      haptic.error();
      if (gate.reason === 'funds') {
        toast(`Not enough ${s.currency} for that chip.`);
        go('store');
      } else if (gate.reason === 'loss') {
        toast(`Weekly Sweeps loss limit reached (${money(gate.cap)}).`);
      }
      return;
    }
    d({ t: 'stake', amount: chip });
    setBets((b) => ({ ...b, [k]: (b[k] ?? 0) + chip }));
    sfx.chip();
    haptic.tap();
  };

  const clearBets = () => {
    if (phase !== 'bet' || totalStaked === 0) return;
    d({ t: 'refund', amount: totalStaked });
    setBets({});
    sfx.tap();
  };

  return (
    <div className="live-screen">
      <div className="felt">
        <div style={{ position: 'absolute', top: 58, left: 18, right: 18, display: 'flex', alignItems: 'center', gap: 10, zIndex: 3 }}>
          <button
            className="icon-btn"
            style={{ background: 'rgba(0,0,0,.45)', backdropFilter: 'blur(8px)' }}
            onClick={() => go('lobby')}
            aria-label="Back to floor"
          >
            ‹
          </button>
          <span
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              background: 'rgba(0,0,0,.45)',
              backdropFilter: 'blur(8px)',
              padding: '7px 12px',
              borderRadius: 20,
              fontSize: 11,
              letterSpacing: '.12em',
              textTransform: 'uppercase',
            }}
          >
            <span style={{ width: 6, height: 6, borderRadius: 3, background: 'var(--live)' }} />
            Live
          </span>
          <span style={{ flex: 1 }} />
          <span
            style={{
              background: 'rgba(0,0,0,.45)',
              backdropFilter: 'blur(8px)',
              padding: '7px 12px',
              borderRadius: 20,
              fontSize: 11.5,
            }}
          >
            97.30% RTP
          </span>
        </div>

        <div className="wheel">
          <span className="r1" aria-hidden />
          <span className="r2" aria-hidden />
          <div
            className="pocket"
            style={{
              background: phase === 'spin' ? 'rgba(255,255,255,.05)' : pocketColor(num),
              filter: phase === 'spin' ? 'blur(3px)' : 'none',
            }}
          >
            {num}
          </div>
        </div>

        <div style={{ position: 'absolute', left: 18, bottom: 14, zIndex: 3 }}>
          <div className="serif" style={{ fontSize: 26 }}>
            Lightning Roulette
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--t2)' }}>Dealer Ana · $5 – $2,500</div>
        </div>
      </div>

      <div style={{ padding: '14px 18px 0' }}>
        <CurrencyToggle compact />
      </div>

      <div style={{ padding: '14px 18px 0' }}>
        <div className="hist-row">
          {history.map((n, i) => (
            <span
              key={i}
              className="h"
              style={{ background: pocketColor(n), animationDelay: `${i * 0.05}s` }}
            >
              {n}
            </span>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
          <span className="eyebrow" style={{ fontSize: 11 }}>
            {phase === 'bet' ? 'Place your bets' : phase === 'spin' ? 'No more bets' : 'Round closed'}
          </span>
          {phase === 'result' && payout !== null && (
            <span
              style={{
                fontSize: 12,
                fontWeight: 800,
                color: payout > 0 ? 'var(--up)' : 'var(--t3)',
                animation: 'popIn .4s var(--ease-back) both',
              }}
            >
              {payout > 0 ? `Pays ${money(payout)}` : 'No win this round'}
            </span>
          )}
          <span style={{ flex: 1 }} />
          {phase === 'bet' && totalStaked > 0 && (
            <button onClick={clearBets} style={{ fontSize: 11.5, color: 'var(--t3)' }}>
              Clear
            </button>
          )}
          <span
            className="num"
            style={{ fontSize: 13, fontWeight: 800, color: 'var(--accent)', minWidth: 34, textAlign: 'right' }}
          >
            {phase === 'bet' ? `0:${String(left).padStart(2, '0')}` : '—'}
          </span>
        </div>

        <div className="bet-grid">
          {GRID.map((c) => {
            const stake = bets[c.key];
            return (
              <button
                key={c.key}
                className="bet-cell"
                data-staked={stake ? '1' : '0'}
                disabled={phase !== 'bet'}
                onClick={() => place(c.key)}
                style={{
                  height: c.h,
                  fontSize: c.fs,
                  fontWeight: c.h > 50 ? 700 : 600,
                  background: c.bg,
                  border: c.border ?? 'none',
                  opacity: phase === 'bet' ? 1 : 0.72,
                }}
              >
                {label(c.key)}
                {stake ? <span className="stake">{chipFace(stake, s.currency === 'SC')}</span> : null}
              </button>
            );
          })}
        </div>
      </div>

      <TableActivity
        phase={phase}
        num={num}
        scale={s.currency === 'GC' ? 1000 : 1}
        face={(v) => chipFace(v, s.currency === 'SC')}
      />

      <div style={{ flex: 1, minHeight: 10 }} />

      <div className="chip-stack">
        {CHIPS.map((c, i) => (
          <button
            key={c.v}
            className="casino-chip"
            data-on={chip === c.v ? '1' : '0'}
            style={{ background: c.bg, color: c.fg, animationDelay: `${0.1 + i * 0.06}s` }}
            onClick={() => {
              sfx.tap();
              setChip(c.v);
            }}
          >
            {chipFace(c.v, s.currency === 'SC')}
          </button>
        ))}
        <span style={{ flex: 1 }} />
        <div style={{ textAlign: 'right' }}>
          <div className="eyebrow" style={{ fontSize: 10 }}>
            Total bet
          </div>
          <div className="num" style={{ fontSize: 19, fontWeight: 800 }}>
            {money(totalStaked)}
          </div>
          <div style={{ fontSize: 11, color: 'var(--t3)', marginTop: 2 }}>
            Balance <Odometer value={bal} format={money} />
          </div>
        </div>
      </div>
    </div>
  );
}

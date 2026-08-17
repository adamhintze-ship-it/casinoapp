/* ============================================================
   MIDNIGHT VELVET
   ------------------------------------------------------------
   Presentation notes:
   - The grid is decided the instant you press spin. The reel
     animation reveals a result that already exists; it never
     "decides" anything while it looks like it might.
   - Anticipation (the pulsing reel + rising drone) fires only
     when the already-decided grid still has a live 3-scatter
     trigger. A dead spin never gets a fake near-miss.
   ============================================================ */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../state/store';
import {
  evaluate,
  isAnticipating,
  LINES,
  MOON,
  PAYS,
  ROWS,
  REELS,
  RTP,
  SCATTER_PAYS,
  SKINS,
  spinGrid,
  TIER_LABEL,
  winTier,
  FREE_SPIN_MULT,
  type Grid,
  type SpinResult,
  type WinTier,
} from '../engine/slot';
import { systemRng } from '../engine/rng';
import { canStake, moneyShort } from '../engine/economy';
import { BET_LADDER } from '../engine/currency';
import { sfx } from '../juice/audio';
import { haptic } from '../juice/haptics';
import { CoinBurst, Odometer, Sheet } from '../components/bits';
import { HeatRail } from '../components/HeatRail';
import { CurrencyToggle } from '../components/CurrencyToggle';
import { byId } from '../catalog';

const STOP_AT = [430, 580, 720, 890, 1060];
const ANTICIPATE_EXTRA = 900;

const rng = systemRng();

export function Slot() {
  const { s, d, go, toast, bump, bal, bet: betSize, money } = useStore();
  const BETS = BET_LADDER[s.currency];
  const game = byId(s.recentGames[0] ?? 'midnight-velvet');
  const title = game.kind === 'slot' ? game.name : 'Midnight Velvet';

  const [grid, setGrid] = useState<Grid>(() => spinGrid(rng));
  const [stopped, setStopped] = useState(REELS);
  const [result, setResult] = useState<SpinResult | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [auto, setAuto] = useState(false);
  const [paytableOpen, setPaytableOpen] = useState(false);
  const [shake, setShake] = useState(0);
  const [burst, setBurst] = useState(0);

  const timers = useRef<number[]>([]);
  const autoRef = useRef(false);
  const spinRef = useRef<() => void>(() => {});

  useEffect(() => {
    autoRef.current = auto;
  }, [auto]);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  const inFree = s.freeSpins > 0;
  const tier: WinTier = result ? winTier(result.win, betSize) : 'none';

  const spin = useCallback(() => {
    if (spinning) return;

    const gate = canStake(
      betSize,
      bal,
      s.currency === 'SC',
      s.scLossThisWeek,
      s.limits,
      Date.now(),
    );
    if (!gate.ok) {
      setAuto(false);
      sfx.error();
      haptic.error();
      if (gate.reason === 'funds') {
        toast(`Not enough ${s.currency} for that stake.`);
        go('store');
      } else if (gate.reason === 'loss') {
        toast(`Weekly Sweeps loss limit reached (${money(gate.cap)}). Play is paused.`);
      } else if (gate.reason === 'break') {
        toast('You are on a break.');
      }
      return;
    }

    // Outcome is fixed here, before a single pixel moves.
    const finalGrid = spinGrid(rng);
    const res = evaluate(finalGrid, betSize);
    const mult = inFree ? FREE_SPIN_MULT : 1;
    const payout = res.win * mult;

    if (inFree) d({ t: 'useFreeSpin' });
    d({ t: 'stake', amount: betSize, free: inFree });
    d({ t: 'nonce' });

    setSpinning(true);
    setResult(null);
    setStopped(0);
    sfx.spinLoop();
    haptic.press();

    clearTimers();
    const k = turbo ? 0.45 : 1;

    // Reels blur until each stop lands.
    const blur = window.setInterval(() => setGrid(spinGrid(rng)), 55);
    timers.current.push(blur);

    let drift = 0;
    for (let i = 0; i < REELS; i++) {
      const anticipates = isAnticipating(finalGrid, i);
      if (anticipates) drift += ANTICIPATE_EXTRA;

      const at = STOP_AT[i]! * k + drift;

      timers.current.push(
        window.setTimeout(() => {
          setGrid((g) => {
            const next = g.map((c) => c.slice());
            next[i] = finalGrid[i]!.slice();
            return next;
          });
          setStopped(i + 1);
          sfx.reelStop(i);
          haptic.stop();

          if (isAnticipating(finalGrid, i + 1)) sfx.anticipate();

          if (i === REELS - 1) {
            clearInterval(blur);
            setSpinning(false);
            setGrid(finalGrid);
            setResult(res);
            bump(betSize, payout);

            if (payout > 0) {
              d({ t: 'settle', win: payout });
              const t = winTier(payout, betSize);
              sfx.win(t === 'none' ? 'small' : t);
              if (t === 'epic') {
                haptic.epic();
                setShake((x) => x + 1);
                setBurst((x) => x + 1);
              } else if (t === 'mega' || t === 'big') {
                haptic.bigWin();
                setBurst((x) => x + 1);
              } else {
                haptic.win();
              }
              for (let c = 0; c < Math.min(9, 3 + Math.floor(payout / betSize)); c++) sfx.coin(c);
            }

            if (res.freeSpinsAwarded > 0) {
              d({ t: 'freeSpins', add: res.freeSpinsAwarded });
              sfx.jackpot();
              haptic.epic();
              setShake((x) => x + 1);
              toast(`${res.freeSpinsAwarded} midnight spins at ${FREE_SPIN_MULT}×`);
            }

            if (autoRef.current) {
              timers.current.push(
                window.setTimeout(() => spinRef.current(), payout > 0 ? 1500 : 650),
              );
            }
          }
        }, at),
      );
    }
  }, [
    spinning, betSize, bal, s.currency, s.scLossThisWeek, s.limits,
    inFree, turbo, d, go, toast, bump, money,
  ]);

  useEffect(() => {
    spinRef.current = spin;
  }, [spin]);

  // Highlight cells that are part of a paying line.
  const winCells = useMemo(() => {
    const set = new Set<string>();
    if (!result) return set;
    for (const h of result.hits) for (const [r, row] of h.cells) set.add(`${r}:${row}`);
    if (result.scatters >= 3) for (const [r, row] of result.scatterCells) set.add(`${r}:${row}`);
    return set;
  }, [result]);

  const betIndex = Math.max(0, BETS.indexOf(betSize));
  const stake = inFree ? 0 : betSize;

  return (
    <div className={'slot-screen' + (shake ? ' shake' : '')} key={shake}>
      <header style={{ padding: '58px 18px 10px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <button className="icon-btn" onClick={() => go('lobby')} aria-label="Back to floor">
          ‹
        </button>
        <div style={{ flex: 1, textAlign: 'center' }}>
          <div className="serif" style={{ fontSize: 19, lineHeight: 1.1 }}>
            {title}
          </div>
          <div style={{ fontSize: 10, color: 'var(--t3)', letterSpacing: '.06em' }}>
            RTP {(RTP * 100).toFixed(2)}% · {LINES.length} lines · high volatility
          </div>
        </div>
        <button className="icon-btn" onClick={() => setPaytableOpen(true)} aria-label="Paytable">
          ⋯
        </button>
      </header>

      <div className="jackpot-bar sweep">
        <span className="eyebrow" style={{ position: 'relative' }}>
          Grand
        </span>
        <Odometer className="v" value={s.jackpot} format={moneyShort} />
      </div>

      <div style={{ padding: '12px 18px 0' }}>
        <HeatRail />
      </div>

      <div style={{ padding: '10px 18px 0' }}>
        <CurrencyToggle compact />
      </div>

      {inFree && (
        <div
          style={{
            margin: '12px 18px 0',
            padding: '10px 14px',
            borderRadius: 'var(--r-md)',
            background: 'var(--accent-a14)',
            border: '1px solid var(--accent-a40)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: 12.5,
            fontWeight: 700,
            color: 'var(--accent-hi)',
          }}
        >
          <span>Midnight spins · {FREE_SPIN_MULT}× every win</span>
          <span className="num">{s.freeSpins} left</span>
        </div>
      )}

      <div className="cabinet" data-win={result && result.win > 0 ? '1' : '0'}>
        <div className="reels">
          {grid.map((col, ci) => {
            const isSpinning = spinning && ci >= stopped;
            const anticipating = spinning && ci === stopped && isAnticipating(grid, stopped);
            return (
              <div
                key={ci}
                className="reel"
                data-spin={isSpinning ? '1' : '0'}
                data-anticipate={anticipating ? '1' : '0'}
              >
                <div className="reel-strip">
                  {col.map((sym, ri) => {
                    const skin = SKINS[sym]!;
                    const isWin = winCells.has(`${ci}:${ri}`);
                    const dim = !!result && result.win > 0 && !isWin;
                    return (
                      <div
                        key={ri}
                        className="sym"
                        data-win={isWin ? '1' : '0'}
                        data-dim={dim ? '1' : '0'}
                        data-scatter={!result && sym === MOON ? '1' : '0'}
                        style={{
                          color: skin.color,
                          textShadow: `0 0 18px ${skin.glow}`,
                        }}
                      >
                        {skin.glyph}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
        {burst > 0 && result && result.win > 0 && <CoinBurst key={burst} seed={burst} count={16} />}
      </div>

      <div className="win-readout">
        {result && result.win > 0 ? (
          <>
            {(tier === 'mega' || tier === 'epic') && <span className="rays" aria-hidden />}
            <div className="amt num" key={result.win}>
              +{money(result.win * (inFree ? FREE_SPIN_MULT : 1))}
            </div>
            <div className="tier">
              {TIER_LABEL[tier]}
              {result.hits.length > 0 &&
                ` · ${result.hits.length} line${result.hits.length > 1 ? 's' : ''}`}
              {result.scatters >= 3 && ` · ${result.scatters} scatters`}
            </div>
          </>
        ) : (
          <div className="idle-readout">
            {spinning ? 'Spinning' : result ? 'No win — spin again' : 'Tap spin to play'}
          </div>
        )}
      </div>

      <div style={{ flex: 1, minHeight: 8 }} />

      <div style={{ padding: '0 18px 26px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'var(--fill-2)',
            borderRadius: 'var(--r-md)',
            padding: '12px 16px',
            marginBottom: 14,
          }}
        >
          <div style={{ position: 'relative' }}>
            <div className="eyebrow" style={{ fontSize: 10 }}>
              Balance
            </div>
            <Odometer
              className="num"
              value={bal}
              format={money}
              style={{ fontSize: 19, fontWeight: 800, display: 'block' }}
            />
            {result && result.win > 0 && (
              <div
                key={'fl' + result.win}
                style={{
                  position: 'absolute',
                  left: 0,
                  top: -2,
                  fontSize: 13,
                  fontWeight: 800,
                  color: 'var(--up)',
                  animation: 'flashUp 1.5s ease-out both',
                  pointerEvents: 'none',
                }}
              >
                +{money(result.win * (inFree ? FREE_SPIN_MULT : 1))}
              </div>
            )}
          </div>
          <button
            onClick={() => go('store')}
            style={{
              fontSize: 12,
              fontWeight: 700,
              color: 'var(--accent)',
              border: '1px solid var(--accent-a40)',
              padding: '8px 14px',
              borderRadius: 20,
            }}
          >
            Get coins
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div className="bet-box">
            <div className="eyebrow" style={{ fontSize: 10, marginBottom: 6 }}>
              {inFree ? 'Stake (free)' : 'Bet'}
            </div>
            <div className="row">
              <button
                className="step"
                disabled={inFree}
                onClick={() => {
                  sfx.tap();
                  d({ t: 'bet', value: BETS[Math.max(0, betIndex - 1)]! });
                }}
                aria-label="Lower bet"
              >
                −
              </button>
              <span className="v">{money(stake)}</span>
              <button
                className="step"
                disabled={inFree}
                onClick={() => {
                  sfx.tap();
                  d({ t: 'bet', value: BETS[Math.min(BETS.length - 1, betIndex + 1)]! });
                }}
                aria-label="Raise bet"
              >
                +
              </button>
            </div>
          </div>

          <button className="spin-dial" onClick={spin} disabled={spinning} aria-label="Spin">
            {spinning && <span className="ring" aria-hidden />}
            <span className="cap">{spinning ? '···' : inFree ? 'Free' : 'Spin'}</span>
            <span className="sub">{spinning ? 'holding' : money(stake)}</span>
          </button>
        </div>

        <div className="slot-foot">
          <button data-on={auto ? '1' : '0'} onClick={() => setAuto((a) => !a)}>
            Auto {auto ? 'on' : 'off'}
          </button>
          <button data-on={turbo ? '1' : '0'} onClick={() => setTurbo((t) => !t)}>
            Turbo
          </button>
          <button onClick={() => setPaytableOpen(true)}>Paytable</button>
        </div>
      </div>

      {paytableOpen && <Paytable bet={betSize} money={money} onClose={() => setPaytableOpen(false)} />}
    </div>
  );
}

function Paytable({
  bet,
  money,
  onClose,
}: {
  bet: number;
  money: (n: number) => string;
  onClose: () => void;
}) {
  const lineBet = bet / LINES.length;
  return (
    <Sheet onClose={onClose} label="Paytable">
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <div className="serif" style={{ fontSize: 26 }}>
          Paytable
        </div>
        <div style={{ fontSize: 11, color: 'var(--t3)' }}>
          {money(bet)} total · {money(lineBet)} a line
        </div>
      </div>
      <p style={{ fontSize: 11.5, color: 'var(--t3)', lineHeight: 1.55, margin: '8px 0 16px' }}>
        Wins pay left to right on adjacent reels; only the highest win on a line is paid.{' '}
        <b style={{ color: 'var(--t2)' }}>Ace and King pay from four of a kind</b> — their
        three-of-a-kind hits paid back less than the stake, so they were removed rather than dressed
        up as wins. Measured return to player is {(RTP * 100).toFixed(2)}%.
      </p>

      <div
        style={{
          display: 'flex',
          fontSize: 9.5,
          letterSpacing: '.14em',
          textTransform: 'uppercase',
          color: 'var(--t4)',
          padding: '0 4px 8px',
        }}
      >
        <span style={{ flex: 1 }}>Symbol</span>
        <span style={{ width: 58, textAlign: 'right' }}>3×</span>
        <span style={{ width: 58, textAlign: 'right' }}>4×</span>
        <span style={{ width: 66, textAlign: 'right' }}>5×</span>
      </div>

      {SKINS.map((skin, i) => {
        if (skin.id === 'MOON') return null;
        const p = PAYS[i]!;
        return (
          <div
            key={skin.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              padding: '9px 4px',
              borderTop: '1px solid rgba(255,255,255,.05)',
            }}
          >
            <span
              className="serif"
              style={{ width: 34, fontSize: 26, color: skin.color, textShadow: `0 0 16px ${skin.glow}` }}
            >
              {skin.glyph}
            </span>
            <span style={{ flex: 1, fontSize: 12.5, color: 'var(--t2)' }}>{skin.name}</span>
            {p.map((m, j) => (
              <span
                key={j}
                className="num"
                style={{
                  width: j === 2 ? 66 : 58,
                  textAlign: 'right',
                  fontSize: 13,
                  fontWeight: j === 2 ? 800 : 700,
                  color: m === 0 ? 'var(--t4)' : j === 2 ? 'var(--accent-hi)' : 'var(--t2)',
                }}
              >
                {m === 0 ? '—' : money(m * lineBet)}
              </span>
            ))}
          </div>
        );
      })}

      <div
        style={{
          marginTop: 18,
          padding: 14,
          borderRadius: 'var(--r-md)',
          background: 'var(--fill-1)',
          border: '1px solid var(--line-1)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <span className="serif" style={{ fontSize: 26, color: SKINS[MOON]!.color }}>
            ☾
          </span>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700 }}>Midnight scatter</div>
            <div style={{ fontSize: 11, color: 'var(--t3)' }}>Pays anywhere on the grid</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, fontSize: 12 }}>
          {[3, 4, 5].map((n) => (
            <div
              key={n}
              style={{
                flex: 1,
                padding: '8px 6px',
                borderRadius: 10,
                background: 'var(--fill-2)',
                textAlign: 'center',
              }}
            >
              <div className="num" style={{ fontWeight: 800, color: 'var(--accent-hi)' }}>
                {money(SCATTER_PAYS[n]! * bet)}
              </div>
              <div style={{ fontSize: 10, color: 'var(--t3)', marginTop: 2 }}>{n} scatters</div>
            </div>
          ))}
        </div>
        <div style={{ fontSize: 11, color: 'var(--t3)', marginTop: 10, lineHeight: 1.5 }}>
          Three or more also award midnight spins at {FREE_SPIN_MULT}× — {ROWS} rows across{' '}
          {REELS} reels, roughly once every 110 spins.
        </div>
      </div>

      <button className="btn btn-ghost" style={{ marginTop: 20 }} onClick={onClose}>
        Close
      </button>
    </Sheet>
  );
}

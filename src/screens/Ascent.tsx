/* ============================================================
   THE ASCENT
   ------------------------------------------------------------
   The signature game. A rope climbs a velvet shaft, the
   multiplier rises, and you decide when to let go.

   The snap point is computed from the seed pair the moment the
   round opens — before any bet is placed — and the server seed's
   hash is on screen the whole time. Nothing about your stake,
   your balance or how long you have been playing moves it.
   ============================================================ */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../state/store';
import {
  crashPoint,
  EDGE_CONSTANT,
  multiplierAt,
  multColor,
  seedTable,
  type TablePlayer,
} from '../engine/ascent';
import { randomHex, sha256, systemRng } from '../engine/rng';
import { canStake, mult as fmtMult } from '../engine/economy';
import { BET_LADDER } from '../engine/currency';
import { sfx } from '../juice/audio';
import { haptic } from '../juice/haptics';
import { Odometer, Sheet } from '../components/bits';
import { HeatRail } from '../components/HeatRail';
import { CurrencyToggle } from '../components/CurrencyToggle';

type Phase = 'betting' | 'climbing' | 'busted' | 'cashed';

const BET_WINDOW = 6000;
const HOLD_AFTER = 3200;

const rng = systemRng();

export function Ascent() {
  const { s, d, go, toast, bump, bal, money } = useStore();
  const STAKES = BET_LADDER[s.currency].slice(0, 6);

  const [phase, setPhase] = useState<Phase>('betting');
  const [m, setM] = useState(1);
  const [countdown, setCountdown] = useState(BET_WINDOW);
  const [stake, setStake] = useState(() => BET_LADDER[s.currency][2]!);
  const [placed, setPlaced] = useState(0);
  const [autoTarget, setAutoTarget] = useState<number | null>(null);
  const [history, setHistory] = useState<number[]>([]);
  const [, setTable] = useState<TablePlayer[]>([]);
  const [feed, setFeed] = useState<{ who: string; at: number; won: number }[]>([]);
  const stakeScale = s.currency === 'GC' ? 20_000 : 1;
  const [cashedAt, setCashedAt] = useState<number | null>(null);
  const [fairOpen, setFairOpen] = useState(false);

  const canvas = useRef<HTMLCanvasElement>(null);
  const crashRef = useRef(1);
  const startedAt = useRef(0);
  const raf = useRef(0);
  const timers = useRef<number[]>([]);
  const placedRef = useRef(0);
  const autoRef = useRef<number | null>(null);
  const phaseRef = useRef<Phase>('betting');
  const lastTick = useRef(1);
  const nonceRef = useRef(s.nonce);
  const trail = useRef<{ t: number; m: number }[]>([]);
  const scaleRef = useRef(stakeScale);

  useEffect(() => {
    placedRef.current = placed;
  }, [placed]);
  // The two ladders are 10,000x apart, so a currency switch has
  // to re-seat the stake or it becomes nonsense in the new mode.
  useEffect(() => {
    setStake(BET_LADDER[s.currency][2]!);
    scaleRef.current = stakeScale;
  }, [s.currency, stakeScale]);
  useEffect(() => {
    autoRef.current = autoTarget;
  }, [autoTarget]);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  useEffect(
    () => () => {
      clearTimers();
      cancelAnimationFrame(raf.current);
    },
    [],
  );

  /* ---------- round lifecycle ------------------------------- */

  const openRound = useCallback(() => {
    nonceRef.current += 1;
    crashRef.current = crashPoint(s.serverSeed, s.clientSeed, nonceRef.current);
    trail.current = [];
    setPhase('betting');
    setM(1);
    setCashedAt(null);
    setPlaced(0);
    setCountdown(BET_WINDOW);
    setFeed([]);
    setTable(seedTable(rng));
    lastTick.current = 1;

    const t0 = Date.now();
    const iv = window.setInterval(() => {
      const left = BET_WINDOW - (Date.now() - t0);
      setCountdown(Math.max(0, left));
      if (left <= 0) {
        clearInterval(iv);
        startClimb();
      }
    }, 60);
    timers.current.push(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.serverSeed, s.clientSeed]);

  const settleBust = useCallback(() => {
    setPhase('busted');
    setM(crashRef.current);
    sfx.bust();
    haptic.bust();
    setHistory((h) => [crashRef.current, ...h].slice(0, 14));
    if (placedRef.current > 0) bump(placedRef.current, 0);
    timers.current.push(window.setTimeout(() => openRound(), HOLD_AFTER));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openRound, bump]);

  const doCashout = useCallback(
    (at: number, auto: boolean) => {
      if (placedRef.current <= 0 || phaseRef.current !== 'climbing') return;
      const won = Math.round(placedRef.current * at * 100) / 100;
      d({ t: 'settle', win: won });
      bump(placedRef.current, won);
      setCashedAt(at);
      setPhase('cashed');
      sfx.cashout(at);
      haptic.cashout();
      toast(`${auto ? 'Auto ' : ''}cashed at ${fmtMult(at)} · +${money(won)}`);
      placedRef.current = 0;
      setPlaced(0);
    },
    [d, bump, toast, money],
  );

  const startClimb = useCallback(() => {
    setPhase('climbing');
    startedAt.current = Date.now();
    d({ t: 'nonce' });

    const frame = () => {
      const el = Date.now() - startedAt.current;
      const cur = multiplierAt(el);
      const crash = crashRef.current;

      if (cur >= crash) {
        cancelAnimationFrame(raf.current);
        // A pending auto-cashout at or below the snap still pays.
        const auto = autoRef.current;
        if (auto && auto <= crash && placedRef.current > 0) {
          doCashout(auto, true);
          timers.current.push(window.setTimeout(() => settleBust(), 400));
        } else {
          settleBust();
        }
        return;
      }

      trail.current.push({ t: el, m: cur });
      setM(cur);

      if (cur - lastTick.current >= 0.1) {
        lastTick.current = cur;
        sfx.climb(cur);
      }

      const auto = autoRef.current;
      if (auto && cur >= auto && placedRef.current > 0) doCashout(auto, true);

      setTable((ts) => {
        let changed = false;
        const next = ts.map((p) => {
          if (p.cashedAt === null && cur >= p.target) {
            changed = true;
            return { ...p, cashedAt: p.target };
          }
          return p;
        });
        if (changed) {
          const just = next.filter((p, i) => p.cashedAt !== null && ts[i]!.cashedAt === null);
          if (just.length) {
            setFeed((f) =>
              [
                ...just.map((p) => ({
                  who: p.who,
                  at: p.cashedAt!,
                  won: Math.round(p.stake * scaleRef.current * p.cashedAt! * 100) / 100,
                })),
                ...f,
              ].slice(0, 4),
            );
          }
        }
        return changed ? next : ts;
      });

      raf.current = requestAnimationFrame(frame);
    };
    raf.current = requestAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doCashout, settleBust]);

  useEffect(() => {
    openRound();
    return clearTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- canvas curve ---------------------------------- */

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const r = c.getBoundingClientRect();
    c.width = r.width * dpr;
    c.height = r.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, r.width, r.height);

    const pts = trail.current;
    if (pts.length < 2) return;

    const spanT = Math.max(4000, pts[pts.length - 1]!.t * 1.05);
    const spanM = Math.max(2, pts[pts.length - 1]!.m * 1.1);
    const px = (t: number) => 46 + (t / spanT) * (r.width - 92);
    const py = (mm: number) => r.height - 26 - ((mm - 1) / (spanM - 1)) * (r.height - 96);

    const busted = phase === 'busted';
    const cashed = phase === 'cashed' || cashedAt !== null;
    const stroke = busted ? '#E5484D' : cashed ? '#6ED08A' : 'var(--accent-hi)';

    ctx.beginPath();
    ctx.moveTo(px(pts[0]!.t), py(pts[0]!.m));
    for (const p of pts) ctx.lineTo(px(p.t), py(p.m));

    const head = pts[pts.length - 1]!;

    // glow under the curve
    const grad = ctx.createLinearGradient(0, py(head.m), 0, r.height);
    grad.addColorStop(0, busted ? 'rgba(229,72,77,.34)' : 'rgba(240,220,174,.28)');
    grad.addColorStop(1, 'rgba(240,220,174,0)');
    ctx.save();
    ctx.lineTo(px(head.t), r.height);
    ctx.lineTo(px(pts[0]!.t), r.height);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(px(pts[0]!.t), py(pts[0]!.m));
    for (const p of pts) ctx.lineTo(px(p.t), py(p.m));
    ctx.strokeStyle = busted ? '#E5484D' : cashed ? '#6ED08A' : '#F0DCAE';
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.shadowColor = stroke;
    ctx.shadowBlur = 14;
    ctx.stroke();

    // climber
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(px(head.t), py(head.m), busted ? 4 : 6, 0, Math.PI * 2);
    ctx.fillStyle = busted ? '#E5484D' : cashed ? '#6ED08A' : '#FFF3D6';
    ctx.fill();
  }, [m, phase, cashedAt]);

  /* ---------- actions --------------------------------------- */

  const place = () => {
    const gate = canStake(
      stake,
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
        toast(`Not enough ${s.currency} for that stake.`);
        go('store');
      } else if (gate.reason === 'loss') {
        toast(`Weekly Sweeps loss limit reached (${money(gate.cap)}).`);
      }
      return;
    }
    d({ t: 'stake', amount: stake });
    setPlaced(stake);
    placedRef.current = stake;
    sfx.chip();
    haptic.press();
  };

  const rotate = () => {
    const next = randomHex(24);
    d({ t: 'rotateSeed', server: next, hash: sha256(next) });
    nonceRef.current = 0;
    toast('Seed rotated — the old server seed is now revealed');
  };

  const potential = placed > 0 ? placed * m : 0;
  const state = phase === 'busted' ? 'busted' : cashedAt ? 'cashed' : 'live';

  const btn = useMemo(() => {
    if (phase === 'climbing' && placed > 0)
      return { mode: 'cashout' as const, cap: `Cash out ${money(potential)}`, sub: fmtMult(m) };
    if (phase === 'betting' && placed > 0)
      return { mode: 'wait' as const, cap: `${money(placed)} in`, sub: 'Waiting for the climb' };
    if (phase === 'betting')
      return { mode: 'place' as const, cap: `Climb with ${money(stake)}`, sub: `${(countdown / 1000).toFixed(1)}s` };
    return { mode: 'wait' as const, cap: 'Next climb', sub: 'Bets open shortly' };
  }, [phase, placed, potential, m, stake, countdown]);

  return (
    <div className="ascent-screen">
      <header style={{ padding: '58px 16px 10px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <button className="icon-btn" onClick={() => go('lobby')} aria-label="Back to floor">
          ‹
        </button>
        <div style={{ flex: 1, textAlign: 'center' }}>
          <div className="serif" style={{ fontSize: 19, lineHeight: 1.1 }}>
            The Ascent
          </div>
          <div style={{ fontSize: 10, color: 'var(--t3)', letterSpacing: '.06em' }}>
            {EDGE_CONSTANT}.00% RTP at every target · provably fair
          </div>
        </div>
        <button className="icon-btn" onClick={() => setFairOpen(true)} aria-label="Fairness">
          ⚿
        </button>
      </header>

      <div style={{ padding: '0 16px 10px' }}>
        <HeatRail compact />
      </div>

      <div style={{ padding: '0 16px 12px' }}>
        <CurrencyToggle compact />
      </div>

      <div className="shaft" data-run={phase === 'climbing' ? '1' : '0'}>
        <span className="drape l" aria-hidden />
        <span className="drape r" aria-hidden />
        <span className="rope" aria-hidden />
        <canvas ref={canvas} className="ascent-canvas" aria-hidden />

        <div className="ascent-mult" data-state={state}>
          <div className="x">{phase === 'betting' ? (countdown / 1000).toFixed(1) : fmtMult(m)}</div>
          <div className="cap">
            {phase === 'betting'
              ? 'Bets open'
              : phase === 'busted'
                ? 'Rope snapped'
                : cashedAt
                  ? `Cashed at ${fmtMult(cashedAt)}`
                  : placed > 0
                    ? `Holding ${money(potential)}`
                    : 'Climbing'}
          </div>
        </div>

        {feed.length > 0 && (
          <div className="cashout-feed">
            {feed.map((f, i) => (
              <div className="fr" key={f.who + f.at + i}>
                <span className="who">{f.who}</span>
                <span className="at">{fmtMult(f.at)}</span>
                <span className="won">+{money(f.won)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="ascent-history">
        {history.map((h, i) => {
          const c = multColor(h);
          return (
            <span key={i} className="h" style={{ background: c.bg, color: c.fg }}>
              {fmtMult(h)}
            </span>
          );
        })}
        {history.length === 0 && (
          <span style={{ fontSize: 11, color: 'var(--t4)' }}>Past climbs appear here</span>
        )}
      </div>

      <div style={{ padding: '14px 16px 26px' }}>
        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          {STAKES.map((v) => (
            <button
              key={v}
              className="chip"
              data-on={stake === v ? '1' : '0'}
              style={{ flex: 1, textAlign: 'center', justifyContent: 'center' }}
              disabled={placed > 0}
              onClick={() => {
                sfx.tap();
                setStake(v);
              }}
            >
              {money(v).replace(/\.00$/, '')}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 12, alignItems: 'center' }}>
          <span style={{ fontSize: 11, color: 'var(--t3)', flex: 'none' }}>Auto out</span>
          {[null, 1.5, 2, 5, 20].map((v) => (
            <button
              key={String(v)}
              className="chip"
              data-on={autoTarget === v ? '1' : '0'}
              style={{ flex: 1, textAlign: 'center', justifyContent: 'center', padding: '7px 6px' }}
              onClick={() => {
                sfx.tap();
                setAutoTarget(v);
              }}
            >
              {v === null ? 'Off' : fmtMult(v)}
            </button>
          ))}
        </div>

        <button
          className="cashout-btn"
          data-mode={btn.mode}
          style={{ width: '100%' }}
          disabled={btn.mode === 'wait'}
          onClick={() => {
            if (btn.mode === 'place') place();
            else if (btn.mode === 'cashout') doCashout(m, false);
          }}
        >
          <span>{btn.cap}</span>
          <span className="sub">{btn.sub}</span>
        </button>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            marginTop: 14,
            fontSize: 11.5,
            color: 'var(--t3)',
          }}
        >
          <span>
            Balance{' '}
            <Odometer value={bal} format={money} style={{ color: 'var(--t1)', fontWeight: 700 }} />
          </span>
          <button onClick={() => setFairOpen(true)} style={{ color: 'var(--accent)' }}>
            Verify this round
          </button>
        </div>
      </div>

      {fairOpen && (
        <Fairness
          serverSeedHash={s.serverSeedHash}
          clientSeed={s.clientSeed}
          prevServerSeed={s.prevServerSeed}
          nonce={nonceRef.current}
          onRotate={rotate}
          onClientSeed={(v) => {
            d({ t: 'clientSeed', value: v });
            nonceRef.current = 0;
          }}
          onClose={() => setFairOpen(false)}
        />
      )}
    </div>
  );
}

/* ---------- fairness panel ---------------------------------- */

function Fairness({
  serverSeedHash,
  clientSeed,
  prevServerSeed,
  nonce,
  onRotate,
  onClientSeed,
  onClose,
}: {
  serverSeedHash: string;
  clientSeed: string;
  prevServerSeed: string | null;
  nonce: number;
  onRotate: () => void;
  onClientSeed: (v: string) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(clientSeed);

  const replay = useMemo(() => {
    if (!prevServerSeed) return [];
    return Array.from({ length: 6 }, (_, i) => ({
      n: i + 1,
      crash: crashPoint(prevServerSeed, clientSeed, i + 1),
    }));
  }, [prevServerSeed, clientSeed]);

  const mono: React.CSSProperties = {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    fontSize: 10.5,
    wordBreak: 'break-all',
    color: 'var(--t2)',
    lineHeight: 1.5,
  };

  return (
    <Sheet onClose={onClose} label="Provable fairness">
      <div className="serif" style={{ fontSize: 26, marginBottom: 6 }}>
        Provable fairness
      </div>
      <p style={{ fontSize: 12, color: 'var(--t3)', lineHeight: 1.55, marginTop: 0 }}>
        Each round's snap point is <code>HMAC-SHA256(serverSeed, clientSeed:nonce)</code>, mapped
        through <code>{EDGE_CONSTANT}/(1−u)</code>. The server seed is committed by hash before you
        bet and revealed when you rotate it, so every past round can be recomputed by hand.
      </p>

      <div className="card" style={{ marginBottom: 10 }}>
        <div className="eyebrow" style={{ marginBottom: 6 }}>
          Server seed hash (committed)
        </div>
        <div style={mono}>{serverSeedHash}</div>
      </div>

      <div className="card" style={{ marginBottom: 10 }}>
        <div className="eyebrow" style={{ marginBottom: 8 }}>
          Your client seed
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            spellCheck={false}
            style={{
              flex: 1,
              background: 'var(--fill-2)',
              border: '1px solid var(--line-1)',
              borderRadius: 10,
              padding: '10px 12px',
              color: 'var(--t1)',
              fontFamily: 'ui-monospace, monospace',
              fontSize: 12,
            }}
          />
          <button
            className="chip"
            data-on="1"
            onClick={() => onClientSeed(draft.trim() || clientSeed)}
          >
            Set
          </button>
        </div>
        <div style={{ fontSize: 11, color: 'var(--t3)', marginTop: 8 }}>
          Current nonce {nonce}. Changing the seed resets it to zero.
        </div>
      </div>

      {prevServerSeed ? (
        <div className="card" style={{ marginBottom: 10 }}>
          <div className="eyebrow" style={{ marginBottom: 6 }}>
            Revealed previous seed
          </div>
          <div style={{ ...mono, marginBottom: 10 }}>{prevServerSeed}</div>
          <div className="eyebrow" style={{ marginBottom: 6 }}>
            Recomputed rounds
          </div>
          {replay.map((r) => (
            <div
              key={r.n}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 12,
                padding: '5px 0',
                borderBottom: '1px solid rgba(255,255,255,.05)',
              }}
            >
              <span style={{ color: 'var(--t3)' }}>nonce {r.n}</span>
              <span className="num" style={{ color: multColor(r.crash).fg, fontWeight: 700 }}>
                {fmtMult(r.crash)}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="card" style={{ marginBottom: 10, fontSize: 12, color: 'var(--t3)' }}>
          Rotate the seed to reveal the current server seed and check the rounds you just played.
        </div>
      )}

      <button className="btn btn-ghost" onClick={onRotate} style={{ marginBottom: 10 }}>
        Rotate &amp; reveal server seed
      </button>
      <button className="btn btn-quiet" onClick={onClose}>
        Close
      </button>

      <p style={{ fontSize: 11, color: 'var(--t4)', lineHeight: 1.55, marginBottom: 0 }}>
        Expected return is a flat {EDGE_CONSTANT}.00% at every cash-out target — holding for 50× is
        no better or worse a strategy than taking 1.5×, just louder.
      </p>
    </Sheet>
  );
}

import { useState } from 'react';
import { useStore } from '../state/store';
import { duration, tierOf, usd, type Limits } from '../engine/economy';
import { fmt } from '../engine/currency';
import { CurrencyToggle } from '../components/CurrencyToggle';
import { Odometer, Row, Sheet } from '../components/bits';
import { sfx } from '../juice/audio';
import { haptic } from '../juice/haptics';

const SPEND_STEPS = [10, 25, 50, 100, 250, 500];
const LOSS_STEPS = [10, 25, 50, 100, 250, 500];
const CHECK_STEPS = [15, 30, 60, 120];

type Editing = 'spend' | 'loss' | 'check' | null;

export function Account() {
  const { s, d, go, toast, money, bal } = useStore();
  const [editing, setEditing] = useState<Editing>(null);
  const [breakOpen, setBreakOpen] = useState(false);
  const tier = tierOf(s.points);

  const applyLimit = (next: Limits, tightening: boolean) => {
    d({ t: 'setLimits', limits: next, immediate: tightening });
    sfx.press();
    haptic.tap();
    toast(
      tightening
        ? 'Tighter limit applied now'
        : 'Looser limit scheduled — it takes effect in 24 hours',
    );
    setEditing(null);
  };

  return (
    <div className="page">
      <header className="appbar flat">
        <div className="screen-title">Account</div>
      </header>

      <div style={{ padding: '4px 20px 0' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '4px 0 20px' }}>
          <div className="avatar" style={{ width: 56, height: 56, fontSize: 24 }}>
            MA
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 17, fontWeight: 700 }}>Marcus Arden</div>
            <div style={{ fontSize: 12, color: 'var(--t3)' }}>
              {tier.name} · verified · ID 88214
            </div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
          <button className="card" style={{ textAlign: 'left' }} onClick={() => go('store')}>
            <div style={{ fontSize: 11, color: 'var(--t3)', marginBottom: 5 }}>
              Balance · {s.currency}
            </div>
            <Odometer
              className="num"
              value={bal}
              format={money}
              style={{ fontSize: 20, fontWeight: 800 }}
            />
          </button>
          <div className="card">
            <div style={{ fontSize: 11, color: 'var(--t3)', marginBottom: 5 }}>Session</div>
            <div className="num" style={{ fontSize: 20, fontWeight: 800 }}>
              {duration(Date.now() - s.sessionStart)}
            </div>
          </div>
        </div>

        <div
          className="card"
          style={{
            marginBottom: 22,
            background: s.netThisSession >= 0 ? 'rgba(110,208,138,.07)' : 'rgba(229,72,77,.07)',
            borderColor: s.netThisSession >= 0 ? 'rgba(110,208,138,.2)' : 'rgba(229,72,77,.2)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>Net this session</span>
            <span
              className="num"
              style={{
                fontSize: 20,
                fontWeight: 800,
                color: s.netThisSession >= 0 ? 'var(--up)' : 'var(--down)',
              }}
            >
              {s.netThisSession >= 0 ? '+' : '−'}
              {money(Math.abs(s.netThisSession))}
            </span>
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--t3)', marginTop: 6, lineHeight: 1.5 }}>
            The real number, shown without decoration. Wins and losses both count.
          </div>
        </div>

        <div style={{ marginBottom: 22 }}>
          <div className="eyebrow" style={{ marginBottom: 10 }}>
            Coin mode
          </div>
          <CurrencyToggle />
        </div>

        <div className="eyebrow" style={{ marginBottom: 10 }}>
          Play limits
        </div>
        <div className="list" style={{ marginBottom: 12 }}>
          <Row
            title="Weekly spend limit"
            sub={`Real money in the store · ${usd(s.spentThisWeek)} used`}
            right={<Val>{usd(s.limits.spendWeekly)}</Val>}
            onClick={() => setEditing('spend')}
          />
          <Row
            title="Weekly Sweeps loss limit"
            sub={`${fmt('SC', s.scLossThisWeek)} used · Sweeps play pauses at the cap`}
            right={<Val>{fmt('SC', s.limits.scLossWeekly)}</Val>}
            onClick={() => setEditing('loss')}
          />
          <Row
            title="Reality check"
            sub="Full-screen session summary"
            right={<Val>{s.limits.realityCheckMin} min</Val>}
            onClick={() => setEditing('check')}
          />
        </div>

        {s.pendingLimits && (
          <div
            className="card"
            style={{ marginBottom: 22, borderColor: 'var(--accent-a40)', fontSize: 11.5, color: 'var(--t2)' }}
          >
            A looser limit is scheduled and will apply 24 hours after you set it. Until then the
            tighter figure stands.{' '}
            <button
              style={{ color: 'var(--accent)', fontWeight: 700 }}
              onClick={() => {
                d({ t: 'setLimits', limits: s.limits, immediate: true });
                toast('Scheduled change cancelled');
              }}
            >
              Cancel it
            </button>
          </div>
        )}

        <div className="eyebrow" style={{ marginBottom: 10 }}>
          General
        </div>
        <div className="list" style={{ marginBottom: 22 }}>
          <Row title="Coin store" sub="Gold packs" right={<Chev />} onClick={() => go('store')} />
          <Row
            title="Sweeps & redemption"
            sub={s.verified ? 'Verified' : 'Verification needed to redeem'}
            right={<Chev />}
            onClick={() => go('redeem')}
          />
          <Row
            title="Sound"
            sub="Synthesised in-app, no downloads"
            right={<Toggle on={s.sound} />}
            onClick={() => {
              d({ t: 'sound', on: !s.sound });
              if (!s.sound) sfx.tap();
            }}
          />
          <Row
            title="Haptics"
            right={<Toggle on={s.haptics} />}
            onClick={() => {
              d({ t: 'haptics', on: !s.haptics });
              haptic.tap();
            }}
          />
          <Row title="Verification" sub="Complete" right={<Val>Done</Val>} />
        </div>

        <div className="eyebrow" style={{ marginBottom: 10 }}>
          Take control
        </div>
        <div className="list">
          <Row
            title="Take a break"
            sub="Locks the app for a fixed period"
            right={<Chev />}
            onClick={() => setBreakOpen(true)}
          />
          <Row
            title="Self-exclusion"
            sub="Six months minimum, cannot be undone"
            right={<Chev />}
            onClick={() => toast('A support agent will call you within the hour')}
          />
          <Row
            title="Reset this demo"
            sub="Clears the saved wallet and history"
            right={<Chev />}
            onClick={() => {
              localStorage.removeItem('velour.v2');
              location.reload();
            }}
          />
        </div>

        <div
          style={{
            textAlign: 'center',
            fontSize: 10.5,
            color: 'var(--t4)',
            padding: '22px 10px 0',
            lineHeight: 1.7,
          }}
        >
          <span className="sim-badge">Simulation · no payments</span>
          <br />
          <br />
          Velour is a design prototype. No real money is accepted, held or paid out, and no prize is
          ever actually redeemed. The game maths is real and measurable — see{' '}
          <code>scripts/tune.ts</code> — but the store is not connected to a payment processor.
          <br />
          <br />
          Gold Coins are for play only and have no prize value. Sweeps Coins are never for sale and
          can always be obtained free.
          <br />
          <br />
          Gambling can be addictive. If it stops being fun, stop.
        </div>
      </div>

      {editing && (
        <LimitSheet
          kind={editing}
          limits={s.limits}
          onClose={() => setEditing(null)}
          onApply={applyLimit}
        />
      )}

      {breakOpen && (
        <Sheet onClose={() => setBreakOpen(false)} label="Take a break">
          <div className="serif" style={{ fontSize: 26, marginBottom: 6 }}>
            Take a break
          </div>
          <p style={{ fontSize: 12.5, color: 'var(--t3)', lineHeight: 1.55, marginTop: 0 }}>
            The app locks completely. No games, no deposits, no notifications. It cannot be shortened
            once it starts.
          </p>
          {[
            { label: '24 hours', ms: 86400000 },
            { label: '7 days', ms: 604800000 },
            { label: '30 days', ms: 2592000000 },
          ].map((o) => (
            <button
              key={o.label}
              className="btn btn-quiet"
              style={{ marginBottom: 10 }}
              onClick={() => {
                d({ t: 'takeBreak', ms: o.ms });
                setBreakOpen(false);
              }}
            >
              {o.label}
            </button>
          ))}
          <button className="btn btn-ghost" onClick={() => setBreakOpen(false)}>
            Not now
          </button>
        </Sheet>
      )}
    </div>
  );
}

const Val = ({ children }: { children: React.ReactNode }) => (
  <span className="num" style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--accent)' }}>
    {children}
  </span>
);

const Chev = () => <span style={{ fontSize: 14, color: 'var(--t4)' }}>›</span>;

const Toggle = ({ on }: { on: boolean }) => (
  <span
    style={{
      width: 44,
      height: 26,
      borderRadius: 20,
      background: on ? 'var(--accent)' : 'rgba(255,255,255,.14)',
      position: 'relative',
      flex: 'none',
      transition: 'background .2s linear',
    }}
  >
    <span
      style={{
        position: 'absolute',
        top: 3,
        left: on ? 21 : 3,
        width: 20,
        height: 20,
        borderRadius: 10,
        background: on ? 'var(--ink)' : 'rgba(255,255,255,.6)',
        transition: 'left .2s var(--ease)',
      }}
    />
  </span>
);

function LimitSheet({
  kind,
  limits,
  onClose,
  onApply,
}: {
  kind: 'spend' | 'loss' | 'check';
  limits: Limits;
  onClose: () => void;
  onApply: (next: Limits, tightening: boolean) => void;
}) {
  const meta = {
    spend: {
      title: 'Weekly spend limit',
      steps: SPEND_STEPS,
      current: limits.spendWeekly,
      fmt: (v: number) => usd(v),
    },
    loss: {
      title: 'Weekly Sweeps loss limit',
      steps: LOSS_STEPS,
      current: limits.scLossWeekly,
      fmt: (v: number) => fmt('SC', v),
    },
    check: {
      title: 'Reality check',
      steps: CHECK_STEPS,
      current: limits.realityCheckMin,
      fmt: (v: number) => `${v} min`,
    },
  }[kind];

  return (
    <Sheet onClose={onClose} label={meta.title}>
      <div className="serif" style={{ fontSize: 26, marginBottom: 6 }}>
        {meta.title}
      </div>
      <p style={{ fontSize: 12.5, color: 'var(--t3)', lineHeight: 1.55, marginTop: 0 }}>
        Tightening applies the moment you tap it. Loosening waits 24 hours — a limit that can be
        removed in the moment you most want to remove it is not a limit.
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        {meta.steps.map((v) => {
          const on = v === meta.current;
          // For a reality check, a SHORTER interval is the tighter setting.
          const tightening = kind === 'check' ? v < meta.current : v < meta.current;
          return (
            <button
              key={v}
              className="chip"
              data-on={on ? '1' : '0'}
              style={{ height: 48, justifyContent: 'center', borderRadius: 12, fontSize: 14 }}
              onClick={() => {
                if (on) return onClose();
                const next: Limits =
                  kind === 'spend'
                    ? { ...limits, spendWeekly: v }
                    : kind === 'loss'
                      ? { ...limits, scLossWeekly: v }
                      : { ...limits, realityCheckMin: v };
                onApply(next, tightening);
              }}
            >
              {meta.fmt(v)}
            </button>
          );
        })}
      </div>
      <button className="btn btn-quiet" style={{ marginTop: 16 }} onClick={onClose}>
        Cancel
      </button>
    </Sheet>
  );
}

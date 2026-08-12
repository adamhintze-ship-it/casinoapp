/* Full-screen, unskippable-until-acknowledged session summary.
   It shows the net figure plainly and offers stopping as the
   first option rather than the fine-print one. */

import { useStore } from '../state/store';
import { duration, usd } from '../engine/economy';
import { fmt } from '../engine/currency';

export function RealityCheck() {
  const { s, d, go, money } = useStore();
  const mins = Math.round((Date.now() - s.sessionStart) / 60000);
  const down = s.netThisSession < 0;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 95,
        background: 'rgba(6,4,10,.93)',
        backdropFilter: 'blur(14px)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: 28,
        animation: 'fadeIn .3s ease-out both',
      }}
      role="dialog"
      aria-modal
      aria-label="Reality check"
    >
      <div className="eyebrow" style={{ marginBottom: 12 }}>
        Reality check
      </div>
      <div className="serif" style={{ fontSize: 40, lineHeight: 1.06, marginBottom: 20 }}>
        You have been playing for {duration(Date.now() - s.sessionStart)}.
      </div>

      <div className="card" style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span style={{ fontSize: 13, color: 'var(--t2)' }}>
            Net this session · {s.currency}
          </span>
          <span
            className="num"
            style={{ fontSize: 26, fontWeight: 800, color: down ? 'var(--down)' : 'var(--up)' }}
          >
            {down ? '−' : '+'}
            {money(Math.abs(s.netThisSession))}
          </span>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, color: 'var(--t2)' }}>
          <span>Spent in the store this week</span>
          <span className="num" style={{ fontWeight: 700, color: 'var(--t1)' }}>
            {usd(s.spentThisWeek)} / {usd(s.limits.spendWeekly)}
          </span>
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 12.5,
            color: 'var(--t2)',
            marginTop: 8,
          }}
        >
          <span>Weekly Sweeps loss used</span>
          <span className="num" style={{ fontWeight: 700, color: 'var(--t1)' }}>
            {fmt('SC', s.scLossThisWeek)} / {fmt('SC', s.limits.scLossWeekly)}
          </span>
        </div>
      </div>

      <button
        className="btn btn-primary"
        onClick={() => {
          d({ t: 'ackReality' });
          d({ t: 'resetSession' });
          go('account');
        }}
      >
        Stop for now
      </button>
      <button
        className="btn btn-quiet"
        style={{ marginTop: 10 }}
        onClick={() => d({ t: 'ackReality' })}
      >
        Keep playing · another {mins >= 60 ? '60' : String(s.limits.realityCheckMin)} minutes
      </button>
    </div>
  );
}

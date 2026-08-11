/* Withdrawal is deliberately the shortest flow in the app:
   one screen, one tap, no "are you sure you want to leave all
   this behind" interstitial, no offer to gamble it instead. */

import { useState } from 'react';
import { useStore } from '../state/store';
import { money } from '../engine/economy';
import { sfx } from '../juice/audio';
import { haptic } from '../juice/haptics';
import { Sheet } from '../components/bits';

export function Withdraw() {
  const { s, d, go, toast } = useStore();
  const [phase, setPhase] = useState<null | 'busy' | 'done'>(null);
  const [sent, setSent] = useState(0);

  const available = Math.max(0, Math.round((s.balance - s.bonusLocked) * 100) / 100);

  const request = () => {
    if (phase) return;
    if (available < 20) {
      sfx.error();
      haptic.error();
      toast('Minimum withdrawal is $20.00');
      return;
    }
    setPhase('busy');
    setTimeout(() => {
      d({ t: 'withdraw', amount: available });
      setSent(available);
      setPhase('done');
      sfx.cashout(2);
      haptic.cashout();
    }, 1300);
  };

  return (
    <div style={{ minHeight: '100%', display: 'flex', flexDirection: 'column' }} className="page">
      <header style={{ padding: '58px 18px 6px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <button className="icon-btn" onClick={() => go('cashier')} aria-label="Back">
          ‹
        </button>
        <div style={{ fontSize: 15, fontWeight: 700 }}>Withdraw</div>
      </header>

      <div style={{ padding: '26px 24px 0', textAlign: 'center' }}>
        <div className="eyebrow" style={{ marginBottom: 10 }}>
          Withdrawable now
        </div>
        <div className="serif num" style={{ fontSize: 60, lineHeight: 1 }}>
          {money(available)}
        </div>
        {s.bonusLocked > 0 && (
          <div style={{ fontSize: 12, color: 'var(--t3)', marginTop: 10 }}>
            {money(s.bonusLocked)} bonus funds still in wagering
          </div>
        )}
      </div>

      <div style={{ padding: '28px 20px 0' }}>
        <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span
            style={{
              width: 44,
              height: 30,
              borderRadius: 6,
              background: 'linear-gradient(135deg,#2B4E8C,#16233F)',
              flex: 'none',
            }}
          />
          <span style={{ flex: 1 }}>
            <span style={{ display: 'block', fontSize: 14, fontWeight: 700 }}>Visa ···· 4417</span>
            <span style={{ display: 'block', fontSize: 11.5, color: 'var(--t3)' }}>
              Arrives in 1–3 business days
            </span>
          </span>
          <span style={{ fontSize: 12, color: 'var(--accent)' }}>Change</span>
        </div>

        <div
          style={{
            marginTop: 14,
            borderRadius: 18,
            background: 'rgba(110,208,138,.08)',
            border: '1px solid rgba(110,208,138,.22)',
            padding: '16px 18px',
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--up)', marginBottom: 5 }}>
            Verified · no reverse withdrawal
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--t2)', lineHeight: 1.55 }}>
            Once requested, the money leaves your balance immediately and cannot be pulled back into
            play. Withdrawals under $2,000 are auto-approved.
          </div>
        </div>

        <div className="serif" style={{ fontSize: 22, margin: '26px 0 12px' }}>
          Recent
        </div>
        {s.txns.map((t) => (
          <div
            key={t.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '13px 0',
              borderBottom: '1px solid var(--line-1)',
            }}
          >
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13.5, fontWeight: 600 }}>{t.label}</div>
              <div style={{ fontSize: 11, color: 'var(--t3)' }}>
                {new Date(t.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
              </div>
            </div>
            <div
              className="num"
              style={{
                fontSize: 14,
                fontWeight: 700,
                color: t.amount >= 0 ? 'var(--up)' : 'var(--t2)',
              }}
            >
              {t.amount >= 0 ? '+' : '−'}
              {money(Math.abs(t.amount))}
            </div>
          </div>
        ))}
      </div>

      <div style={{ flex: 1, minHeight: 20 }} />

      <div style={{ padding: '0 20px 26px' }}>
        <button className="btn btn-ghost" onClick={request} disabled={phase === 'busy'}>
          {phase === 'busy' ? 'Requesting…' : `Withdraw ${money(available)}`}
        </button>
      </div>

      {phase === 'busy' && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 70,
            background: 'rgba(6,4,10,.82)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 22,
          }}
        >
          <span
            style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              border: '3px solid var(--accent-a22)',
              borderTopColor: 'var(--accent-hi)',
              animation: 'ring .8s linear infinite',
            }}
          />
          <span className="eyebrow" style={{ fontSize: 13 }}>
            Sending request
          </span>
        </div>
      )}

      {phase === 'done' && (
        <Sheet onClose={() => setPhase(null)} label="Withdrawal sent">
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: '50%',
              background: 'var(--accent-a14)',
              border: '1px solid var(--accent-a40)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 18px',
              animation: 'slideChip .44s .06s var(--ease) both',
            }}
          >
            <span style={{ fontSize: 26, color: 'var(--accent-hi)', lineHeight: 1 }}>↑</span>
          </div>
          <div className="serif" style={{ textAlign: 'center', fontSize: 30, marginBottom: 6 }}>
            {money(sent)} on its way
          </div>
          <div
            style={{
              textAlign: 'center',
              fontSize: 12.5,
              color: 'var(--t3)',
              lineHeight: 1.55,
              marginBottom: 24,
            }}
          >
            Auto-approved. Visa ···· 4417 · arrives in 1–3 business days.
          </div>
          <button
            className="btn btn-primary"
            onClick={() => {
              setPhase(null);
              go('lobby');
            }}
          >
            Done
          </button>
        </Sheet>
      )}
    </div>
  );
}

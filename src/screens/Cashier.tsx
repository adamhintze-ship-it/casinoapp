import { useState } from 'react';
import { useStore } from '../state/store';
import { canDeposit, money } from '../engine/economy';
import { sfx } from '../juice/audio';
import { haptic } from '../juice/haptics';
import { Sheet } from '../components/bits';

const PRESETS = [25, 50, 100, 250];
const METHODS = [
  { id: 'card', name: 'Visa ···· 4417', sub: 'Instant · no fee', chip: 'linear-gradient(135deg,#2B4E8C,#16233F)' },
  { id: 'apple', name: 'Apple Pay', sub: 'Instant · Face ID', chip: 'linear-gradient(135deg,#3A3A3C,#111)' },
  { id: 'bank', name: 'Bank transfer', sub: 'Arrives in minutes', chip: 'linear-gradient(135deg,#1E5B3E,#0F3524)' },
];

export function Cashier() {
  const { s, d, go, toast } = useStore();
  const [amount, setAmount] = useState(100);
  const [method, setMethod] = useState('card');
  const [takeBonus, setTakeBonus] = useState(true);
  const [phase, setPhase] = useState<null | 'busy' | 'done'>(null);

  const bonus = takeBonus && amount >= 20 ? Math.min(amount, 500) : 0;
  const remaining = Math.max(0, s.limits.depositWeekly - s.depositedThisWeek);

  const confirm = () => {
    if (phase) return;
    const gate = canDeposit(amount, s.depositedThisWeek, s.limits, Date.now());
    if (!gate.ok) {
      sfx.error();
      haptic.error();
      if (gate.reason === 'deposit') {
        toast(
          `Weekly deposit limit is ${money(gate.cap)} — ${money(remaining)} left. Raising it takes 24 hours.`,
        );
      } else if (gate.reason === 'break') {
        toast('You are on a break. Deposits are closed.');
      }
      return;
    }
    setPhase('busy');
    sfx.press();
    setTimeout(() => {
      d({ t: 'deposit', amount, bonus });
      setPhase('done');
      sfx.deposit();
      haptic.win();
    }, 1400);
  };

  return (
    <div style={{ minHeight: '100%', display: 'flex', flexDirection: 'column' }} className="page">
      <header style={{ padding: '58px 18px 6px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <button className="icon-btn" onClick={() => go(s.prev === 'cashier' ? 'lobby' : s.prev)} aria-label="Back">
          ‹
        </button>
        <div style={{ fontSize: 15, fontWeight: 700 }}>Deposit</div>
        <div style={{ flex: 1 }} />
        <button style={{ fontSize: 12.5, color: 'var(--accent)' }} onClick={() => go('withdraw')}>
          Withdraw
        </button>
      </header>

      <div style={{ padding: '26px 24px 0', textAlign: 'center' }}>
        <div className="eyebrow" style={{ marginBottom: 10 }}>
          Amount
        </div>
        <div className="serif num" style={{ fontSize: 66, lineHeight: 1 }}>
          ${amount}
        </div>
        <div style={{ fontSize: 12, color: bonus > 0 ? 'var(--up)' : 'var(--t3)', marginTop: 10 }}>
          {bonus > 0
            ? `+${money(bonus)} bonus · 120 midnight spins`
            : takeBonus
              ? 'Deposit $20+ to unlock the reload bonus'
              : 'No bonus — funds stay instantly withdrawable'}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 9, padding: '26px 20px 0' }}>
        {PRESETS.map((v) => (
          <button
            key={v}
            className="chip"
            data-on={amount === v ? '1' : '0'}
            style={{ flex: 1, height: 44, justifyContent: 'center', borderRadius: 12, fontSize: 13.5 }}
            onClick={() => {
              sfx.tap();
              setAmount(v);
            }}
          >
            ${v}
          </button>
        ))}
      </div>

      <div style={{ padding: '20px 20px 0' }}>
        <button
          className="card"
          style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left' }}
          onClick={() => {
            sfx.tap();
            setTakeBonus((b) => !b);
          }}
        >
          <span
            style={{
              width: 20,
              height: 20,
              borderRadius: 6,
              border: `1.5px solid ${takeBonus ? 'var(--accent)' : 'var(--line-2)'}`,
              background: takeBonus ? 'var(--accent)' : 'transparent',
              color: 'var(--ink)',
              fontSize: 12,
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flex: 'none',
            }}
          >
            {takeBonus ? '✓' : ''}
          </span>
          <span style={{ flex: 1 }}>
            <span style={{ display: 'block', fontSize: 13.5, fontWeight: 600 }}>
              Take the 100% reload bonus
            </span>
            <span style={{ display: 'block', fontSize: 11.5, color: 'var(--t3)', marginTop: 2 }}>
              25× wagering. Decline to keep every dollar withdrawable.
            </span>
          </span>
        </button>
      </div>

      <div style={{ padding: '20px 20px 0' }}>
        <div className="eyebrow" style={{ marginBottom: 10 }}>
          Pay with
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {METHODS.map((m) => {
            const on = method === m.id;
            return (
              <button
                key={m.id}
                onClick={() => {
                  sfx.tap();
                  setMethod(m.id);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  borderRadius: 16,
                  background: on ? 'var(--accent-a08)' : 'var(--fill-1)',
                  border: `1px solid ${on ? 'var(--accent-a40)' : 'var(--line-1)'}`,
                  padding: '14px 16px',
                  textAlign: 'left',
                  width: '100%',
                }}
              >
                <span style={{ width: 44, height: 30, borderRadius: 6, background: m.chip, flex: 'none' }} />
                <span style={{ flex: 1 }}>
                  <span style={{ display: 'block', fontSize: 14, fontWeight: 700 }}>{m.name}</span>
                  <span style={{ display: 'block', fontSize: 11.5, color: 'var(--t3)' }}>{m.sub}</span>
                </span>
                <span
                  style={{
                    width: 20,
                    height: 20,
                    borderRadius: 10,
                    border: `2px solid ${on ? 'var(--accent-hi)' : 'rgba(255,255,255,.22)'}`,
                    background: on ? 'var(--accent-hi)' : 'transparent',
                    flex: 'none',
                  }}
                />
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ flex: 1, minHeight: 20 }} />

      <div style={{ padding: '0 20px 26px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 11.5,
            color: 'var(--t3)',
            padding: '0 4px 12px',
          }}
        >
          <span>Fee</span>
          <span>None · instant</span>
        </div>
        <button className="btn btn-primary" onClick={confirm}>
          Deposit ${amount}
        </button>
        <div
          style={{
            textAlign: 'center',
            fontSize: 10.5,
            color: 'var(--t4)',
            paddingTop: 14,
            lineHeight: 1.5,
          }}
        >
          Weekly limit {money(s.limits.depositWeekly)} · {money(s.depositedThisWeek)} used ·{' '}
          {money(remaining)} left.{' '}
          <button onClick={() => go('account')} style={{ color: 'var(--accent)' }}>
            Adjust
          </button>
        </div>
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
            animation: 'fadeIn .2s ease-out both',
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
            Authorising
          </span>
        </div>
      )}

      {phase === 'done' && (
        <Sheet onClose={() => setPhase(null)} label="Deposit complete">
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: '50%',
              background: 'rgba(110,208,138,.14)',
              border: '1px solid rgba(110,208,138,.34)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 18px',
              animation: 'slideChip .44s .06s var(--ease) both',
            }}
          >
            <span style={{ fontSize: 28, color: 'var(--up)', lineHeight: 1 }}>✓</span>
          </div>
          <div className="serif" style={{ textAlign: 'center', fontSize: 30, marginBottom: 6 }}>
            {money(amount)} added
          </div>
          <div style={{ textAlign: 'center', fontSize: 12.5, color: 'var(--t3)', marginBottom: 24 }}>
            Funds are available immediately.
          </div>

          <div className="list" style={{ marginBottom: 22 }}>
            {[
              ['Amount', money(amount), 'var(--t1)'],
              ['Bonus', bonus > 0 ? `+${money(bonus)}` : '—', bonus > 0 ? 'var(--up)' : 'var(--t3)'],
              ['Wagering', bonus > 0 ? `${money(bonus * 25)} to unlock` : '—', 'var(--t2)'],
              ['Method', METHODS.find((m) => m.id === method)!.name, 'var(--t2)'],
              ['Reference', 'VLR-88214-6', 'var(--t3)'],
            ].map(([k, v, c]) => (
              <div key={k} className="list-row">
                <span style={{ flex: 1, fontSize: 12.5, color: 'var(--t3)' }}>{k}</span>
                <span className="num" style={{ fontSize: 13.5, fontWeight: 700, color: c }}>
                  {v}
                </span>
              </div>
            ))}
          </div>

          <button
            className="btn btn-primary"
            onClick={() => {
              setPhase(null);
              go('lobby');
            }}
          >
            Back to the floor
          </button>
          <button
            className="btn btn-quiet"
            style={{ marginTop: 10, height: 44 }}
            onClick={() => setPhase(null)}
          >
            Make another deposit
          </button>
        </Sheet>
      )}
    </div>
  );
}

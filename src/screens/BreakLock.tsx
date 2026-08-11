/* When a break is active the app is genuinely locked: no games,
   no cashier, and nothing on this screen shortens the timer. */

import { useEffect, useState } from 'react';
import { duration } from '../engine/economy';

export function BreakLock({ until, onEnd }: { until: number; onEnd: () => void }) {
  const [left, setLeft] = useState(until - Date.now());

  useEffect(() => {
    const iv = setInterval(() => {
      const l = until - Date.now();
      setLeft(l);
      if (l <= 0) onEnd();
    }, 1000);
    return () => clearInterval(iv);
  }, [until, onEnd]);

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 99,
        background: 'rgba(4,3,7,.97)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        textAlign: 'center',
        padding: 34,
      }}
      role="dialog"
      aria-modal
      aria-label="Break active"
    >
      <div
        className="serif"
        style={{ fontSize: 15, letterSpacing: '.32em', textTransform: 'uppercase', color: 'var(--t3)', marginBottom: 18 }}
      >
        Velour
      </div>
      <div className="serif" style={{ fontSize: 38, lineHeight: 1.1, marginBottom: 14 }}>
        You're on a break.
      </div>
      <div className="num" style={{ fontSize: 20, fontWeight: 700, color: 'var(--accent-hi)', marginBottom: 18 }}>
        {duration(Math.max(0, left))} remaining
      </div>
      <p style={{ fontSize: 13, color: 'var(--t3)', lineHeight: 1.65, maxWidth: 280 }}>
        Nothing here can shorten it — that is the point. The room will be exactly where you left it.
      </p>
      <p style={{ fontSize: 11.5, color: 'var(--t4)', lineHeight: 1.6, maxWidth: 280, marginTop: 26 }}>
        If you want to talk to someone now, support is on the account you signed up with.
      </p>
    </div>
  );
}

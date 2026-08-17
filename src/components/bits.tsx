import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { money } from '../engine/economy';

/* ---------- animated number -------------------------------- */

/**
 * Counts toward a target instead of snapping. Slower for big
 * jumps, so a large win visibly ticks up rather than appearing.
 */
export function Odometer({
  value,
  format = money,
  className,
  style,
}: {
  value: number;
  format?: (n: number) => string;
  className?: string;
  style?: CSSProperties;
}) {
  const [shown, setShown] = useState(value);
  const raf = useRef(0);
  const from = useRef(value);
  const start = useRef(0);

  useEffect(() => {
    const delta = Math.abs(value - shown);
    if (delta < 0.005) {
      setShown(value);
      return;
    }
    from.current = shown;
    start.current = performance.now();
    const dur = Math.min(1400, 300 + Math.sqrt(delta) * 55);

    const step = (t: number) => {
      const p = Math.min(1, (t - start.current) / dur);
      // easeOutExpo — fast then settling
      const e = p === 1 ? 1 : 1 - Math.pow(2, -9 * p);
      setShown(from.current + (value - from.current) * e);
      if (p < 1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <span className={className} style={style}>
      {format(shown)}
    </span>
  );
}

/* ---------- coin fountain ----------------------------------- */

export function CoinBurst({ count = 14, seed = 0 }: { count?: number; seed?: number }) {
  const coins = Array.from({ length: count }, (_, i) => {
    const a = Math.sin((i + seed) * 12.9898) * 43758.5453;
    const r = a - Math.floor(a);
    return {
      left: 6 + ((i * 97 + seed * 31) % 88),
      dx: (i % 2 ? 1 : -1) * (16 + r * 70),
      dy: -(120 + r * 150),
      dr: (r * 720 - 360).toFixed(0) + 'deg',
      delay: (i * 0.045).toFixed(2),
    };
  });

  return (
    <div
      aria-hidden
      style={{ position: 'absolute', left: 0, right: 0, bottom: 24, height: 0, pointerEvents: 'none', zIndex: 5 }}
    >
      {coins.map((c, i) => (
        <span
          key={i}
          className="coin"
          style={
            {
              left: c.left + '%',
              bottom: 0,
              '--dx': c.dx + 'px',
              '--dy': c.dy + 'px',
              '--dr': c.dr,
              animationDelay: c.delay + 's',
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

/* ---------- sheet ------------------------------------------- */

export function Sheet({
  onClose,
  children,
  label,
}: {
  onClose: () => void;
  children: ReactNode;
  label: string;
}) {
  return (
    <div className="scrim" onClick={onClose} role="dialog" aria-modal aria-label={label}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="grabber" />
        {children}
      </div>
    </div>
  );
}

/* ---------- small helpers ----------------------------------- */

export function Eyebrow({ children }: { children: ReactNode }) {
  return <div className="eyebrow">{children}</div>;
}

export function Meter({ pct, sweeps = false }: { pct: number; sweeps?: boolean }) {
  return (
    <div className={'meter' + (sweeps ? ' sweeps' : '')}>
      <i style={{ width: Math.max(0, Math.min(100, pct * 100)) + '%' }} />
    </div>
  );
}

export function Row({
  title,
  sub,
  right,
  onClick,
}: {
  title: string;
  sub?: string;
  right?: ReactNode;
  onClick?: () => void;
}) {
  const El = onClick ? 'button' : 'div';
  return (
    <El className="list-row" onClick={onClick}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="rt">{title}</div>
        {sub && <div className="rs">{sub}</div>}
      </div>
      {right}
    </El>
  );
}

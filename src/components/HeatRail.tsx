import { useEffect, useRef, useState } from 'react';
import { bandOf } from '../engine/economy';
import { useStore } from '../state/store';

/**
 * The heat readout. Deliberately states what heat does and does
 * not do — it multiplies club points, and it changes nothing
 * about the odds — because a meter that fills up while you play
 * invites exactly the opposite assumption.
 */
export function HeatRail({ compact = false }: { compact?: boolean }) {
  const { s, toast } = useStore();
  const band = bandOf(s.heat);
  const [flare, setFlare] = useState(0);
  const prev = useRef(band.id);

  useEffect(() => {
    if (band.id !== prev.current) {
      prev.current = band.id;
      setFlare((f) => f + 1);
    }
  }, [band.id]);

  return (
    <div style={{ position: 'relative' }}>
      <button
        className="heat-rail"
        style={{ width: '100%' }}
        onClick={() =>
          toast(
            `${band.label} · ${band.mult}× club points. Heat never changes game odds.`,
          )
        }
        aria-label={`Room heat ${Math.round(s.heat * 100)} percent, ${band.label}, ${band.mult}× club points`}
      >
        <span className="fill" aria-hidden />
        <span className="ticks" aria-hidden>
          <i />
          <i />
          <i />
          <i />
        </span>
        <span className="lbl">{compact ? band.label : `Room · ${band.label}`}</span>
        <span className="mult">{band.mult}×</span>
      </button>
      {flare > 0 && <span key={flare} className="band-flare" aria-hidden />}
    </div>
  );
}

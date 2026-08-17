import { useMemo, useState } from 'react';
import { useStore } from '../state/store';
import { FILTERS, applyFilter, screenFor, type Filter, type Game } from '../catalog';
import { sfx } from '../juice/audio';
import { haptic } from '../juice/haptics';
import type { Screen } from '../state/types';

export function Browse() {
  const { d, go } = useStore();
  const [filter, setFilter] = useState<Filter>('All');
  const [q, setQ] = useState('');

  const results = useMemo(() => {
    const base = applyFilter(filter);
    const t = q.trim().toLowerCase();
    return t
      ? base.filter((g) => g.name.toLowerCase().includes(t) || g.provider.toLowerCase().includes(t))
      : base;
  }, [filter, q]);

  const open = (g: Game) => {
    sfx.press();
    haptic.tap();
    d({ t: 'touchGame', id: g.id });
    go(screenFor(g) as Screen);
  };

  return (
    <div className="page">
      <header className="appbar flat">
        <div className="screen-title" style={{ marginBottom: 14 }}>
          Browse
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            height: 44,
            padding: '0 15px',
            borderRadius: 14,
            background: 'var(--fill-2)',
            border: '1px solid var(--line-1)',
          }}
        >
          <span style={{ fontSize: 14, color: 'var(--t3)' }}>⌕</span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={`Search ${applyFilter('All').length} games`}
            style={{
              flex: 1,
              background: 'none',
              border: 0,
              outline: 'none',
              color: 'var(--t1)',
              fontSize: 14.5,
              fontWeight: 500,
              fontFamily: 'inherit',
            }}
          />
          {q && (
            <button onClick={() => setQ('')} style={{ color: 'var(--t3)', fontSize: 15 }}>
              ×
            </button>
          )}
        </div>
      </header>

      <div className="row-scroll" style={{ gap: 8, padding: '6px 20px 4px' }}>
        {FILTERS.map((f) => (
          <button
            key={f}
            className="chip"
            data-on={filter === f ? '1' : '0'}
            onClick={() => {
              sfx.tap();
              setFilter(f);
            }}
          >
            {f}
          </button>
        ))}
      </div>

      <div style={{ fontSize: 11.5, color: 'var(--t3)', padding: '16px 20px 10px' }}>
        {results.length} {results.length === 1 ? 'game' : 'games'} ·{' '}
        {filter === 'All' ? 'sorted by popularity' : filter}
      </div>

      {results.length === 0 ? (
        <div style={{ padding: '60px 40px', textAlign: 'center' }}>
          <div className="serif" style={{ fontSize: 24, color: 'var(--t2)', marginBottom: 8 }}>
            Nothing here yet
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--t3)', lineHeight: 1.5 }}>
            No games match that. Try another filter.
          </div>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 14,
            padding: '0 20px',
          }}
        >
          {results.map((g, i) => (
            <button
              key={g.id}
              className="game-card"
              style={{ animation: `riseIn .45s ${i * 0.04}s var(--ease) both` }}
              onClick={() => open(g)}
            >
              <span
                className="tile"
                style={{ aspectRatio: '1.08', background: g.bg, fontSize: 52, display: 'flex' }}
              >
                {g.mark}
                <span className="tag">{g.tag}</span>
                {g.kind === 'live' && <span className="live-dot" />}
              </span>
              <span className="nm" style={{ display: 'block' }}>
                {g.name}
              </span>
              <span style={{ display: 'flex', gap: 6, fontSize: 10.5, color: 'var(--t3)' }}>
                <span>{g.provider}</span>
                <span>·</span>
                <span>{(g.rtp * 100).toFixed(1)}%</span>
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="rg-foot">
        Return to player is measured from the shipped game code, not quoted from a brochure. Slot
        skins share one certified maths model, so they share its 96.40% figure.
      </div>
    </div>
  );
}

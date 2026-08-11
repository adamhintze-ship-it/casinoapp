import { useStore } from '../state/store';
import { sfx } from '../juice/audio';
import { haptic } from '../juice/haptics';
import type { Screen } from '../state/types';

const TABS: { k: Screen; label: string; mark: string }[] = [
  { k: 'lobby', label: 'Floor', mark: '♠' },
  { k: 'browse', label: 'Browse', mark: '⌕' },
  { k: 'offers', label: 'Offers', mark: '★' },
  { k: 'club', label: 'Club', mark: '♦' },
  { k: 'account', label: 'Account', mark: '♣' },
];

export function TabBar() {
  const { s, go } = useStore();
  const active = (k: Screen) =>
    k === s.screen ||
    (k === 'lobby' && (s.screen === 'slot' || s.screen === 'ascent' || s.screen === 'live'));

  return (
    <nav className="tabbar">
      {TABS.map((t) => {
        const on = active(t.k);
        const badge = t.k === 'club' && s.cashbackReady > 0;
        return (
          <button
            key={t.k}
            className="tab"
            data-on={on ? '1' : '0'}
            aria-current={on ? 'page' : undefined}
            onClick={() => {
              sfx.tap();
              haptic.tap();
              go(t.k);
            }}
          >
            <span className="glyph">{t.mark}</span>
            <span className="label">{t.label}</span>
            <span className="dot" />
            {badge && <span className="badge">1</span>}
          </button>
        );
      })}
    </nav>
  );
}

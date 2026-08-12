import { useStore } from '../state/store';
import { CURRENCY_NAME, fmtShort, redeemableNow } from '../engine/currency';

/**
 * The mode switch. Gold rides the app's heat accent; Sweeps is
 * locked to green and never shifts with heat, so the currency
 * that carries prize value always looks like itself and can
 * never be mistaken for the one that doesn't.
 */
export function CurrencyToggle({ compact = false }: { compact?: boolean }) {
  const { s, setCurrency } = useStore();

  return (
    <div className="cur-toggle" role="group" aria-label="Coin mode">
      <button
        className="cur"
        data-kind="gc"
        data-on={s.currency === 'GC' ? '1' : '0'}
        onClick={() => setCurrency('GC')}
        aria-pressed={s.currency === 'GC'}
        aria-label={`${CURRENCY_NAME.GC}, ${fmtShort('GC', s.wallet.gc)}`}
      >
        <span className="coin gc" aria-hidden>
          C
        </span>
        <span className="amt num">{fmtShort('GC', s.wallet.gc)}</span>
      </button>

      <button
        className="cur"
        data-kind="sc"
        data-on={s.currency === 'SC' ? '1' : '0'}
        onClick={() => setCurrency('SC')}
        aria-pressed={s.currency === 'SC'}
        aria-label={`${CURRENCY_NAME.SC}, ${fmtShort('SC', s.wallet.sc)}`}
      >
        <span className="coin sc" aria-hidden>
          S
        </span>
        <span className="amt num">{fmtShort('SC', s.wallet.sc)}</span>
      </button>

      {!compact && (
        <span className="cur-note">
          {s.currency === 'GC' ? 'Play only' : redeemableNow(s.wallet) > 0 ? 'Redeemable' : 'In playthrough'}
        </span>
      )}
    </div>
  );
}

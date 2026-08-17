/* ============================================================
   COIN STORE
   ------------------------------------------------------------
   The revenue surface. Players buy Gold; Sweeps rides along
   free, because Sweeps cannot legally be sold — that free
   attachment is the whole mechanism.

   The offer ladder is a real one (anchor tier, popular tier,
   first-purchase multiplier), but two things are kept honest:
   the free Sweeps is never multiplied by the first-purchase
   offer, and the free route to Sweeps is linked from this
   screen rather than buried in terms.
   ============================================================ */

import { useState } from 'react';
import { useStore } from '../state/store';
import {
  FIRST_PURCHASE_GC_MULT,
  PACKS,
  goldPerDollar,
  packGold,
  type CoinPack,
} from '../engine/currency';
import { canSpend, usd } from '../engine/economy';
import { sfx } from '../juice/audio';
import { haptic } from '../juice/haptics';
import { Sheet } from '../components/bits';
import { CurrencyToggle } from '../components/CurrencyToggle';

export function Store() {
  const { s, d, go, toast } = useStore();
  const [busy, setBusy] = useState<CoinPack | null>(null);
  const [done, setDone] = useState<{ pack: CoinPack; gc: number } | null>(null);

  const first = !s.firstPurchaseUsed;
  const remaining = Math.max(0, s.limits.spendWeekly - s.spentThisWeek);
  // Compare each tier against the smallest pack in the SAME offer
  // state. Measuring a tripled first-purchase rate against the
  // untripled baseline would print a big positive on every row,
  // which is a value claim that isn't true.
  const baseRate = goldPerDollar(PACKS[0]!, first);

  const buy = (pack: CoinPack) => {
    if (busy) return;
    const gate = canSpend(pack.price, s.spentThisWeek, s.limits, Date.now());
    if (!gate.ok) {
      sfx.error();
      haptic.error();
      if (gate.reason === 'spend') {
        toast(
          `Weekly spend limit is ${usd(gate.cap)} — ${usd(remaining)} left. Raising it takes 24 hours.`,
        );
      } else if (gate.reason === 'break') {
        toast('You are on a break. The store is closed.');
      }
      return;
    }

    const gc = packGold(pack, first);
    setBusy(pack);
    sfx.press();
    setTimeout(() => {
      d({ t: 'purchase', packId: pack.id, usd: pack.price, gc, sc: pack.sc });
      setBusy(null);
      setDone({ pack, gc });
      sfx.deposit();
      haptic.win();
    }, 1300);
  };

  return (
    <div className="page" style={{ minHeight: '100%', display: 'flex', flexDirection: 'column' }}>
      <header style={{ padding: '58px 18px 6px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <button className="icon-btn" onClick={() => go(s.prev === 'store' ? 'lobby' : s.prev)} aria-label="Back">
          ‹
        </button>
        <div style={{ fontSize: 15, fontWeight: 700 }}>Coin store</div>
        <div style={{ flex: 1 }} />
        <button style={{ fontSize: 12.5, color: 'var(--sweeps-hi)' }} onClick={() => go('redeem')}>
          Redeem
        </button>
      </header>

      <div style={{ padding: '10px 20px 0' }}>
        <CurrencyToggle />
      </div>

      {first && (
        <div style={{ padding: '16px 20px 0' }}>
          <div
            className="sweep"
            style={{
              position: 'relative',
              overflow: 'hidden',
              borderRadius: 'var(--r-lg)',
              padding: '16px 18px',
              background: 'linear-gradient(120deg, var(--accent-a22), rgba(74,21,38,.34))',
              border: '1px solid var(--accent-a40)',
            }}
          >
            <div style={{ position: 'relative' }}>
              <div className="eyebrow" style={{ marginBottom: 6 }}>
                First purchase
              </div>
              <div className="serif" style={{ fontSize: 30, lineHeight: 1.05 }}>
                {FIRST_PURCHASE_GC_MULT}× the Gold
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--t2)', marginTop: 6, lineHeight: 1.5 }}>
                On any pack, once. The free Sweeps stays the same — Sweeps is never sold and never
                multiplied.
              </div>
            </div>
          </div>
        </div>
      )}

      <div style={{ padding: '18px 20px 0', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {PACKS.map((p) => {
          const gc = packGold(p, first);
          const rate = goldPerDollar(p, first);
          const value = Math.round((rate / baseRate - 1) * 100);
          return (
            <button
              key={p.id}
              className="pack"
              data-tag={p.tag ?? ''}
              onClick={() => buy(p)}
              disabled={!!busy}
            >
              {p.tag && (
                <span className="ribbon">{p.tag === 'best' ? 'Best value' : 'Most popular'}</span>
              )}
              <span
                className="coin gc"
                aria-hidden
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  background: 'var(--metal)',
                  color: 'var(--ink)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: 'var(--serif)',
                  fontSize: 20,
                  flex: 'none',
                }}
              >
                C
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span className="gold" style={{ display: 'block' }}>
                  {gc.toLocaleString('en-US')} GC
                </span>
                <span className="free-sc">
                  <span
                    aria-hidden
                    style={{
                      width: 14,
                      height: 14,
                      borderRadius: 7,
                      background: 'linear-gradient(180deg,var(--sweeps-hi),var(--sweeps-deep))',
                      display: 'inline-block',
                    }}
                  />
                  + {p.sc} SC free
                </span>
                {value > 0 && (
                  <span
                    style={{ display: 'block', fontSize: 10.5, color: 'var(--t4)', marginTop: 3 }}
                  >
                    +{value}% more Gold per dollar
                  </span>
                )}
              </span>
              <span className="price">{usd(p.price)}</span>
            </button>
          );
        })}
      </div>

      <div style={{ padding: '18px 20px 0' }}>
        <button
          className="card"
          style={{ width: '100%', textAlign: 'left', borderColor: 'rgba(74,208,122,.28)' }}
          onClick={() => go('redeem')}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <span className="sc-pill">Free</span>
            <span style={{ fontSize: 13.5, fontWeight: 700 }}>Get Sweeps without paying</span>
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--t3)', lineHeight: 1.55 }}>
            Daily bonus, and a postal request that carries the same Sweeps value as a purchase. No
            purchase is ever necessary to enter or to redeem.
          </div>
        </button>
      </div>

      <div style={{ flex: 1, minHeight: 16 }} />

      <div
        style={{
          textAlign: 'center',
          fontSize: 10.5,
          color: 'var(--t4)',
          padding: '20px 24px 0',
          lineHeight: 1.6,
        }}
      >
        Weekly spend limit {usd(s.limits.spendWeekly)} · {usd(s.spentThisWeek)} used ·{' '}
        {usd(remaining)} left.{' '}
        <button onClick={() => go('account')} style={{ color: 'var(--accent)' }}>
          Adjust
        </button>
        <br />
        <br />
        Gold Coins are for play only and have no prize value. Sweeps Coins are never for sale.
        <br />
        <span className="sim-badge" style={{ marginTop: 8 }}>
          Simulation · no payment is taken
        </span>
      </div>

      {busy && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 70,
            background: 'rgba(6,4,10,.85)',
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
            Authorising {usd(busy.price)}
          </span>
        </div>
      )}

      {done && (
        <Sheet onClose={() => setDone(null)} label="Purchase complete">
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: '50%',
              background: 'var(--metal)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 18px',
              animation: 'slideChip .44s .06s var(--ease) both',
              fontFamily: 'var(--serif)',
              fontSize: 30,
              color: 'var(--ink)',
            }}
          >
            C
          </div>
          <div className="serif" style={{ textAlign: 'center', fontSize: 30, marginBottom: 6 }}>
            {done.gc.toLocaleString('en-US')} Gold added
          </div>
          <div
            style={{
              textAlign: 'center',
              fontSize: 12.5,
              color: 'var(--sweeps-hi)',
              marginBottom: 22,
              fontWeight: 700,
            }}
          >
            + {done.pack.sc} Sweeps Coins, free
          </div>

          <div className="list" style={{ marginBottom: 20 }}>
            {[
              ['Paid', usd(done.pack.price), 'var(--t1)'],
              ['Gold Coins', done.gc.toLocaleString('en-US'), 'var(--accent-hi)'],
              ['Free Sweeps', `${done.pack.sc} SC`, 'var(--sweeps-hi)'],
              ['Playthrough added', `${done.pack.sc} SC`, 'var(--t2)'],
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
              setDone(null);
              go('lobby');
            }}
          >
            Back to the floor
          </button>
          <button
            className="btn btn-quiet"
            style={{ marginTop: 10, height: 44 }}
            onClick={() => setDone(null)}
          >
            Stay in the store
          </button>
        </Sheet>
      )}
    </div>
  );
}

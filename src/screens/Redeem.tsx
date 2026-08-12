/* ============================================================
   REDEEM
   ------------------------------------------------------------
   Sweeps out, plus the free routes in. Both live on one screen
   on purpose: the no-purchase path is what makes the whole
   model a sweepstakes rather than gambling, so it is presented
   as a real option rather than a line in the terms.
   ============================================================ */

import { useState } from 'react';
import { useStore } from '../state/store';
import {
  AMOE_SC_PER_REQUEST,
  MIN_REDEEM,
  SC_PRIZE_VALUE,
  canRedeem,
  dailyReward,
  fmt,
  playthroughProgress,
  redeemableNow,
} from '../engine/currency';
import { usd } from '../engine/economy';
import { sfx } from '../juice/audio';
import { haptic } from '../juice/haptics';
import { Meter, Sheet } from '../components/bits';

export function Redeem() {
  const { s, d, go, toast } = useStore();
  const [phase, setPhase] = useState<null | 'busy' | 'done'>(null);
  const [sent, setSent] = useState(0);
  const [amoeOpen, setAmoeOpen] = useState(false);

  const gate = canRedeem(s.wallet, s.verified);
  const redeemable = redeemableNow(s.wallet);
  const progress = playthroughProgress(s.wallet, s.scAwarded);

  const today = new Date().toDateString();
  const dailyDone = s.dailyClaimed === today;
  const amoeDone = s.amoeClaimed === today;
  const reward = dailyReward(s.streak);

  const request = () => {
    if (phase) return;
    if (!gate.ok) {
      sfx.error();
      haptic.error();
      if (gate.reason === 'playthrough') {
        toast(`${fmt('SC', gate.remaining)} still to play through before redeeming.`);
      } else if (gate.reason === 'minimum') {
        toast(`Minimum redemption is ${fmt('SC', gate.need)}.`);
      } else {
        toast('Verify your identity to redeem.');
      }
      return;
    }
    setPhase('busy');
    setTimeout(() => {
      d({ t: 'redeem', sc: gate.amount });
      setSent(gate.amount);
      setPhase('done');
      sfx.cashout(2);
      haptic.cashout();
    }, 1300);
  };

  return (
    <div className="page" style={{ minHeight: '100%', display: 'flex', flexDirection: 'column' }}>
      <header style={{ padding: '58px 18px 6px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <button className="icon-btn" onClick={() => go('store')} aria-label="Back">
          ‹
        </button>
        <div style={{ fontSize: 15, fontWeight: 700 }}>Sweeps</div>
      </header>

      <div style={{ padding: '26px 24px 0', textAlign: 'center' }}>
        <div className="eyebrow" style={{ marginBottom: 10 }}>
          Redeemable now
        </div>
        <div
          className="serif num"
          style={{ fontSize: 58, lineHeight: 1, color: redeemable > 0 ? 'var(--sweeps-hi)' : 'var(--t2)' }}
        >
          {fmt('SC', redeemable)}
        </div>
        <div style={{ fontSize: 12, color: 'var(--t3)', marginTop: 10 }}>
          {redeemable > 0
            ? `≈ ${usd(redeemable * SC_PRIZE_VALUE)} in prizes`
            : `${fmt('SC', s.wallet.sc)} held · playthrough not finished`}
        </div>
      </div>

      {s.wallet.scPlaythrough > 0 && (
        <div style={{ padding: '24px 20px 0' }}>
          <div className="card">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                marginBottom: 10,
              }}
            >
              <span style={{ fontSize: 13.5, fontWeight: 700 }}>Playthrough</span>
              <span className="num" style={{ fontSize: 12, color: 'var(--sweeps-hi)', fontWeight: 700 }}>
                {fmt('SC', s.wallet.scPlaythrough)} to go
              </span>
            </div>
            <Meter pct={progress} sweeps />
            <div style={{ fontSize: 11.5, color: 'var(--t3)', marginTop: 10, lineHeight: 1.55 }}>
              Free Sweeps must be played through once before it can be redeemed. Every Sweeps you
              wager counts, win or lose — switch the coin mode to Sweeps and play any game.
            </div>
          </div>
        </div>
      )}

      <div style={{ padding: '14px 20px 0' }}>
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

        {!s.verified && (
          <button
            className="card"
            style={{
              width: '100%',
              marginTop: 12,
              textAlign: 'left',
              background: 'var(--accent-a08)',
              borderColor: 'var(--accent-a40)',
            }}
            onClick={() => {
              d({ t: 'verify' });
              sfx.win('nice');
              haptic.win();
              toast('Identity verified');
            }}
          >
            <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--accent-hi)', marginBottom: 5 }}>
              Verify to redeem
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--t2)', lineHeight: 1.55 }}>
              A one-time ID check. Required before any prize can be paid out — done once, not per
              redemption.
            </div>
          </button>
        )}
      </div>

      {/* ---- the free routes in ---- */}
      <div style={{ padding: '26px 20px 0' }}>
        <div className="eyebrow" style={{ marginBottom: 10 }}>
          Free Sweeps · no purchase necessary
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button
            className="card"
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              textAlign: 'left',
              opacity: dailyDone ? 0.55 : 1,
              borderColor: dailyDone ? 'var(--line-1)' : 'rgba(74,208,122,.35)',
            }}
            onClick={() => {
              if (dailyDone) return toast('Come back tomorrow to extend the streak');
              d({ t: 'claimDaily', gc: reward.gc, sc: reward.sc });
              sfx.deposit();
              haptic.win();
              toast(`Night ${s.streak + 1} · ${reward.gc.toLocaleString('en-US')} GC + ${reward.sc} SC`);
            }}
          >
            <span
              className="serif"
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: 'rgba(74,208,122,.14)',
                color: 'var(--sweeps-hi)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 20,
                flex: 'none',
              }}
            >
              {s.streak}
            </span>
            <span style={{ flex: 1 }}>
              <span style={{ display: 'block', fontSize: 14, fontWeight: 700 }}>Daily bonus</span>
              <span style={{ display: 'block', fontSize: 11.5, color: 'var(--t3)', marginTop: 2 }}>
                {dailyDone
                  ? 'Claimed tonight'
                  : `${reward.gc.toLocaleString('en-US')} GC + ${reward.sc} SC free`}
              </span>
            </span>
            {!dailyDone && <span className="sc-pill">Claim</span>}
          </button>

          <button
            className="card"
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              textAlign: 'left',
              opacity: amoeDone ? 0.55 : 1,
            }}
            onClick={() => setAmoeOpen(true)}
          >
            <span
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: 'var(--fill-3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 19,
                flex: 'none',
              }}
            >
              ✉
            </span>
            <span style={{ flex: 1 }}>
              <span style={{ display: 'block', fontSize: 14, fontWeight: 700 }}>Postal request</span>
              <span style={{ display: 'block', fontSize: 11.5, color: 'var(--t3)', marginTop: 2 }}>
                {amoeDone
                  ? 'One request already logged today'
                  : `${AMOE_SC_PER_REQUEST} SC by mail, free, same redemption rights`}
              </span>
            </span>
            <span style={{ fontSize: 14, color: 'var(--t4)' }}>›</span>
          </button>
        </div>
      </div>

      <div style={{ flex: 1, minHeight: 20 }} />

      <div style={{ padding: '24px 20px 40px' }}>
        <button
          className="btn"
          style={{
            background:
              gate.ok
                ? 'linear-gradient(180deg,var(--sweeps-hi),var(--sweeps-deep))'
                : 'var(--fill-2)',
            color: gate.ok ? 'var(--sweeps-ink)' : 'var(--t3)',
            border: gate.ok ? 'none' : '1px solid var(--line-1)',
            boxShadow: gate.ok ? '0 10px 30px rgba(74,208,122,.3)' : 'none',
          }}
          onClick={request}
          disabled={phase === 'busy'}
        >
          {phase === 'busy'
            ? 'Requesting…'
            : gate.ok
              ? `Redeem ${fmt('SC', gate.amount)}`
              : gate.reason === 'playthrough'
                ? `${fmt('SC', gate.remaining)} left to play through`
                : gate.reason === 'minimum'
                  ? `Minimum ${fmt('SC', MIN_REDEEM)}`
                  : 'Verify to redeem'}
        </button>
        <div
          style={{
            textAlign: 'center',
            fontSize: 10.5,
            color: 'var(--t4)',
            paddingTop: 14,
            lineHeight: 1.6,
          }}
        >
          1 SC redeems for {usd(SC_PRIZE_VALUE)} in prizes. Minimum {MIN_REDEEM} SC. Gold Coins have
          no prize value and cannot be redeemed.
        </div>
      </div>

      {phase === 'busy' && (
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
          }}
        >
          <span
            style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              border: '3px solid rgba(74,208,122,.22)',
              borderTopColor: 'var(--sweeps-hi)',
              animation: 'ring .8s linear infinite',
            }}
          />
          <span className="eyebrow" style={{ fontSize: 13 }}>
            Sending request
          </span>
        </div>
      )}

      {phase === 'done' && (
        <Sheet onClose={() => setPhase(null)} label="Redemption sent">
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: '50%',
              background: 'rgba(74,208,122,.14)',
              border: '1px solid rgba(74,208,122,.4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 18px',
              animation: 'slideChip .44s .06s var(--ease) both',
            }}
          >
            <span style={{ fontSize: 26, color: 'var(--sweeps-hi)', lineHeight: 1 }}>↑</span>
          </div>
          <div className="serif" style={{ textAlign: 'center', fontSize: 30, marginBottom: 6 }}>
            {usd(sent * SC_PRIZE_VALUE)} on its way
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
            {fmt('SC', sent)} redeemed. Visa ···· 4417 · arrives in 1–3 business days.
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

      {amoeOpen && (
        <Sheet onClose={() => setAmoeOpen(false)} label="Postal request">
          <div className="serif" style={{ fontSize: 26, marginBottom: 6 }}>
            Free entry by mail
          </div>
          <p style={{ fontSize: 12.5, color: 'var(--t3)', lineHeight: 1.6, marginTop: 0 }}>
            Send a hand-written postcard with your name, address, email and account ID to the address
            below. Each valid request receives{' '}
            <b style={{ color: 'var(--sweeps-hi)' }}>{AMOE_SC_PER_REQUEST} Sweeps Coins</b>, free,
            with exactly the same redemption rights as Sweeps bundled with a purchase. One request
            per person per day. No purchase necessary, and purchasing does not improve your odds.
          </p>
          <div
            className="card"
            style={{
              fontFamily: 'ui-monospace, monospace',
              fontSize: 12,
              lineHeight: 1.7,
              color: 'var(--t2)',
              marginBottom: 16,
            }}
          >
            VELOUR FREE ENTRY
            <br />
            PO BOX 4417
            <br />
            WILMINGTON, DE 19801
          </div>
          <button
            className="btn btn-ghost"
            disabled={amoeDone}
            onClick={() => {
              d({ t: 'claimAmoe', sc: AMOE_SC_PER_REQUEST });
              setAmoeOpen(false);
              sfx.deposit();
              haptic.win();
              toast(`Postal request credited · ${AMOE_SC_PER_REQUEST} SC`);
            }}
          >
            {amoeDone ? 'Already logged today' : 'Simulate a delivered request'}
          </button>
          <button className="btn btn-quiet" style={{ marginTop: 10 }} onClick={() => setAmoeOpen(false)}>
            Close
          </button>
        </Sheet>
      )}
    </div>
  );
}

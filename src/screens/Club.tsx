import { useStore } from '../state/store';
import { bandOf, nextTier, tierOf, tierProgress, TIERS } from '../engine/economy';
import { Meter } from '../components/bits';
import { HeatRail } from '../components/HeatRail';
import { sfx } from '../juice/audio';
import { haptic } from '../juice/haptics';

const PERKS = [
  { id: 'cb', title: 'Cashback boost', sub: 'Lift weekly cashback by 0.6% for 7 days', pts: 2500 },
  { id: 'bc', title: '5 SC free', sub: 'Playthrough applies, as with any free Sweeps', pts: 1200 },
  { id: 'fs', title: '50 midnight spins', sub: 'On Gilded Ember at 2,000 GC', pts: 800 },
  { id: 'host', title: 'Named host line', sub: 'Platinum tier required', pts: null as number | null },
];

export function Club() {
  const { s, d, toast } = useStore();
  const tier = tierOf(s.points);
  const next = nextTier(s.points);
  const pct = tierProgress(s.points);
  const band = bandOf(s.heat);

  return (
    <div className="page">
      <header
        className="appbar"
        style={{ background: 'linear-gradient(180deg,var(--aubergine-hi),rgba(10,8,16,.94))' }}
      >
        <div className="screen-title">Velour Club</div>
      </header>

      <div style={{ padding: '6px 20px 0' }}>
        <div
          style={{
            borderRadius: 22,
            padding: 22,
            background: 'linear-gradient(140deg,#3C2A12 0%,#1A1220 55%,#120A1C 100%)',
            border: '1px solid var(--accent-a40)',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <span
            aria-hidden
            style={{
              position: 'absolute',
              right: -30,
              top: -30,
              width: 160,
              height: 160,
              borderRadius: '50%',
              background: 'radial-gradient(circle,var(--accent-a22),transparent 70%)',
            }}
          />
          <div style={{ position: 'relative' }}>
            <div className="eyebrow">Current tier</div>
            <div
              className="serif"
              style={{ fontSize: 42, color: 'var(--accent-hi)', lineHeight: 1.1, margin: '4px 0 18px' }}
            >
              {tier.name}
            </div>
            <Meter pct={pct} />
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 11.5,
                color: 'var(--t2)',
                marginTop: 10,
              }}
            >
              <span className="num">{s.points.toLocaleString('en-US')} pts</span>
              <span className="num">
                {next
                  ? `${(next.at - s.points).toLocaleString('en-US')} to ${next.name}`
                  : 'Top tier reached'}
              </span>
            </div>
          </div>
        </div>

        <div style={{ marginTop: 14 }}>
          <HeatRail />
        </div>

        <div
          style={{
            marginTop: 10,
            fontSize: 11.5,
            color: 'var(--t3)',
            lineHeight: 1.55,
            padding: '0 2px',
          }}
        >
          Room heat is at <b style={{ color: 'var(--accent-hi)' }}>{band.label}</b>, earning{' '}
          <b style={{ color: 'var(--accent-hi)' }}>{band.mult}× club points</b> on every stake. Heat
          affects points and cashback only — the reels, the wheel and the rope are identical at every
          heat level.
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 16 }}>
          <div className="card" style={{ padding: 16 }}>
            <div className="serif" style={{ fontSize: 30, color: 'var(--accent-hi)' }}>
              {(tier.cashback * 100).toFixed(1)}%
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--t3)', marginTop: 3 }}>Weekly cashback</div>
          </div>
          <button
            className="card"
            style={{
              padding: 16,
              textAlign: 'left',
              borderColor: s.cashbackReady > 0 ? 'var(--accent-a40)' : 'var(--line-1)',
            }}
            onClick={() => {
              if (s.cashbackReady <= 0) return toast('Next cashback lands Monday');
              const amt = s.cashbackReady * 1000;
              d({ t: 'claimCashback' });
              sfx.deposit();
              haptic.win();
              toast(`${amt.toLocaleString('en-US')} GC cashback added`);
            }}
          >
            <div className="serif" style={{ fontSize: 30, color: 'var(--accent-hi)' }}>
              {(s.cashbackReady * 1000).toLocaleString('en-US')}
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--t3)', marginTop: 3 }}>
              {s.cashbackReady > 0 ? 'Gold cashback ready' : 'Claimed'}
            </div>
          </button>
        </div>

        <div className="serif" style={{ fontSize: 22, margin: '26px 0 12px' }}>
          Redeem points
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {PERKS.map((p) => {
            const done = s.claimedPerks.includes(p.id);
            const locked = p.pts === null;
            const afford = !locked && s.points >= p.pts!;
            return (
              <button
                key={p.id}
                onClick={() => {
                  if (locked) return toast('Reach Platinum to unlock a host');
                  if (done) return toast('Already redeemed this week');
                  if (!afford)
                    return toast(
                      `Need ${(p.pts! - s.points).toLocaleString('en-US')} more points`,
                    );
                  d({ t: 'redeemPerk', id: p.id, cost: p.pts! });
                  sfx.win('nice');
                  haptic.win();
                  toast(`${p.title} redeemed`);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  borderRadius: 16,
                  background: 'var(--fill-1)',
                  border: '1px solid var(--line-1)',
                  padding: '14px 16px',
                  opacity: locked || done ? 0.55 : 1,
                  textAlign: 'left',
                  width: '100%',
                }}
              >
                <span style={{ flex: 1 }}>
                  <span style={{ display: 'block', fontSize: 14, fontWeight: 700 }}>{p.title}</span>
                  <span style={{ display: 'block', fontSize: 11.5, color: 'var(--t3)', marginTop: 2 }}>
                    {p.sub}
                  </span>
                </span>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 800,
                    whiteSpace: 'nowrap',
                    padding: '8px 13px',
                    borderRadius: 20,
                    color: locked || done ? 'var(--t4)' : afford ? 'var(--accent-hi)' : 'var(--t3)',
                    border: `1px solid ${locked || done ? 'var(--line-2)' : afford ? 'var(--accent-a40)' : 'var(--line-2)'}`,
                  }}
                >
                  {locked ? 'Locked' : done ? 'Redeemed' : `${p.pts!.toLocaleString('en-US')} pts`}
                </span>
              </button>
            );
          })}
        </div>

        <div className="serif" style={{ fontSize: 22, margin: '26px 0 12px' }}>
          Tiers
        </div>
        <div className="list">
          {TIERS.map((t) => (
            <div
              key={t.id}
              className="list-row"
              style={{ background: t.id === tier.id ? 'var(--accent-a08)' : undefined }}
            >
              <div style={{ flex: 1 }}>
                <div className="rt" style={{ color: t.id === tier.id ? 'var(--accent-hi)' : undefined }}>
                  {t.name}
                </div>
                <div className="rs">{t.perk}</div>
              </div>
              <div className="num" style={{ fontSize: 12, color: 'var(--t3)', textAlign: 'right' }}>
                <div>{(t.cashback * 100).toFixed(1)}%</div>
                <div style={{ fontSize: 10.5, color: 'var(--t4)' }}>
                  {t.at.toLocaleString('en-US')} pts
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rg-foot">
        Cashback is paid in Gold on net losses, not turnover. Gold has no prize value — cashback is
        a refund of play time, not of money.
      </div>
    </div>
  );
}

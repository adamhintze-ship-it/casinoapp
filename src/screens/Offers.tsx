import { useStore } from '../state/store';
import { fmt } from '../engine/currency';
import { Meter } from '../components/bits';
import { sfx } from '../juice/audio';
import { haptic } from '../juice/haptics';

export function Offers() {
  const { s, d, go, toast } = useStore();
  const playthroughLeft = s.wallet.scPlaythrough;
  const wagerPct = s.scAwarded > 0 ? 1 - playthroughLeft / s.scAwarded : 1;

  const offers = [
    {
      id: 'tourney',
      mark: '★',
      title: 'Ascent tournament',
      sub: '25,000 SC prize pool · ends Sunday · ranked by best multiplier held',
      cta: 'Join',
      bg: 'linear-gradient(150deg,#5A3A12,#1E1408)',
      go: () => {
        toast('Entered · currently ranked 214th');
        d({ t: 'go', screen: 'ascent' });
      },
    },
    {
      id: 'refer',
      mark: '♦',
      title: 'Refer a friend',
      sub: '25 SC free when they join and play through their first pack',
      cta: 'Invite',
      bg: 'linear-gradient(150deg,#123A2C,#08170F)',
      go: () => toast('Invite link copied'),
    },
    {
      id: 'cashback',
      mark: '↺',
      title: 'Heat cashback',
      sub: 'Club points multiply with room heat — up to 2.2× at Blazing',
      cta: 'Club',
      bg: 'linear-gradient(150deg,#3A2352,#160C22)',
      go: () => d({ t: 'go', screen: 'club' }),
    },
  ];

  return (
    <div className="page">
      <header className="appbar flat">
        <div className="screen-title">Offers</div>
      </header>

      <div style={{ padding: '4px 20px 0', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div
          style={{
            position: 'relative',
            borderRadius: 20,
            overflow: 'hidden',
            background: 'linear-gradient(130deg,#4A1526,#22102E 60%,#120A1C)',
            border: '1px solid var(--accent-a22)',
            padding: 20,
          }}
          className="sweep"
        >
          <div style={{ position: 'relative' }}>
            <div className="eyebrow" style={{ marginBottom: 10 }}>
              Weekend reload
            </div>
            <div className="serif" style={{ fontSize: 36, lineHeight: 1.05, marginBottom: 8 }}>
              3× Gold
              <br />on your first pack
            </div>
            <div style={{ fontSize: 12, color: 'var(--t2)', lineHeight: 1.5, marginBottom: 16 }}>
              Any pack, once. Gold is for play and has no prize value. The free Sweeps that comes
              with a pack is never multiplied and never sold — and you can get Sweeps free without
              buying anything at all.
            </div>
            <button
              className="btn btn-primary"
              style={{ height: 44, width: 'auto', padding: '0 22px', display: 'inline-flex' }}
              onClick={() => {
                sfx.press();
                haptic.tap();
                go('store');
              }}
            >
              Open the store
            </button>
          </div>
        </div>

        <div className="card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              marginBottom: 12,
            }}
          >
            <div style={{ fontSize: 15, fontWeight: 700 }}>Sweeps playthrough</div>
            <div
              className="num"
              style={{ fontSize: 12, color: 'var(--sweeps-hi)', fontWeight: 700 }}
            >
              {fmt('SC', playthroughLeft)} to go
            </div>
          </div>
          <Meter pct={wagerPct} sweeps />
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 11.5,
              color: 'var(--t3)',
              marginTop: 8,
            }}
          >
            <span className="num">
              {fmt('SC', Math.max(0, s.scAwarded - playthroughLeft))} of {fmt('SC', s.scAwarded)}{' '}
              played through
            </span>
            <span className="num">{Math.round(wagerPct * 100)}%</span>
          </div>
        </div>

        {offers.map((o) => (
          <button
            key={o.id}
            onClick={() => {
              sfx.press();
              haptic.tap();
              o.go();
            }}
            style={{
              display: 'flex',
              gap: 14,
              alignItems: 'center',
              borderRadius: 18,
              background: 'var(--fill-1)',
              border: '1px solid var(--line-1)',
              padding: 14,
              textAlign: 'left',
              width: '100%',
            }}
          >
            <span
              className="serif"
              style={{
                width: 60,
                height: 60,
                borderRadius: 14,
                background: o.bg,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 26,
                flex: 'none',
              }}
            >
              {o.mark}
            </span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'block', fontSize: 14.5, fontWeight: 700, marginBottom: 3 }}>
                {o.title}
              </span>
              <span style={{ display: 'block', fontSize: 11.5, color: 'var(--t3)', lineHeight: 1.45 }}>
                {o.sub}
              </span>
            </span>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', whiteSpace: 'nowrap' }}>
              {o.cta}
            </span>
          </button>
        ))}
      </div>

      <div className="rg-foot">
        In plain words: free Sweeps must be wagered once before it can be redeemed, and every
        Sweeps you stake counts toward that — win or lose. Gold never needs playing through because
        Gold can never be redeemed.
      </div>
    </div>
  );
}

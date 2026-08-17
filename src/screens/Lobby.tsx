import { useStore } from '../state/store';
import { GAMES, LIVE_TABLES, byId, screenFor, type Game } from '../catalog';
import { moneyShort, tierOf, duration } from '../engine/economy';
import { dailyReward } from '../engine/currency';
import { Odometer } from '../components/bits';
import { HeatRail } from '../components/HeatRail';
import { CurrencyToggle } from '../components/CurrencyToggle';
import { sfx } from '../juice/audio';
import { haptic } from '../juice/haptics';
import type { Screen } from '../state/types';

export function Lobby() {
  const { s, d, go, toast, money } = useStore();
  const hero = byId('the-ascent');
  const tier = tierOf(s.points);
  const hour = new Date().getHours();
  const greeting = hour < 5 ? 'Still up' : hour < 12 ? 'Morning' : hour < 18 ? 'Afternoon' : 'Good evening';

  const open = (g: Game) => {
    sfx.press();
    haptic.tap();
    d({ t: 'touchGame', id: g.id });
    go(screenFor(g) as Screen);
  };

  const dailyDone = s.dailyClaimed === new Date().toDateString();

  return (
    <div className="page">
      <header className="appbar">
        <div className="appbar-row">
          <div className="avatar">V</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="eyebrow" style={{ fontSize: 11, letterSpacing: '.16em' }}>
              {greeting}
            </div>
            <div style={{ fontSize: 15, fontWeight: 700 }}>
              Marcus · {tier.name}
            </div>
          </div>
          <button className="balance-pill" onClick={() => go('store')} aria-label="Coin store">
            <span className="amt">Store</span>
            <span className="plus">+</span>
          </button>
        </div>
      </header>

      <div style={{ padding: '4px 20px 0' }}>
        <CurrencyToggle />
      </div>

      <div style={{ padding: '12px 20px 0' }}>
        <HeatRail />
      </div>

      {/* ---- hero: the signature game ---- */}
      <div style={{ padding: '14px 20px 0' }}>
        <button
          onClick={() => open(hero)}
          style={{
            position: 'relative',
            width: '100%',
            borderRadius: 22,
            overflow: 'hidden',
            height: 214,
            background: 'linear-gradient(135deg,#4A1526 0%,#2A0F33 48%,#120A1C 100%)',
            border: '1px solid var(--accent-a22)',
            textAlign: 'left',
          }}
        >
          <span
            aria-hidden
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'radial-gradient(70% 120% at 82% 18%, var(--accent-a22), transparent 62%)',
            }}
          />
          <span
            aria-hidden
            className="serif"
            style={{
              position: 'absolute',
              right: -18,
              bottom: -54,
              fontSize: 210,
              lineHeight: 0.8,
              color: 'hsl(var(--hue) var(--sat) 60% / .13)',
              animation: 'pulseGlow 5s ease-in-out infinite',
            }}
          >
            ↗
          </span>
          <span
            aria-hidden
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(100deg,transparent 34%,hsl(var(--hue) var(--sat) 84% / .16) 50%,transparent 66%)',
              backgroundSize: '220% 100%',
              animation: 'shimmer calc(5.5s * var(--tempo)) linear infinite',
            }}
          />
          <span
            style={{
              position: 'relative',
              padding: 20,
              height: '100%',
              boxSizing: 'border-box',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'flex-end',
            }}
          >
            <span
              style={{
                alignSelf: 'flex-start',
                fontSize: 10,
                letterSpacing: '.18em',
                textTransform: 'uppercase',
                color: 'var(--ink)',
                background: 'var(--accent)',
                padding: '5px 10px',
                borderRadius: 20,
                fontWeight: 800,
                marginBottom: 'auto',
              }}
            >
              Only here
            </span>
            <span className="serif" style={{ fontSize: 38, lineHeight: 1.02, marginBottom: 6 }}>
              The Ascent
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12, color: 'var(--t2)' }}>
              <span>Climb · cash out · or lose it</span>
              <span style={{ color: 'var(--accent-hi)', fontWeight: 800 }}>99% RTP</span>
            </span>
          </span>
        </button>
      </div>

      {/* ---- nightly streak ---- */}
      <div style={{ padding: '14px 20px 0' }}>
        <button
          onClick={() => {
            if (dailyDone) return toast('Come back tomorrow to extend the streak');
            const r = dailyReward(s.streak);
            d({ t: 'claimDaily', gc: r.gc, sc: r.sc });
            sfx.deposit();
            haptic.win();
            toast(`Night ${s.streak + 1} · ${r.gc.toLocaleString('en-US')} GC + ${r.sc} SC`);
          }}
          className="card"
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            textAlign: 'left',
            opacity: dailyDone ? 0.55 : 1,
            borderColor: dailyDone ? 'var(--line-1)' : 'var(--accent-a40)',
          }}
        >
          <span
            className="serif"
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              background: 'var(--accent-a14)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 20,
              color: 'var(--accent-hi)',
              flex: 'none',
            }}
          >
            {s.streak}
          </span>
          <span style={{ flex: 1 }}>
            <span style={{ display: 'block', fontSize: 14, fontWeight: 700 }}>Nightly streak</span>
            <span style={{ display: 'block', fontSize: 11.5, color: 'var(--t3)', marginTop: 2 }}>
              {dailyDone
                ? 'Claimed tonight'
                : `${dailyReward(s.streak).gc.toLocaleString('en-US')} GC + ${dailyReward(s.streak).sc} SC free`}
            </span>
          </span>
          {!dailyDone && (
            <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--accent-hi)' }}>Claim</span>
          )}
        </button>
      </div>

      {/* ---- jackpot ticker ---- */}
      <div style={{ padding: '12px 20px 0' }}>
        <button
          onClick={() => open(byId('midnight-velvet'))}
          className="jackpot-bar sweep"
          style={{ margin: 0, width: '100%' }}
        >
          <span className="eyebrow" style={{ position: 'relative' }}>
            Grand
          </span>
          <Odometer className="v" value={s.jackpot} format={moneyShort} />
        </button>
      </div>

      <div className="sec">
        <h2>On the floor</h2>
        <button className="more" onClick={() => go('browse')}>
          See all
        </button>
      </div>
      <div className="row-scroll" style={{ gap: 12, padding: '0 20px' }}>
        {GAMES.filter((g) => g.kind === 'slot')
          .slice(0, 6)
          .map((g, i) => (
            <button
              key={g.id}
              className="game-card"
              style={{ width: 132, animation: `riseIn .5s ${i * 0.05}s var(--ease) both` }}
              onClick={() => open(g)}
            >
              <span
                className="tile"
                style={{ height: 168, background: g.bg, fontSize: 64, display: 'flex' }}
              >
                {g.mark}
                <span className="tag">{g.tag}</span>
              </span>
              <span className="nm" style={{ display: 'block' }}>
                {g.name}
              </span>
              <span className="mt">RTP {(g.rtp * 100).toFixed(1)}%</span>
            </button>
          ))}
      </div>

      <div className="sec">
        <h2>Live tables</h2>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--t3)' }}>
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: 3,
              background: 'var(--up)',
              animation: 'pulseGlow 2s infinite',
            }}
          />
          412 seated
        </span>
      </div>
      <div className="row-scroll" style={{ gap: 12, padding: '0 20px' }}>
        {LIVE_TABLES.map((t) => (
          <button
            key={t.id}
            onClick={() => open(t)}
            style={{
              flex: 'none',
              width: 200,
              height: 124,
              borderRadius: 16,
              background: t.bg,
              border: '1px solid var(--line-1)',
              padding: 14,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              textAlign: 'left',
            }}
          >
            <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span
                style={{
                  fontSize: 9.5,
                  letterSpacing: '.14em',
                  textTransform: 'uppercase',
                  background: 'rgba(0,0,0,.4)',
                  padding: '4px 8px',
                  borderRadius: 6,
                }}
              >
                Live
              </span>
              <span style={{ fontSize: 11, color: 'var(--t2)' }}>{t.seats}</span>
            </span>
            <span>
              <span className="serif" style={{ display: 'block', fontSize: 22, lineHeight: 1.1 }}>
                {t.name}
              </span>
              <span style={{ display: 'block', fontSize: 11, color: 'var(--t3)', marginTop: 3 }}>
                {t.limits}
              </span>
            </span>
          </button>
        ))}
      </div>

      <div className="sec">
        <h2>Back to</h2>
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr 1fr',
          gap: 12,
          padding: '0 20px',
        }}
      >
        {s.recentGames.slice(0, 6).map((id, i) => {
          const g = byId(id);
          return (
            <button
              key={id}
              className="game-card"
              style={{ animation: `riseIn .5s ${i * 0.04}s var(--ease) both` }}
              onClick={() => open(g)}
            >
              <span
                className="tile"
                style={{ aspectRatio: '1', background: g.bg, fontSize: 38, display: 'flex' }}
              >
                {g.mark}
              </span>
              <span style={{ display: 'block', fontSize: 11.5, fontWeight: 600, marginTop: 7 }}>
                {g.name}
              </span>
            </button>
          );
        })}
      </div>

      <div className="rg-foot">
        Play responsibly · 18+. Session {duration(Date.now() - s.sessionStart)} · net{' '}
        <b style={{ color: s.netThisSession >= 0 ? 'var(--up)' : 'var(--down)' }}>
          {s.netThisSession >= 0 ? '+' : '−'}
          {money(Math.abs(s.netThisSession))}
        </b>
        . Set limits in{' '}
        <button onClick={() => go('account')} style={{ color: 'var(--accent)' }}>
          Account
        </button>
        . <span className="sim-badge">Simulation</span>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { useStore } from '../state/store';
import { usd } from '../engine/economy';
import { fmt } from '../engine/currency';
import { sfx } from '../juice/audio';
import { haptic } from '../juice/haptics';

const SPEND_STEPS = [10, 25, 50, 100, 250];
const LOSS_STEPS = [10, 25, 50, 100, 250];

export function Onboarding() {
  const { s, d, toast } = useStore();
  const [step, setStep] = useState(1);
  const [dep, setDep] = useState(100);
  const [loss, setLoss] = useState(100);
  const [check, setCheck] = useState(60);

  const titles = ['Welcome to Velour', "Verify it's you", 'Set your guardrails'];
  const bodies = [
    'An after-hours room that gets hotter the longer you stay. Play in Gold Coins for fun, or in Sweeps Coins — which you never buy, and can redeem for real prizes.',
    'A one-time check keeps your winnings payable and your account yours. Nothing is shared with third parties.',
    'Decide now what a good session looks like, while nothing is on the line. You can tighten these any time; loosening always takes 24 hours.',
  ];
  const ctas = ['Continue', 'Start verification', 'Enter the room'];

  const next = () => {
    sfx.press();
    haptic.tap();
    if (step < 3) return setStep(step + 1);
    d({
      t: 'setLimits',
      limits: { ...s.limits, spendWeekly: dep, scLossWeekly: loss, realityCheckMin: check },
      immediate: true,
    });
    d({ t: 'onboarded' });
    toast('Limits saved. Have a good night.');
  };

  return (
    <div
      style={{
        minHeight: '100%',
        padding: '96px 26px 40px',
        background: 'linear-gradient(180deg,var(--aubergine-hi) 0%,var(--panel) 58%)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div style={{ display: 'flex', gap: 6, marginBottom: 38 }}>
        {[1, 2, 3].map((i) => (
          <span
            key={i}
            style={{
              flex: 1,
              height: 3,
              borderRadius: 2,
              background: step >= i ? 'var(--accent)' : 'rgba(255,255,255,.14)',
              transition: 'background .3s linear',
            }}
          />
        ))}
      </div>

      <div
        className="serif"
        style={{
          fontSize: 15,
          letterSpacing: '.32em',
          textTransform: 'uppercase',
          color: 'var(--accent)',
          marginBottom: 14,
        }}
      >
        Velour
      </div>
      <div
        className="serif"
        style={{ fontSize: 44, lineHeight: 1.04, letterSpacing: '-.01em', marginBottom: 12 }}
      >
        {titles[step - 1]}
      </div>
      <div
        style={{
          fontSize: 14.5,
          lineHeight: 1.55,
          color: 'var(--t2)',
          maxWidth: 310,
          marginBottom: 34,
        }}
      >
        {bodies[step - 1]}
      </div>

      {step === 1 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Field label="Email" value="m.arden@mailbox.co" />
          <Field label="Mobile" value="+1 (___) ___ ____" dim />
          <div style={{ display: 'flex', gap: 11, alignItems: 'flex-start', padding: '6px 2px', marginTop: 4 }}>
            <span
              style={{
                width: 20,
                height: 20,
                borderRadius: 6,
                background: 'var(--accent)',
                color: 'var(--ink)',
                fontSize: 12,
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flex: 'none',
              }}
            >
              ✓
            </span>
            <span style={{ fontSize: 12.5, lineHeight: 1.5, color: 'var(--t3)' }}>
              I am 18+ and accept the Terms, Privacy Policy and Responsible Gaming rules.
            </span>
          </div>
        </div>
      )}

      {step === 2 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div
            style={{
              border: '1px dashed var(--accent-a40)',
              borderRadius: 18,
              padding: '30px 20px',
              textAlign: 'center',
              background: 'var(--accent-a08)',
            }}
          >
            <div className="serif" style={{ fontSize: 30, color: 'var(--accent)', marginBottom: 8 }}>
              ID
            </div>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>Scan a government ID</div>
            <div style={{ fontSize: 12, color: 'var(--t3)', lineHeight: 1.5 }}>
              Passport, driver's licence or national ID. Takes about 40 seconds.
            </div>
          </div>
          <Check label="Address confirmed" sub="Matched to your mobile number" done />
          <Check label="Selfie check" sub="Liveness verification" />
        </div>
      )}

      {step === 3 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Picker
            label="Weekly spend limit"
            steps={SPEND_STEPS}
            value={dep}
            onChange={setDep}
            fmt={usd}
          />
          <Picker
            label="Weekly Sweeps loss limit"
            steps={LOSS_STEPS}
            value={loss}
            onChange={setLoss}
            fmt={(v) => fmt('SC', v).replace('.00', '')}
          />
          <Picker
            label="Remind me every"
            steps={[15, 30, 60, 120]}
            value={check}
            onChange={setCheck}
            fmt={(v) => `${v}m`}
          />
        </div>
      )}

      <div style={{ flex: 1, minHeight: 24 }} />

      <button className="btn btn-primary" onClick={next}>
        {ctas[step - 1]}
      </button>
      <button
        onClick={() => {
          d({ t: 'onboarded' });
        }}
        style={{ textAlign: 'center', padding: '16px 0 0', fontSize: 12.5, color: 'var(--t4)' }}
      >
        Skip for now
      </button>
    </div>
  );
}

const Field = ({ label, value, dim }: { label: string; value: string; dim?: boolean }) => (
  <div
    style={{
      background: 'var(--fill-2)',
      border: `1px solid ${dim ? 'var(--line-1)' : 'var(--accent-a22)'}`,
      borderRadius: 14,
      padding: '14px 16px',
    }}
  >
    <div className="eyebrow" style={{ fontSize: 10.5, letterSpacing: '.14em', marginBottom: 5 }}>
      {label}
    </div>
    <div style={{ fontSize: 16, fontWeight: 600, color: dim ? 'var(--t3)' : 'var(--t1)' }}>{value}</div>
  </div>
);

const Check = ({ label, sub, done }: { label: string; sub: string; done?: boolean }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      background: 'var(--fill-2)',
      borderRadius: 14,
      padding: '14px 16px',
    }}
  >
    <span
      style={{
        width: 26,
        height: 26,
        borderRadius: 13,
        background: done ? 'rgba(110,208,120,.16)' : 'transparent',
        border: done ? 'none' : '2px solid var(--accent-a40)',
        color: 'var(--up)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 13,
        fontWeight: 800,
        flex: 'none',
      }}
    >
      {done ? '✓' : ''}
    </span>
    <span style={{ flex: 1 }}>
      <span style={{ display: 'block', fontSize: 14, fontWeight: 600 }}>{label}</span>
      <span style={{ display: 'block', fontSize: 11.5, color: 'var(--t3)' }}>{sub}</span>
    </span>
  </div>
);

function Picker({
  label,
  steps,
  value,
  onChange,
  fmt,
}: {
  label: string;
  steps: number[];
  value: number;
  onChange: (v: number) => void;
  fmt: (v: number) => string;
}) {
  return (
    <div className="card" style={{ padding: '14px 16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
        <span style={{ fontSize: 13.5, fontWeight: 700 }}>{label}</span>
        <span className="serif" style={{ fontSize: 22, color: 'var(--accent-hi)' }}>
          {fmt(value)}
        </span>
      </div>
      <div style={{ display: 'flex', gap: 7 }}>
        {steps.map((v) => (
          <button
            key={v}
            className="chip"
            data-on={value === v ? '1' : '0'}
            style={{ flex: 1, justifyContent: 'center', textAlign: 'center', padding: '8px 4px', fontSize: 11.5 }}
            onClick={() => {
              sfx.tap();
              onChange(v);
            }}
          >
            {fmt(v)}
          </button>
        ))}
      </div>
    </div>
  );
}

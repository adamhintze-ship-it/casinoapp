/* ============================================================
   VELOUR — SOUND
   ------------------------------------------------------------
   Every sound in the app is synthesised at runtime from
   oscillators and shaped noise. No audio files ship, which
   keeps the bundle tiny and lets pitch and timbre respond to
   game state — reel stops climb in pitch across the five reels,
   and the win fanfare adds chord tones as the tier escalates.
   ============================================================ */

type Ctx = AudioContext & { _velourMaster?: GainNode };

let ctx: Ctx | null = null;
let master: GainNode | null = null;
let enabled = true;

function ac(): Ctx | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC() as Ctx;
    master = ctx.createGain();
    master.gain.value = 0.5;
    // A touch of glue so layered voices sit together.
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 5;
    comp.attack.value = 0.003;
    comp.release.value = 0.16;
    master.connect(comp).connect(ctx.destination);
  }
  return ctx;
}

/** Browsers require a gesture before audio starts. */
export function unlockAudio(): void {
  const c = ac();
  if (c && c.state === 'suspended') void c.resume();
}

export function setSound(on: boolean): void {
  enabled = on;
  if (master) master.gain.value = on ? 0.5 : 0;
}

export const soundEnabled = () => enabled;

interface ToneOpts {
  freq: number;
  dur?: number;
  type?: OscillatorType;
  gain?: number;
  /** glide to this frequency across the note */
  to?: number;
  delay?: number;
  attack?: number;
  /** simple lowpass on the voice */
  cutoff?: number;
}

function tone(o: ToneOpts): void {
  const c = ac();
  if (!c || !master || !enabled) return;
  const t0 = c.currentTime + (o.delay ?? 0);
  const dur = o.dur ?? 0.16;
  const atk = o.attack ?? 0.004;
  const peak = o.gain ?? 0.2;

  const osc = c.createOscillator();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.freq, t0);
  if (o.to !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.to), t0 + dur);

  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  let node: AudioNode = osc;
  if (o.cutoff) {
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = o.cutoff;
    node = osc.connect(f);
  }
  node.connect(g).connect(master);

  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur = 0.1, gain = 0.14, cutoff = 1800, delay = 0, sweepTo?: number): void {
  const c = ac();
  if (!c || !master || !enabled) return;
  const t0 = c.currentTime + delay;
  const frames = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, frames, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < frames; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / frames);

  const src = c.createBufferSource();
  src.buffer = buf;

  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(cutoff, t0);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(Math.max(60, sweepTo), t0 + dur);

  const g = c.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  src.connect(f).connect(g).connect(master);
  src.start(t0);
}

/* ---------- the kit ----------------------------------------- */

const MAJ = [0, 4, 7, 12, 16, 19, 24];
const semi = (root: number, n: number) => root * Math.pow(2, n / 12);

export const sfx = {
  tap: () => tone({ freq: 660, dur: 0.045, type: 'triangle', gain: 0.07 }),

  press: () => {
    tone({ freq: 320, to: 180, dur: 0.07, type: 'triangle', gain: 0.12 });
    noise(0.05, 0.05, 2400);
  },

  chip: () => {
    noise(0.06, 0.12, 5200, 0, 900);
    tone({ freq: 1400, to: 900, dur: 0.07, type: 'sine', gain: 0.09 });
  },

  /** Reel stop — pitch climbs across the five reels. */
  reelStop: (index: number) => {
    const f = 150 * Math.pow(1.09, index);
    tone({ freq: f, to: f * 0.55, dur: 0.16, type: 'square', gain: 0.16, cutoff: 900 });
    noise(0.08, 0.1, 1400, 0, 300);
  },

  spinLoop: () => {
    tone({ freq: 90, to: 130, dur: 0.28, type: 'sawtooth', gain: 0.05, cutoff: 500 });
  },

  /** Rising drone while a scatter trigger is still live. */
  anticipate: () => {
    tone({ freq: 220, to: 660, dur: 1.1, type: 'sawtooth', gain: 0.09, cutoff: 1200 });
    tone({ freq: 223, to: 668, dur: 1.1, type: 'sawtooth', gain: 0.07, cutoff: 1200 });
  },

  coin: (i = 0) => {
    const f = 1200 + ((i * 137) % 500);
    tone({ freq: f, to: f * 1.6, dur: 0.09, type: 'sine', gain: 0.09, delay: i * 0.035 });
  },

  /** Escalating fanfare: more chord tones the bigger the tier. */
  win: (tier: 'small' | 'nice' | 'big' | 'mega' | 'epic') => {
    const root = 440;
    const notes = { small: 2, nice: 3, big: 4, mega: 6, epic: 7 }[tier];
    const gain = { small: 0.1, nice: 0.13, big: 0.16, mega: 0.19, epic: 0.22 }[tier];
    for (let i = 0; i < notes; i++) {
      tone({
        freq: semi(root, MAJ[i]!),
        dur: tier === 'epic' ? 0.5 : 0.28,
        type: 'triangle',
        gain,
        delay: i * (tier === 'epic' ? 0.075 : 0.055),
      });
      if (tier === 'mega' || tier === 'epic') {
        tone({
          freq: semi(root / 2, MAJ[i]!),
          dur: 0.5,
          type: 'sine',
          gain: gain * 0.7,
          delay: i * 0.075,
        });
      }
    }
    if (tier === 'epic') {
      noise(0.9, 0.1, 7000, 0.1, 500);
      tone({ freq: 60, to: 40, dur: 0.8, type: 'sine', gain: 0.24 });
    }
  },

  jackpot: () => {
    for (let i = 0; i < 10; i++) {
      tone({
        freq: semi(440, MAJ[i % MAJ.length]! + (i >= 7 ? 12 : 0)),
        dur: 0.7,
        type: 'triangle',
        gain: 0.16,
        delay: i * 0.08,
      });
    }
    tone({ freq: 55, dur: 1.6, type: 'sine', gain: 0.3 });
    noise(1.4, 0.12, 9000, 0.2, 400);
  },

  /** Ascent: one tick per 0.1x, pitch tracks the multiplier. */
  climb: (m: number) => {
    const f = 240 * Math.min(6, Math.pow(m, 0.42));
    tone({ freq: f, dur: 0.035, type: 'square', gain: 0.05, cutoff: 2600 });
  },

  bust: () => {
    tone({ freq: 420, to: 55, dur: 0.55, type: 'sawtooth', gain: 0.2, cutoff: 1400 });
    noise(0.4, 0.18, 2600, 0, 200);
  },

  cashout: (m: number) => {
    const n = m >= 10 ? 5 : m >= 3 ? 4 : 3;
    for (let i = 0; i < n; i++) {
      tone({
        freq: semi(523.25, MAJ[i]!),
        dur: 0.34,
        type: 'triangle',
        gain: 0.16,
        delay: i * 0.05,
      });
    }
  },

  /** Heat crossed into a new band. */
  bandUp: (level: number) => {
    tone({ freq: semi(330, level * 4), to: semi(330, level * 4 + 7), dur: 0.5, type: 'triangle', gain: 0.15 });
    noise(0.35, 0.09, 5000, 0, 700);
  },

  wheelTick: () => tone({ freq: 900, dur: 0.03, type: 'square', gain: 0.05 }),

  deposit: () => {
    for (let i = 0; i < 4; i++) {
      tone({ freq: semi(392, MAJ[i]!), dur: 0.3, type: 'sine', gain: 0.14, delay: i * 0.06 });
    }
  },

  error: () => {
    tone({ freq: 180, to: 120, dur: 0.22, type: 'square', gain: 0.12, cutoff: 800 });
  },
};

/* ============================================================
   EMBER FIELD
   ------------------------------------------------------------
   A canvas layer behind the UI. Particle count, rise speed,
   size and hue all read from the live heat value, so the room
   visibly fills with sparks as a session escalates and empties
   out again when the player stops.
   ============================================================ */

export interface EmberHandle {
  stop(): void;
  setHeat(h: number): void;
  burst(x: number, y: number, n?: number): void;
}

interface P {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  max: number;
  hue: number;
  spark: boolean;
}

export function mountEmbers(canvas: HTMLCanvasElement): EmberHandle {
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return { stop() {}, setHeat() {}, burst() {} };

  let heat = 0;
  let raf = 0;
  let alive = true;
  let w = 0;
  let h = 0;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const ps: P[] = [];

  const reduced =
    typeof matchMedia !== 'undefined' &&
    matchMedia('(prefers-reduced-motion: reduce)').matches;

  function resize() {
    const box = canvas.parentElement ?? canvas;
    const r = box.getBoundingClientRect();
    if (r.width === w && r.height === h) return;
    w = r.width;
    h = r.height;
    // Cap the backing store so a bad layout can never allocate a
    // canvas past what the compositor will rasterise.
    canvas.width = Math.min(4096, Math.max(1, Math.floor(w * dpr)));
    canvas.height = Math.min(4096, Math.max(1, Math.floor(h * dpr)));
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Observe the parent, never the canvas: writing canvas.width
  // changes the canvas's own intrinsic size and would re-trigger
  // an observer pointed at it.
  const ro = new ResizeObserver(resize);
  if (canvas.parentElement) ro.observe(canvas.parentElement);
  resize();

  function spawn(): P {
    const hot = heat;
    return {
      x: Math.random() * w,
      y: h + 8,
      vx: (Math.random() - 0.5) * (0.2 + hot * 0.5),
      vy: -(0.16 + Math.random() * 0.5) * (0.6 + hot * 1.9),
      r: 0.5 + Math.random() * (1 + hot * 1.9),
      life: 0,
      max: 2600 + Math.random() * 3200,
      hue: 44 - hot * 33 + (Math.random() * 14 - 7),
      spark: Math.random() < 0.12 + hot * 0.2,
    };
  }

  let last = performance.now();
  let acc = 0;

  function frame(now: number) {
    if (!alive) return;
    const dt = Math.min(48, now - last);
    last = now;

    // Target population scales hard with heat.
    const target = reduced ? 0 : Math.round(6 + heat * 78);
    acc += dt;
    const spawnEvery = Math.max(24, 240 - heat * 200);
    while (acc > spawnEvery && ps.length < target) {
      acc -= spawnEvery;
      ps.push(spawn());
    }
    if (ps.length > target + 12) ps.splice(0, ps.length - target - 12);

    ctx!.clearRect(0, 0, w, h);
    ctx!.globalCompositeOperation = 'lighter';

    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i]!;
      p.life += dt;
      if (p.life > p.max || p.y < -20) {
        ps.splice(i, 1);
        continue;
      }
      const t = p.life / p.max;
      // Lateral drift wanders so the field never looks like rain.
      p.vx += Math.sin((p.life + p.x) * 0.0014) * 0.008;
      p.x += p.vx * (dt / 16);
      p.y += p.vy * (dt / 16);

      const fade = t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.88;
      const a = Math.max(0, fade) * (0.28 + heat * 0.5) * (p.spark ? 1.5 : 1);
      const rad = p.r * (p.spark ? 1.4 : 1);

      const g = ctx!.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad * 4);
      g.addColorStop(0, `hsla(${p.hue}, 92%, ${p.spark ? 82 : 66}%, ${a})`);
      g.addColorStop(1, `hsla(${p.hue}, 92%, 50%, 0)`);
      ctx!.fillStyle = g;
      ctx!.beginPath();
      ctx!.arc(p.x, p.y, rad * 4, 0, Math.PI * 2);
      ctx!.fill();
    }

    ctx!.globalCompositeOperation = 'source-over';
    raf = requestAnimationFrame(frame);
  }

  raf = requestAnimationFrame(frame);

  return {
    stop() {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
    },
    setHeat(v: number) {
      heat = Math.max(0, Math.min(1, v));
    },
    burst(x: number, y: number, n = 26) {
      if (reduced) return;
      for (let i = 0; i < n; i++) {
        const ang = Math.random() * Math.PI * 2;
        const sp = 1 + Math.random() * 4;
        ps.push({
          x,
          y,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp - 1.2,
          r: 1 + Math.random() * 2.2,
          life: 0,
          max: 900 + Math.random() * 800,
          hue: 44 - heat * 30 + (Math.random() * 20 - 10),
          spark: true,
        });
      }
    },
  };
}

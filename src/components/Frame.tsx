import { useEffect, useRef, type ReactNode } from 'react';
import { mountEmbers, type EmberHandle } from '../juice/embers';
import { useStore } from '../state/store';

/** Device shell: bezel, notch, status bar, and the atmosphere
    layers (embers, vignette, grain) that read from heat. */
export function Frame({ children }: { children: ReactNode }) {
  const { s } = useStore();
  const canvas = useRef<HTMLCanvasElement>(null);
  const embers = useRef<EmberHandle | null>(null);

  useEffect(() => {
    if (!canvas.current) return;
    embers.current = mountEmbers(canvas.current);
    return () => embers.current?.stop();
  }, []);

  useEffect(() => {
    embers.current?.setHeat(s.heat);
  }, [s.heat]);

  return (
    <div className="stage">
      <div className="device">
        <div className="screen">
          <canvas ref={canvas} className="embers" aria-hidden />
          {children}
          <div className="vignette" aria-hidden />
          <div className="grain" aria-hidden />
          <div className="notch" aria-hidden />
          <StatusBar />
          <div className="home-bar" aria-hidden />
        </div>
      </div>
    </div>
  );
}

function StatusBar() {
  const { s } = useStore();
  const now = new Date();
  const hh = now.getHours() % 12 || 12;
  const mm = String(now.getMinutes()).padStart(2, '0');

  return (
    <div className="statusbar" aria-hidden>
      <span>
        {hh}:{mm}
      </span>
      <span className="sb-right">
        {s.heat > 0.02 && (
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: 3,
              background: 'var(--accent)',
              boxShadow: '0 0 8px var(--accent)',
              opacity: 0.4 + s.heat * 0.6,
            }}
          />
        )}
        <Signal />
        <Battery />
      </span>
    </div>
  );
}

const Signal = () => (
  <svg width="17" height="11" viewBox="0 0 19 12" fill="currentColor">
    <rect x="0" y="7.5" width="3" height="4.5" rx="0.7" />
    <rect x="4.8" y="5" width="3" height="7" rx="0.7" />
    <rect x="9.6" y="2.5" width="3" height="9.5" rx="0.7" />
    <rect x="14.4" y="0" width="3" height="12" rx="0.7" />
  </svg>
);

const Battery = () => (
  <svg width="25" height="12" viewBox="0 0 27 13">
    <rect
      x="0.5"
      y="0.5"
      width="23"
      height="12"
      rx="3.5"
      stroke="currentColor"
      strokeOpacity="0.35"
      fill="none"
    />
    <rect x="2" y="2" width="17" height="9" rx="2" fill="currentColor" />
    <path d="M25 4.5V8.5C25.8 8.2 26.5 7.2 26.5 6.5C26.5 5.8 25.8 4.8 25 4.5Z" fill="currentColor" fillOpacity="0.4" />
  </svg>
);

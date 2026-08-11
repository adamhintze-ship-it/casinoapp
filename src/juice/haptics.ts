/* Haptics. Patterns are short and distinct so the phone in a
   pocket still reads as "reel stopped" vs "you won". */

let on = true;

export const setHaptics = (v: boolean) => {
  on = v;
};
export const hapticsEnabled = () => on;

function buzz(pattern: number | number[]): void {
  if (!on || typeof navigator === 'undefined' || !navigator.vibrate) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    /* Safari and locked-down contexts throw; nothing to do. */
  }
}

export const haptic = {
  tap: () => buzz(8),
  press: () => buzz(14),
  stop: () => buzz(10),
  win: () => buzz([0, 22, 40, 22]),
  bigWin: () => buzz([0, 30, 40, 30, 40, 60]),
  epic: () => buzz([0, 40, 50, 40, 50, 40, 60, 140]),
  bust: () => buzz([0, 90]),
  cashout: () => buzz([0, 18, 30, 40]),
  band: () => buzz([0, 16, 26, 16, 26, 34]),
  error: () => buzz([0, 40, 60, 40]),
};

/**
 * Small moments of delight: confetti and a short phone vibration.
 * Both are skipped when motion is reduced (in-app setting or device setting).
 */
export const CELEBRATE_EVENT = 'fokusquest:celebrate';

export interface CelebrateDetail {
  /** Burst size: 'small' after a right answer, 'big' when a level is complete. */
  size: 'small' | 'big';
}

function motionReduced(): boolean {
  if (typeof document === 'undefined') return true;
  if (document.querySelector(".app[data-reduced='true']")) return true;
  return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export function celebrate(size: CelebrateDetail['size'] = 'small') {
  if (motionReduced()) return;
  window.dispatchEvent(new CustomEvent<CelebrateDetail>(CELEBRATE_EVENT, { detail: { size } }));
}

/** A gentle tap for a right answer and a soft double tap for "try again". Android only; iOS ignores it. */
export function feelAnswer(correct: boolean) {
  if (motionReduced() || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(correct ? 25 : [15, 50, 15]);
  } catch {
    // Vibration is optional.
  }
}

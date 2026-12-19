import type { ActivityType } from '../types';

/**
 * Deterministic Focus Agent. It looks only at observable play signals:
 * response time, consecutive incorrect answers and inactivity.
 * It never labels or diagnoses a child, and every adaptation is gentle:
 * nothing is taken away and no progress is lost.
 */
export interface FocusSignals {
  /** Recent response times in milliseconds, oldest first. */
  responseTimesMs: number[];
  consecutiveIncorrect: number;
  msSinceLastInteraction: number;
  currentActivity: ActivityType;
}

export type AdaptationKind = 'simplify-choices' | 'offer-hint' | 'switch-activity' | 'offer-break' | 'gentle-nudge';

export interface Adaptation {
  kind: AdaptationKind;
  /** Plain-language reason that names only the observable signal. */
  reason: string;
  switchTo?: ActivityType;
}

export const THRESHOLDS = {
  simplifyAfterIncorrect: 2,
  switchAfterIncorrect: 3,
  slowResponseMs: 12000,
  slowWindow: 3,
  nudgeIdleMs: 20000,
  breakIdleMs: 45000,
};

export function evaluate(s: FocusSignals): Adaptation[] {
  const out: Adaptation[] = [];

  if (s.consecutiveIncorrect >= THRESHOLDS.simplifyAfterIncorrect) {
    out.push({
      kind: 'simplify-choices',
      reason: `${s.consecutiveIncorrect} answers in a row needed another try, so there are fewer choices now.`,
    });
    out.push({
      kind: 'offer-hint',
      reason: `${s.consecutiveIncorrect} answers in a row needed another try, so hints are available.`,
    });
  }

  if (s.consecutiveIncorrect >= THRESHOLDS.switchAfterIncorrect) {
    const to: ActivityType = s.currentActivity === 'match-pair' ? 'quick-tap' : 'match-pair';
    out.push({
      kind: 'switch-activity',
      switchTo: to,
      reason: `${s.consecutiveIncorrect} answers in a row needed another try, so the review will use a different activity.`,
    });
    out.push({
      kind: 'offer-break',
      reason: 'A short break is available if you would like one.',
    });
  }

  const recent = s.responseTimesMs.slice(-THRESHOLDS.slowWindow);
  if (recent.length >= THRESHOLDS.slowWindow) {
    const avg = recent.reduce((a, b) => a + b, 0) / recent.length;
    if (avg >= THRESHOLDS.slowResponseMs) {
      out.push({
        kind: 'offer-hint',
        reason: 'The last few answers took a little longer, so hints are available.',
      });
    }
  }

  if (s.msSinceLastInteraction >= THRESHOLDS.breakIdleMs) {
    out.push({ kind: 'offer-break', reason: 'There has been a pause, so a break is available.' });
  } else if (s.msSinceLastInteraction >= THRESHOLDS.nudgeIdleMs) {
    out.push({
      kind: 'gentle-nudge',
      reason: 'There has been a pause, so here is a gentle reminder that there is no rush.',
    });
  }

  // Keep the first adaptation of each kind.
  const seen = new Set<AdaptationKind>();
  return out.filter((a) => (seen.has(a.kind) ? false : (seen.add(a.kind), true)));
}

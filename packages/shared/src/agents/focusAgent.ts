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
    const to: ActivityType =
      s.currentActivity === 'match-pair' || s.currentActivity === 'match-board' ? 'quick-tap' : 'match-pair';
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
  // A board needs time to read and plan, so slow answers say nothing about understanding there.
  if (s.currentActivity !== 'match-board' && recent.length >= THRESHOLDS.slowWindow) {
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

/* ------------------------------------------------------------------ */
/* Session state and Quest Director constraints                        */
/* ------------------------------------------------------------------ */

/** Focus state that persists across levels within one session. */
export interface FocusState {
  /** Adaptation kinds already applied in the current level. */
  appliedKinds: AdaptationKind[];
  adaptationsThisLevel: number;
  sessionAdaptations: number;
  /** Levels in a row that ended with a simplify adaptation. */
  consecutiveStrugglingLevels: number;
  levelId: string | null;
}

export interface FocusConstraints {
  maxOptions: 2 | 3;
  hintsEnabled: boolean;
  breakOffered: boolean;
  /** Applies to the NEXT round only. */
  maxItemsNextRound?: number;
  nextActivityType?: ActivityType;
}

export interface FocusConfig {
  maxAdaptationsPerLevel: number;
  strugglingItemCap: number;
}

export const DEFAULT_FOCUS_CONFIG: FocusConfig = {
  maxAdaptationsPerLevel: 4,
  strugglingItemCap: 4,
};

export function initialFocusState(): FocusState {
  return {
    appliedKinds: [],
    adaptationsThisLevel: 0,
    sessionAdaptations: 0,
    consecutiveStrugglingLevels: 0,
    levelId: null,
  };
}

/** Constraints a new level starts with, from session history alone. */
export function carryOverConstraints(state: FocusState): FocusConstraints {
  return {
    maxOptions: state.consecutiveStrugglingLevels >= 1 ? 2 : 3,
    hintsEnabled: false,
    breakOffered: false,
  };
}

/** Constraints implied by the adaptations already applied in the current level, plus carry-over. */
export function constraintsFromState(state: FocusState): FocusConstraints {
  const carry = carryOverConstraints(state);
  const has = (k: AdaptationKind) => state.appliedKinds.includes(k);
  return {
    maxOptions: has('simplify-choices') ? 2 : carry.maxOptions,
    hintsEnabled: has('offer-hint'),
    breakOffered: has('offer-break'),
  };
}

/** Begin a level: reset per-level fields and keep session fields. */
export function startLevel(state: FocusState, levelId: string): FocusState {
  let struggling = 0;
  if (state.levelId !== null && state.appliedKinds.includes('simplify-choices')) {
    struggling = state.consecutiveStrugglingLevels + 1;
  }
  return {
    appliedKinds: [],
    adaptationsThisLevel: 0,
    sessionAdaptations: state.sessionAdaptations,
    consecutiveStrugglingLevels: struggling,
    levelId,
  };
}

/**
 * Pure decision step. New adaptations are de-duplicated against the current level
 * and capped per level. Constraints take effect at the next round boundary and
 * nothing here ends a session.
 */
export function decide(
  signals: FocusSignals,
  state: FocusState,
  cfg: Partial<FocusConfig> = {},
): { adaptations: Adaptation[]; constraints: FocusConstraints; nextState: FocusState } {
  const config = { ...DEFAULT_FOCUS_CONFIG, ...cfg };
  const raw = evaluate(signals);
  const room = Math.max(0, config.maxAdaptationsPerLevel - state.adaptationsThisLevel);
  const adaptations = raw.filter((a) => !state.appliedKinds.includes(a.kind)).slice(0, room);

  const nextState: FocusState = {
    ...state,
    appliedKinds: [...state.appliedKinds, ...adaptations.map((a) => a.kind)],
    adaptationsThisLevel: state.adaptationsThisLevel + adaptations.length,
    sessionAdaptations: state.sessionAdaptations + adaptations.length,
  };

  const constraints = constraintsFromState(nextState);
  const switchAdaptation = raw.find((a) => a.kind === 'switch-activity' && a.switchTo);
  if (switchAdaptation && nextState.appliedKinds.includes('switch-activity')) {
    constraints.nextActivityType = switchAdaptation.switchTo;
  }
  if (signals.consecutiveIncorrect >= THRESHOLDS.switchAfterIncorrect) {
    constraints.maxItemsNextRound = config.strugglingItemCap;
  }

  return { adaptations, constraints, nextState };
}

import { describe, expect, it } from 'vitest';
import {
  carryOverConstraints,
  constraintsFromState,
  decide,
  initialFocusState,
  startLevel,
  type FocusSignals,
} from './focusAgent';

const calm: FocusSignals = {
  responseTimesMs: [],
  consecutiveIncorrect: 0,
  msSinceLastInteraction: 0,
  currentActivity: 'quick-tap',
};
const sig = (s: Partial<FocusSignals>): FocusSignals => ({ ...calm, ...s });
const fresh = () => startLevel(initialFocusState(), 'faith-village-1');

describe('Focus Agent decide', () => {
  it('returns default constraints when play is smooth', () => {
    const r = decide(calm, fresh());
    expect(r.adaptations).toEqual([]);
    expect(r.constraints).toEqual({ maxOptions: 3, hintsEnabled: false, breakOffered: false });
  });

  it('maps simplify-choices and offer-hint', () => {
    const r = decide(sig({ consecutiveIncorrect: 2 }), fresh());
    expect(r.constraints.maxOptions).toBe(2);
    expect(r.constraints.hintsEnabled).toBe(true);
    expect(r.constraints.maxItemsNextRound).toBeUndefined();
  });

  it('maps switch-activity, offer-break and the next-round item cap', () => {
    const r = decide(sig({ consecutiveIncorrect: 3 }), fresh());
    expect(r.constraints.nextActivityType).toBe('match-pair');
    expect(r.constraints.breakOffered).toBe(true);
    expect(r.constraints.maxItemsNextRound).toBe(4);
  });

  it('respects a custom item cap', () => {
    const r = decide(sig({ consecutiveIncorrect: 3 }), fresh(), { strugglingItemCap: 3 });
    expect(r.constraints.maxItemsNextRound).toBe(3);
  });

  it('does not repeat an adaptation already applied in this level', () => {
    const first = decide(sig({ consecutiveIncorrect: 2 }), fresh());
    const second = decide(sig({ consecutiveIncorrect: 2 }), first.nextState);
    expect(second.adaptations).toEqual([]);
    expect(second.constraints.maxOptions).toBe(2);
    expect(second.nextState.sessionAdaptations).toBe(first.nextState.sessionAdaptations);
  });

  it('caps adaptations per level', () => {
    const r = decide(sig({ consecutiveIncorrect: 3, msSinceLastInteraction: 25000 }), fresh(), {
      maxAdaptationsPerLevel: 2,
    });
    expect(r.adaptations).toHaveLength(2);
    expect(r.nextState.adaptationsThisLevel).toBe(2);
    const more = decide(sig({ consecutiveIncorrect: 3 }), r.nextState, { maxAdaptationsPerLevel: 2 });
    expect(more.adaptations).toEqual([]);
  });

  it('is pure', () => {
    const s = fresh();
    const copy = JSON.parse(JSON.stringify(s));
    decide(sig({ consecutiveIncorrect: 3 }), s);
    expect(s).toEqual(copy);
  });
});

describe('startLevel', () => {
  it('resets level fields and keeps session fields', () => {
    const r = decide(sig({ consecutiveIncorrect: 2 }), fresh());
    const next = startLevel(r.nextState, 'faith-village-2');
    expect(next.appliedKinds).toEqual([]);
    expect(next.adaptationsThisLevel).toBe(0);
    expect(next.sessionAdaptations).toBe(r.nextState.sessionAdaptations);
    expect(next.levelId).toBe('faith-village-2');
  });

  it('counts struggling levels and carries fewer choices into the next level', () => {
    const r = decide(sig({ consecutiveIncorrect: 2 }), fresh());
    const next = startLevel(r.nextState, 'faith-village-2');
    expect(next.consecutiveStrugglingLevels).toBe(1);
    expect(carryOverConstraints(next).maxOptions).toBe(2);
    expect(constraintsFromState(next).maxOptions).toBe(2);
  });

  it('resets the streak after a level without simplification', () => {
    const r = decide(sig({ consecutiveIncorrect: 2 }), fresh());
    const l2 = startLevel(r.nextState, 'faith-village-2');
    const l3 = startLevel(l2, 'faith-village-3');
    expect(l3.consecutiveStrugglingLevels).toBe(0);
    expect(carryOverConstraints(l3).maxOptions).toBe(3);
  });
});

describe('decide wording', () => {
  it('uses no diagnostic words', () => {
    const r = decide(
      sig({
        consecutiveIncorrect: 4,
        responseTimesMs: [20000, 20000, 20000],
        msSinceLastInteraction: 60000,
        currentActivity: 'match-pair',
      }),
      fresh(),
      { maxAdaptationsPerLevel: 10 },
    );
    const text = r.adaptations.map((a) => a.reason).join(' ').toLowerCase();
    for (const bad of ['adhd', 'distract', 'attention', 'disorder', 'diagnos', 'fail', 'wrong']) {
      expect(text).not.toContain(bad);
    }
  });
});

describe('match-board signals (mechanics 7.3.3)', () => {
  it('switches a struggling board level to quick-tap', () => {
    const r = decide(sig({ consecutiveIncorrect: 3, currentActivity: 'match-board' }), fresh());
    expect(r.constraints.nextActivityType).toBe('quick-tap');
  });

  it('keeps the other switch targets', () => {
    expect(decide(sig({ consecutiveIncorrect: 3, currentActivity: 'match-pair' }), fresh()).constraints.nextActivityType).toBe('quick-tap');
    expect(decide(sig({ consecutiveIncorrect: 3, currentActivity: 'quick-tap' }), fresh()).constraints.nextActivityType).toBe('match-pair');
  });

  it('skips the slow-average rule on a board only', () => {
    const slow = [13000, 14000, 15000];
    const onBoard = decide(sig({ responseTimesMs: slow, currentActivity: 'match-board' }), fresh());
    expect(onBoard.adaptations).toEqual([]);
    const onTap = decide(sig({ responseTimesMs: slow }), fresh());
    expect(onTap.adaptations.map((a) => a.kind)).toEqual(['offer-hint']);
  });

  it('still reacts to wrong answers and idle time on a board', () => {
    const r = decide(sig({ consecutiveIncorrect: 2, currentActivity: 'match-board', msSinceLastInteraction: 21000 }), fresh());
    expect(r.adaptations.map((a) => a.kind)).toEqual(['simplify-choices', 'offer-hint', 'gentle-nudge']);
  });
});

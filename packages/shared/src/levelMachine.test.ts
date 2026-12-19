import { describe, expect, it } from 'vitest';
import { LEVELS } from './data/content';
import { initialFocusState } from './agents/focusAgent';
import {
  currentOptionCount,
  firstTryCorrectCount,
  initLevel,
  levelReducer,
  missedItems,
  objectiveResult,
  reviewInput,
  type LevelAction,
  type LevelState,
} from './levelMachine';

const level = LEVELS.find((l) => l.id === 'faith-village-1')!;
const ids = level.playConceptIds;

function run(state: LevelState, ...actions: LevelAction[]): LevelState {
  return actions.reduce(levelReducer, state);
}

/** Plays every item: the first two are answered wrong first, then right. */
function playAll(state: LevelState, t = 1000): LevelState {
  let s = run(state, { type: 'NEXT_DISCOVER', now: t });
  while (s.stage === 'discover') s = run(s, { type: 'NEXT_DISCOVER', now: t });
  ids.forEach((id, i) => {
    if (i < 2) s = run(s, { type: 'ANSWER', itemId: id, correct: false, at: t + i * 10 });
    s = run(s, { type: 'ANSWER', itemId: id, correct: true, at: t + i * 10 + 5 });
  });
  return run(s, { type: 'FINISH_ACTIVITY' });
}

describe('level machine', () => {
  it('starts in Discover and moves to Play at the boundary with every play item', () => {
    let s = initLevel(level, initialFocusState());
    expect(s.stage).toBe('discover');
    for (let i = 0; i < 10 && s.stage === 'discover'; i++) s = run(s, { type: 'NEXT_DISCOVER', now: 5 });
    expect(s.stage).toBe('play');
    expect([...s.plan.itemIds].sort()).toEqual([...ids].sort());
    expect(s.plan.activityType).toBe(level.playType);
    expect(currentOptionCount(s)).toBe(3);
  });

  it('tracks evidence and first-try results, and simplifies options after two misses in a row', () => {
    let s = run(initLevel(level, initialFocusState()), { type: 'START_PLAY', now: 0 });
    s = run(s, { type: 'ANSWER', itemId: ids[0], correct: false, at: 10 });
    expect(currentOptionCount(s)).toBe(3);
    s = run(s, { type: 'ANSWER', itemId: ids[0], correct: false, at: 20 });
    expect(currentOptionCount(s)).toBe(2);
    expect(s.constraints.hintsEnabled).toBe(true);
    expect(s.coach?.kind).toBe('simplified');
    s = run(s, { type: 'ANSWER', itemId: ids[0], correct: true, at: 30 });
    expect(s.evidence[ids[0]]).toMatchObject({ firstTryCorrect: false, eventuallyCorrect: true, triesInPlay: 3 });
    expect(s.firstTry[ids[0]]).toBe(false);
    expect(firstTryCorrectCount(s)).toBe(0);
    expect(missedItems(s)).toEqual([ids[0]]);
  });

  it('keeps the round plan frozen when a valid plan arrives mid-round', () => {
    let s = run(initLevel(level, initialFocusState()), { type: 'START_PLAY', now: 0 });
    const before = s.plan;
    const candidate = {
      activityType: 'quick-tap',
      itemIds: [...before.itemIds].reverse().slice(0, 3),
      optionCount: 3,
      reasonKey: 'all_items',
    };
    s = run(s, { type: 'PLAN_ARRIVED', plan: candidate });
    expect(s.plan).toBe(before);
    expect(s.pendingPlan).not.toBeNull();
    expect(s.plan.itemIds).toEqual(before.itemIds);
  });

  it('applies a valid plan that arrived during Discover when Play starts', () => {
    let s = initLevel(level, initialFocusState());
    const candidate = {
      activityType: 'quick-tap',
      itemIds: ids.slice(0, 3),
      optionCount: 3,
      reasonKey: 'all_items',
    };
    s = run(s, { type: 'PLAN_ARRIVED', plan: candidate });
    expect(s.plan.source).toBe('deterministic');
    s = run(s, { type: 'START_PLAY', now: 0 });
    expect(s.plan.source).toBe('llm');
    expect(s.plan.itemIds).toEqual(ids.slice(0, 3));
    expect(s.pendingPlan).toBeNull();
  });

  it('ignores an invalid plan', () => {
    const s0 = initLevel(level, initialFocusState());
    const bad = { activityType: 'quick-tap', itemIds: ['not-a-card'], optionCount: 3, reasonKey: 'all_items' };
    const s1 = run(s0, { type: 'PLAN_ARRIVED', plan: bad });
    expect(s1).toBe(s0);
    const extra = { ...bad, itemIds: ids.slice(0, 3), extra: 1 };
    expect(run(s0, { type: 'PLAN_ARRIVED', plan: extra })).toBe(s0);
  });

  it('reviews only the missed items and applies a valid review plan at the boundary', () => {
    let s = playAll(initLevel(level, initialFocusState()));
    expect(missedItems(s)).toEqual([ids[0], ids[1]]);
    const input = reviewInput(s);
    const candidate = {
      activityType: 'quick-tap',
      itemIds: [ids[1], ids[0]],
      optionCount: 3,
      reasonKey: 'revisit_missed',
    };
    s = run(s, { type: 'PLAN_ARRIVED', plan: candidate, input });
    expect(s.stage).toBe('understand');
    s = run(s, { type: 'START_REVIEW_OR_PROGRESS', now: 5000 });
    expect(s.stage).toBe('review');
    expect(s.plan.source).toBe('llm');
    expect(s.plan.itemIds).toEqual([ids[1], ids[0]]);
    expect(s.coach?.kind).toBe('review');

    // A later plan does not change the review round.
    const frozen = s.plan;
    s = run(s, { type: 'PLAN_ARRIVED', plan: candidate, input });
    expect(s.plan).toBe(frozen);

    s = run(s, { type: 'ANSWER', itemId: ids[0], correct: true, at: 5100 });
    expect(s.evidence[ids[0]].triesInReview).toBe(1);
    s = run(s, { type: 'FINISH_ACTIVITY' });
    expect(s.stage).toBe('progress');
    expect(s.coach?.kind).toBe('levelComplete');
  });

  it('plans a review of exactly the missed items without padding', () => {
    let s = run(initLevel(level, initialFocusState()), { type: 'START_PLAY', now: 0 });
    ids.forEach((id, i) => {
      s = run(s, { type: 'ANSWER', itemId: id, correct: i !== 0, at: 10 + i });
    });
    s = run(s, { type: 'FINISH_ACTIVITY' }, { type: 'START_REVIEW_OR_PROGRESS', now: 100 });
    expect(s.stage).toBe('review');
    expect(s.plan.itemIds).toEqual([ids[0]]);
  });

  it('skips Review when nothing was missed', () => {
    let s = run(initLevel(level, initialFocusState()), { type: 'START_PLAY', now: 0 });
    ids.forEach((id, i) => {
      s = run(s, { type: 'ANSWER', itemId: id, correct: true, at: 10 + i });
    });
    s = run(s, { type: 'FINISH_ACTIVITY' }, { type: 'START_REVIEW_OR_PROGRESS', now: 100 });
    expect(s.stage).toBe('progress');
    expect(objectiveResult(s, level).met).toBe(true);
  });

  it('reports the objective as unmet when an item was never answered correctly', () => {
    let s = run(initLevel(level, initialFocusState()), { type: 'START_PLAY', now: 0 });
    s = run(s, { type: 'ANSWER', itemId: ids[0], correct: true, at: 10 });
    expect(objectiveResult(s, level).met).toBe(false);
  });

  it('offers a gentle nudge once when idle, and again after the child touches the screen', () => {
    let s = run(initLevel(level, initialFocusState()), { type: 'START_PLAY', now: 0 });
    s = run(s, { type: 'IDLE_TICK', now: 21_000 });
    expect(s.nudge).toBe(true);
    expect(run(s, { type: 'IDLE_TICK', now: 22_000 })).toBe(s);
    s = run(s, { type: 'TOUCH', now: 23_000 });
    expect(s.nudge).toBe(false);
  });

  it('offers a break after a long pause and resumes with fewer options', () => {
    let s = run(initLevel(level, initialFocusState()), { type: 'START_PLAY', now: 0 });
    s = run(s, { type: 'IDLE_TICK', now: 50_000 });
    expect(s.breakView).toBe('offer');
    s = run(s, { type: 'OPEN_BREAK', now: 51_000 });
    expect(s.breakView).toBe('rest');
    s = run(s, { type: 'RESUME', now: 60_000 });
    expect(s.breakView).toBeNull();
    expect(currentOptionCount(s)).toBe(2);
  });
});

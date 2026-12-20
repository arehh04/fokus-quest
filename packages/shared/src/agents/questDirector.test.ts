import { describe, expect, it } from 'vitest';
import { ALL_LEVELS, LEVELS } from '../data/content';
import type { FocusConstraints } from './focusAgent';
import { directorInputFor, planDeterministic, validatePlan, type DirectorInput, type QuestPlan } from './questDirector';

const base: FocusConstraints = { maxOptions: 3, hintsEnabled: false, breakOffered: false };

function input(over: Partial<DirectorInput> = {}): DirectorInput {
  return {
    levelId: 'x',
    stage: 'play',
    items: ['a', 'b', 'c', 'd', 'e', 'f'].map((itemId) => ({ itemId, firstTryRate: 1, attempts: 2, lastCorrect: true })),
    constraints: base,
    allowedActivities: ['quick-tap', 'match-pair'],
    minItems: 3,
    maxItems: 5,
    defaultActivity: 'quick-tap',
    ...over,
  };
}

describe('planDeterministic', () => {
  it('is valid for every level and stage', () => {
    for (const level of LEVELS) {
      for (const stage of ['play', 'review'] as const) {
        const inp = directorInputFor(level.id, stage, {}, base, 'demo');
        const plan = planDeterministic(inp);
        expect(plan.itemIds.length).toBeGreaterThan(0);
        expect(validatePlan(plan, inp)).not.toBeNull();
      }
    }
  });

  it('targets missed items first in review, lowest rate first', () => {
    const items = [
      { itemId: 'a', firstTryRate: 1, attempts: 2, lastCorrect: true },
      { itemId: 'b', firstTryRate: 0.5, attempts: 2, lastCorrect: true },
      { itemId: 'c', firstTryRate: 0, attempts: 2, lastCorrect: false },
      { itemId: 'd', firstTryRate: 0.2, attempts: 2, lastCorrect: true },
      { itemId: 'e', firstTryRate: 1, attempts: 2, lastCorrect: true },
    ];
    const plan = planDeterministic(input({ stage: 'review', items }));
    expect(plan.itemIds).toEqual(['c', 'd', 'b']);
    expect(plan.reasonKey).toBe('revisit_missed');
  });

  it('never returns an empty review when nothing was missed', () => {
    const plan = planDeterministic(input({ stage: 'review' }));
    expect(plan.itemIds.length).toBeGreaterThanOrEqual(3);
    expect(plan.reasonKey).toBe('gentle_review');
  });

  it('respects maxItemsNextRound but never goes below the minimum', () => {
    const capped = planDeterministic(input({ constraints: { ...base, maxItemsNextRound: 4 } }));
    expect(capped.itemIds).toHaveLength(4);
    const low = planDeterministic(input({ constraints: { ...base, maxItemsNextRound: 1 } }));
    expect(low.itemIds).toHaveLength(3);
  });

  it('uses all available items when fewer than the minimum exist', () => {
    const inp = input({ items: input().items.slice(0, 2) });
    const plan = planDeterministic(inp);
    expect(plan.itemIds).toHaveLength(2);
    expect(validatePlan(plan, inp)).not.toBeNull();
  });

  it('sets option count from maxOptions', () => {
    expect(planDeterministic(input()).optionCount).toBe(3);
    expect(planDeterministic(input({ constraints: { ...base, maxOptions: 2 } })).optionCount).toBe(2);
  });

  it('switches activity when allowed, otherwise keeps the default', () => {
    const sw = planDeterministic(input({ constraints: { ...base, nextActivityType: 'match-pair' } }));
    expect(sw.activityType).toBe('match-pair');
    expect(sw.reasonKey).toBe('switch_for_variety');
    const no = planDeterministic(input({ constraints: { ...base, nextActivityType: 'sort' } }));
    expect(no.activityType).toBe('quick-tap');
  });
});

describe('validatePlan', () => {
  const inp = input();
  const good = { activityType: 'quick-tap', itemIds: ['a', 'b', 'c'], optionCount: 3, reasonKey: 'all_items' };

  it('accepts a good plan and marks it llm', () => {
    const p = validatePlan(good, inp) as QuestPlan;
    expect(p.source).toBe('llm');
  });

  it.each([
    ['empty', { ...good, itemIds: [] }],
    ['duplicates', { ...good, itemIds: ['a', 'a', 'b'] }],
    ['foreign item', { ...good, itemIds: ['a', 'b', 'zzz'] }],
    ['too many', { ...good, itemIds: ['a', 'b', 'c', 'd', 'e', 'f'] }],
    ['too few', { ...good, itemIds: ['a', 'b'] }],
    ['disallowed activity', { ...good, activityType: 'sort' }],
    ['bad optionCount', { ...good, optionCount: 4 }],
    ['unknown reason', { ...good, reasonKey: 'because' }],
    ['extra field', { ...good, extra: 1 }],
    ['not an object', 'plan'],
  ])('rejects %s', (_name, candidate) => {
    expect(validatePlan(candidate, inp)).toBeNull();
  });

  it('rejects 3 options when fewer choices are required', () => {
    const simple = input({ constraints: { ...base, maxOptions: 2 } });
    expect(validatePlan(good, simple)).toBeNull();
    expect(validatePlan({ ...good, optionCount: 2 }, simple)).not.toBeNull();
  });

  it('rejects counts above maxItemsNextRound', () => {
    const capped = input({ constraints: { ...base, maxItemsNextRound: 3 } });
    expect(validatePlan({ ...good, itemIds: ['a', 'b', 'c', 'd'] }, capped)).toBeNull();
  });
});

describe('match-board plans', () => {
  const plan = (activityType: string) => ({
    activityType,
    itemIds: ['syahadah', 'solat', 'zakat'],
    optionCount: 3,
    reasonKey: 'all_items',
  });

  it('accepts a match-board plan for a board level and rejects it for a legacy level', () => {
    const board = directorInputFor('faith-village-6', 'play', {}, base, 'demo');
    const legacy = directorInputFor('faith-village-1', 'play', {}, base, 'demo');
    expect(validatePlan(plan('match-board'), board)?.activityType).toBe('match-board');
    expect(validatePlan(plan('match-board'), legacy)).toBeNull();
  });

  it('plans match-board by default for board levels, with a valid plan for every level', () => {
    for (const level of ALL_LEVELS) {
      for (const stage of ['play', 'review'] as const) {
        const inp = directorInputFor(level.id, stage, {}, base, 'demo');
        expect(validatePlan(planDeterministic(inp), inp)).not.toBeNull();
      }
    }
    const p = planDeterministic(directorInputFor('faith-village-9', 'play', {}, base, 'demo'));
    expect(p.activityType).toBe('match-board');
    expect(p.itemIds.length).toBeGreaterThanOrEqual(3);
  });
});

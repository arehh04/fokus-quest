import { describe, expect, it } from 'vitest';
import { LEVELS } from '../data/content';
import { evaluateObjective, objectiveRuleSchema, type ItemEvidence, type ObjectiveRule } from './objectives';

const item = (id: string, o: Partial<ItemEvidence> = {}): ItemEvidence => ({
  itemId: id,
  firstTryCorrect: true,
  eventuallyCorrect: true,
  triesInPlay: 1,
  triesInReview: 0,
  ...o,
});

describe('evaluateObjective', () => {
  it('all_items_eventually_correct fails and names the missing item', () => {
    const r = evaluateObjective(
      { type: 'all_items_eventually_correct' },
      { items: [item('a'), item('b', { eventuallyCorrect: false })] },
    );
    expect(r.met).toBe(false);
    expect(r.reasons).toEqual(['not_correct:b']);
  });

  it('min_first_try_ratio meets at the boundary and fails below it', () => {
    const rule: ObjectiveRule = { type: 'min_first_try_ratio', min: 0.6 };
    const items = (n: number) => Array.from({ length: 5 }, (_, i) => item(`i${i}`, { firstTryCorrect: i < n }));
    expect(evaluateObjective(rule, { items: items(3) }).met).toBe(true);
    expect(evaluateObjective(rule, { items: items(2) }).met).toBe(false);
  });

  it('max_tries_per_item counts play tries only', () => {
    const rule: ObjectiveRule = { type: 'max_tries_per_item', max: 2 };
    expect(evaluateObjective(rule, { items: [item('a', { triesInPlay: 2, triesInReview: 3 })] }).met).toBe(true);
    expect(evaluateObjective(rule, { items: [item('a', { triesInPlay: 3 })] }).met).toBe(false);
  });

  it('all_of requires every rule and collects reasons', () => {
    const rule: ObjectiveRule = {
      type: 'all_of',
      rules: [{ type: 'all_items_eventually_correct' }, { type: 'max_tries_per_item', max: 1 }],
    };
    expect(evaluateObjective(rule, { items: [item('a')] })).toEqual({ met: true, reasons: [] });
    const r = evaluateObjective(rule, { items: [item('a', { triesInPlay: 2, eventuallyCorrect: false })] });
    expect(r.met).toBe(false);
    expect(r.reasons).toHaveLength(2);
  });

  it('is not met without any items', () => {
    expect(evaluateObjective({ type: 'all_items_eventually_correct' }, { items: [] }).met).toBe(false);
  });

  it('level 5 rule needs 4 of 6 first-try', () => {
    const rule = LEVELS[4].objectiveRule!;
    const six = (n: number) => Array.from({ length: 6 }, (_, i) => item(`i${i}`, { firstTryCorrect: i < n }));
    expect(evaluateObjective(rule, { items: six(4) }).met).toBe(true);
    expect(evaluateObjective(rule, { items: six(3) }).met).toBe(false);
  });
});

describe('objectiveRuleSchema', () => {
  it('accepts nested rules and rejects unknown types or extra fields', () => {
    expect(
      objectiveRuleSchema.safeParse({
        type: 'all_of',
        rules: [{ type: 'all_of', rules: [{ type: 'min_first_try_ratio', min: 0.5 }] }],
      }).success,
    ).toBe(true);
    expect(objectiveRuleSchema.safeParse({ type: 'fast_answers' }).success).toBe(false);
    expect(objectiveRuleSchema.safeParse({ type: 'max_tries_per_item', max: 2, extra: 1 }).success).toBe(false);
  });
});

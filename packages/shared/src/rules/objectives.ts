import { z } from 'zod';

/**
 * Data-driven level objective rules. Thresholds are provisional until an educator reviews them.
 * Evaluation uses answer evidence only. Response time is never an input.
 */
export type ObjectiveRule =
  | { type: 'all_items_eventually_correct' }
  | { type: 'min_first_try_ratio'; min: number }
  | { type: 'max_tries_per_item'; max: number }
  | { type: 'all_of'; rules: ObjectiveRule[] };

export interface ItemEvidence {
  itemId: string;
  firstTryCorrect: boolean;
  eventuallyCorrect: boolean;
  triesInPlay: number;
  triesInReview: number;
}

export interface AttemptEvidence {
  items: ItemEvidence[];
}

export interface ObjectiveResult {
  met: boolean;
  /** Why the rule was not met. Empty when met. Contains item ids and numbers only. */
  reasons: string[];
}

export const objectiveRuleSchema: z.ZodType<ObjectiveRule> = z.lazy(() =>
  z.discriminatedUnion('type', [
    z.object({ type: z.literal('all_items_eventually_correct') }).strict(),
    z.object({ type: z.literal('min_first_try_ratio'), min: z.number().min(0).max(1) }).strict(),
    z.object({ type: z.literal('max_tries_per_item'), max: z.number().int().positive() }).strict(),
    z.object({ type: z.literal('all_of'), rules: z.array(objectiveRuleSchema).min(1) }).strict(),
  ]),
);

const EPSILON = 1e-9;

export function evaluateObjective(rule: ObjectiveRule, evidence: AttemptEvidence): ObjectiveResult {
  const items = evidence.items;
  switch (rule.type) {
    case 'all_items_eventually_correct': {
      const missing = items.filter((i) => !i.eventuallyCorrect).map((i) => i.itemId);
      if (items.length === 0) return { met: false, reasons: ['no_items'] };
      return missing.length === 0
        ? { met: true, reasons: [] }
        : { met: false, reasons: missing.map((id) => `not_correct:${id}`) };
    }
    case 'min_first_try_ratio': {
      if (items.length === 0) return { met: false, reasons: ['no_items'] };
      const ratio = items.filter((i) => i.firstTryCorrect).length / items.length;
      return ratio + EPSILON >= rule.min
        ? { met: true, reasons: [] }
        : { met: false, reasons: [`first_try_ratio:${ratio.toFixed(2)}<${rule.min.toFixed(2)}`] };
    }
    case 'max_tries_per_item': {
      if (items.length === 0) return { met: false, reasons: ['no_items'] };
      const over = items.filter((i) => i.triesInPlay > rule.max).map((i) => i.itemId);
      return over.length === 0
        ? { met: true, reasons: [] }
        : { met: false, reasons: over.map((id) => `too_many_tries:${id}`) };
    }
    case 'all_of': {
      const results = rule.rules.map((r) => evaluateObjective(r, evidence));
      return {
        met: results.every((r) => r.met),
        reasons: results.flatMap((r) => r.reasons),
      };
    }
  }
}

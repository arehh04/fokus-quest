import { z } from 'zod';
import type { ActivityType } from '../types';
import { ALL_LEVELS } from '../data/content';
import { allowedActivities, allowedItems, stableHash, type ContentPolicy } from './contentAgent';
import type { FocusConstraints } from './focusAgent';

/**
 * Quest Director. `planDeterministic` always returns a plan that `validatePlan` accepts.
 * `validatePlan` is the single gate for AI plans. It handles identifiers and enum values only.
 */

export const DIRECTOR_REASONS = [
  'revisit_missed',
  'mix_strong_and_new',
  'gentle_review',
  'all_items',
  'switch_for_variety',
] as const;
export type DirectorReason = (typeof DIRECTOR_REASONS)[number];

export const ACTIVITY_TYPES = ['quick-tap', 'match-pair', 'sort', 'match-board'] as const;

export interface DirectorItem {
  itemId: string;
  /** 0..1 */
  firstTryRate: number;
  attempts: number;
  lastCorrect: boolean;
}

export interface DirectorInput {
  levelId: string;
  stage: 'play' | 'review';
  items: DirectorItem[];
  constraints: FocusConstraints;
  allowedActivities: ActivityType[];
  minItems: number;
  maxItems: number;
  defaultActivity: ActivityType;
}

export interface QuestPlan {
  activityType: ActivityType;
  itemIds: string[];
  optionCount: 2 | 3;
  reasonKey: DirectorReason;
  source: 'deterministic' | 'llm';
}

/** Items below this first-try rate (with at least one attempt) count as weak in Play. */
export const WEAK_RATE = 0.6;

/**
 * Item count bounds for a round. Never more items than exist. If fewer items exist than
 * `minItems`, the round uses all available items (the level minimum cannot be met).
 * `maxItemsNextRound` lowers the upper bound but never below the (available-limited) minimum.
 */
export function countBounds(input: DirectorInput): { lo: number; hi: number } {
  const available = input.items.length;
  const lo = Math.min(Math.max(0, input.minItems), available);
  let hi = Math.max(lo, Math.min(input.maxItems, available));
  const cap = input.constraints.maxItemsNextRound;
  if (cap !== undefined) hi = Math.max(lo, Math.min(hi, cap));
  return { lo, hi };
}

function optionCountFor(c: FocusConstraints): 2 | 3 {
  return c.maxOptions <= 2 ? 2 : 3;
}

function byRateThenHash(a: DirectorItem, b: DirectorItem): number {
  return a.firstTryRate - b.firstTryRate || stableHash(a.itemId) - stableHash(b.itemId);
}

export function planDeterministic(input: DirectorInput): QuestPlan {
  const pool = input.items;
  let preferred: DirectorItem[];
  let reason: DirectorReason;

  if (input.stage === 'review') {
    const missed = pool.filter((i) => !i.lastCorrect || i.firstTryRate < 1).sort(byRateThenHash);
    if (missed.length === 0) {
      preferred = [...pool].sort(byRateThenHash);
      reason = 'gentle_review';
    } else {
      preferred = missed;
      reason = 'revisit_missed';
    }
  } else {
    const weak = pool.filter((i) => i.attempts > 0 && i.firstTryRate < WEAK_RATE).sort(byRateThenHash);
    const weakIds = new Set(weak.map((i) => i.itemId));
    const other = pool.filter((i) => !weakIds.has(i.itemId)).sort((a, b) => stableHash(a.itemId) - stableHash(b.itemId));
    preferred = [...weak, ...other];
    reason = weak.length > 0 ? 'mix_strong_and_new' : 'all_items';
  }

  // When fewer preferred items exist than the level minimum, pad with the remaining items
  // (lowest first-try rate first) so the round meets the minimum.
  const chosenIds = new Set(preferred.map((i) => i.itemId));
  const padding = pool.filter((i) => !chosenIds.has(i.itemId)).sort(byRateThenHash);
  const ordered = [...preferred, ...padding];

  const { lo, hi } = countBounds(input);
  const count = Math.min(hi, Math.max(lo, preferred.length));

  const allowed = input.allowedActivities;
  const wanted = input.constraints.nextActivityType;
  let activityType: ActivityType;
  if (wanted && allowed.includes(wanted)) {
    activityType = wanted;
    if (input.stage === 'play' && wanted !== input.defaultActivity) reason = 'switch_for_variety';
  } else if (allowed.includes(input.defaultActivity)) {
    activityType = input.defaultActivity;
  } else {
    activityType = allowed[0] ?? input.defaultActivity;
  }

  return {
    activityType,
    itemIds: ordered.slice(0, count).map((i) => i.itemId),
    optionCount: optionCountFor(input.constraints),
    reasonKey: reason,
    source: 'deterministic',
  };
}

/** Shape check for an AI plan. Strict: unknown fields are rejected. `source` is ignored and replaced. */
export const questPlanCandidateSchema = z
  .object({
    activityType: z.enum(ACTIVITY_TYPES),
    itemIds: z.array(z.string().min(1)),
    optionCount: z.union([z.literal(2), z.literal(3)]),
    reasonKey: z.enum(DIRECTOR_REASONS),
    source: z.string().optional(),
  })
  .strict();

/** Returns the plan with source 'llm', or null when the candidate breaks any rule. */
export function validatePlan(candidate: unknown, input: DirectorInput): QuestPlan | null {
  const parsed = questPlanCandidateSchema.safeParse(candidate);
  if (!parsed.success) return null;
  const c = parsed.data;

  if (c.itemIds.length === 0) return null;
  if (new Set(c.itemIds).size !== c.itemIds.length) return null;
  const known = new Set(input.items.map((i) => i.itemId));
  if (!c.itemIds.every((id) => known.has(id))) return null;

  const { lo, hi } = countBounds(input);
  if (c.itemIds.length < lo || c.itemIds.length > hi) return null;

  if (!input.allowedActivities.includes(c.activityType)) return null;
  if (input.constraints.maxOptions <= 2 && c.optionCount !== 2) return null;

  return {
    activityType: c.activityType,
    itemIds: c.itemIds,
    optionCount: c.optionCount,
    reasonKey: c.reasonKey,
    source: 'llm',
  };
}

export type ItemStats = Record<string, { firstTryRate: number; attempts: number; lastCorrect: boolean }>;

/** Build a DirectorInput from the shared content pack. Items without stats get zero stats. */
export function directorInputFor(
  levelId: string,
  stage: 'play' | 'review',
  stats: ItemStats,
  constraints: FocusConstraints,
  policy: ContentPolicy,
): DirectorInput {
  const level = ALL_LEVELS.find((l) => l.id === levelId);
  const concepts = allowedItems(levelId, policy, 'play');
  const items: DirectorItem[] = concepts.map((c) => {
    const s = stats[c.id];
    return {
      itemId: c.id,
      firstTryRate: s ? s.firstTryRate : 0,
      attempts: s ? s.attempts : 0,
      lastCorrect: s ? s.lastCorrect : false,
    };
  });
  return {
    levelId,
    stage,
    items,
    constraints,
    allowedActivities: allowedActivities(levelId),
    minItems: level?.minItems ?? 1,
    maxItems: level?.maxItems ?? Math.max(1, level?.playConceptIds.length ?? 1),
    defaultActivity: level?.playType ?? 'quick-tap',
  };
}

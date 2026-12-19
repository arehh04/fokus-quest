import {
  ACTIVITY_TYPES,
  DIRECTOR_REASONS,
  countBounds,
  type DirectorInput,
} from '@fokus-quest/shared/agents/questDirector';
import type { ChatMessage } from './safety';

const SYSTEM = [
  'You plan the next round of a children\'s learning game. You only choose identifiers and enum values.',
  'Reply with one JSON object and nothing else, with exactly these keys:',
  '{"activityType": string, "itemIds": string[], "optionCount": 2 | 3, "reasonKey": string}',
  'Rules:',
  '- itemIds must come from the items in the user message, with no duplicates.',
  '- The number of itemIds must be between minCount and maxCount (inclusive).',
  `- activityType must be one of allowedActivities (all values are among: ${ACTIVITY_TYPES.join(', ')}).`,
  '- optionCount must be 2 when constraints.maxOptions is 2 or less, otherwise 2 or 3.',
  `- reasonKey must be one of: ${DIRECTOR_REASONS.join(', ')}.`,
  '- In stage "review", prefer items with a low firstTryRate or lastCorrect false.',
  '- In stage "play", prefer items with a low firstTryRate and at least one attempt, then the others.',
  'Do not add other keys, text, or explanations.',
].join('\n');

/**
 * Model request for a quest plan. The user message carries identifiers, rates, counts,
 * enum values and limits only. No titles, prompts, meanings, player or session ids, or timestamps.
 */
export function buildQuestPlanMessages(input: DirectorInput): ChatMessage[] {
  const { lo, hi } = countBounds(input);
  const payload = {
    stage: input.stage,
    items: input.items.map((i) => ({
      itemId: i.itemId,
      firstTryRate: i.firstTryRate,
      attempts: i.attempts,
      lastCorrect: i.lastCorrect,
    })),
    allowedActivities: input.allowedActivities,
    constraints: input.constraints,
    minCount: lo,
    maxCount: hi,
  };
  return [
    { role: 'system', content: SYSTEM },
    { role: 'user', content: JSON.stringify(payload) },
  ];
}

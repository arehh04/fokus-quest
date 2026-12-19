import { CONCEPTS } from '@fokus-quest/shared/data/content';
import type { ActivityType } from '@fokus-quest/shared/types';
import type { EventDraft } from '../offline/store';

/**
 * Builds the `answer` event for one attempt. The games report only whether an answer was right, so the
 * chosen value is rebuilt to grade the same way on the server: the right item or group when correct,
 * and a different one when not. The exact wrong tap is not stored.
 */
export function answerDraft(args: {
  sessionId: string;
  attemptId: string;
  itemId: string;
  correct: boolean;
  stage: 'play' | 'review';
  activityType: ActivityType;
  responseMs: number;
  /** Item ids of the level, used to pick a different item for a wrong answer. */
  levelItemIds: string[];
}): EventDraft {
  const { itemId, correct, activityType } = args;
  const payload: Record<string, unknown> = {
    attemptId: args.attemptId,
    itemId,
    stage: args.stage,
    activityType,
    responseMs: Math.max(0, Math.round(args.responseMs)),
  };
  if (activityType === 'sort') {
    const group = CONCEPTS.find((c) => c.id === itemId)?.group;
    payload.chosenGroupKey = correct ? group : group === 'rukun-islam' ? 'rukun-iman' : 'rukun-islam';
  } else {
    payload.chosenItemId = correct ? itemId : (args.levelItemIds.find((id) => id !== itemId) ?? `not-${itemId}`);
  }
  return { sessionId: args.sessionId, type: 'answer', payload } as EventDraft;
}

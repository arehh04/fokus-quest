import { describe, expect, it } from 'vitest';
import { CONCEPTS, ISLAM_IDS } from '@fokus-quest/shared/data/content';
import { gameEventSchema } from '@fokus-quest/shared/schemas';
import { answerDraft } from './events';

const base = { sessionId: '33333333-3333-4333-8333-333333333333', attemptId: '55555555-5555-4555-8555-555555555555', stage: 'play' as const, responseMs: 812.6, levelItemIds: ISLAM_IDS };
const full = (d: ReturnType<typeof answerDraft>) => ({ ...d, eventId: '66666666-6666-4666-8666-666666666666', seq: 1, clientAt: '2025-01-01T10:00:00.000Z' });

describe('answerDraft', () => {
  it('builds events the server schema accepts, for all three activities', () => {
    for (const activityType of ['quick-tap', 'match-pair', 'sort'] as const) {
      for (const correct of [true, false]) {
        const d = answerDraft({ ...base, itemId: 'solat', correct, activityType });
        expect(gameEventSchema.safeParse(full(d)).success, `${activityType} ${correct}`).toBe(true);
      }
    }
  });

  it('encodes correctness so server grading agrees with the game', () => {
    for (const id of ISLAM_IDS) {
      const group = CONCEPTS.find((c) => c.id === id)!.group;
      for (const correct of [true, false]) {
        const tap = answerDraft({ ...base, itemId: id, correct, activityType: 'quick-tap' }).payload as { chosenItemId: string };
        expect(tap.chosenItemId === id).toBe(correct);
        const sort = answerDraft({ ...base, itemId: id, correct, activityType: 'sort' }).payload as { chosenGroupKey: string };
        expect(sort.chosenGroupKey === group).toBe(correct);
      }
    }
  });

  it('rounds response time and never sends a negative one', () => {
    const p = answerDraft({ ...base, itemId: 'solat', correct: true, activityType: 'quick-tap', responseMs: -5 }).payload as { responseMs: number };
    expect(p.responseMs).toBe(0);
    const q = answerDraft({ ...base, itemId: 'solat', correct: true, activityType: 'quick-tap' }).payload as { responseMs: number };
    expect(q.responseMs).toBe(813);
  });
});

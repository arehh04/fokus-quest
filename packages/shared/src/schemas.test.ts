import { describe, expect, it } from 'vitest';
import { CONCEPTS, LEVELS } from './data/content';
import { JOURNEYS, WORLDS } from './data/worlds';
import { defaultProgress } from './progress';
import { contentPackSchema, gameEventBatchSchema, gameEventSchema, progressSchema } from './schemas';

const baseEvent = {
  eventId: '018f47de-8f0d-7b8d-aabf-6f406b2f3773',
  seq: 1,
  clientAt: '2026-12-19T12:00:00.000Z',
  sessionId: '018f47de-95b7-7632-bd17-643a8ce13e98',
};

describe('shared schemas', () => {
  it('round-trips the bundled content pack', () => {
    const pack = { version: 1, journeys: JOURNEYS, worlds: WORLDS, concepts: CONCEPTS, levels: LEVELS };
    expect(contentPackSchema.parse(pack)).toEqual(pack);
  });

  it('round-trips valid progress and rejects impossible stars', () => {
    const progress = { ...defaultProgress(), xp: 40, stars: { 'faith-village-1': 2 } };
    expect(progressSchema.parse(progress)).toEqual(progress);
    expect(progressSchema.safeParse({ ...progress, stars: { 'faith-village-1': 4 } }).success).toBe(false);
  });

  it('round-trips a typed event without accepting client-computed rewards', () => {
    const event = {
      ...baseEvent,
      type: 'attempt_completed' as const,
      payload: { attemptId: '018f47de-9c49-725d-9439-f0d42ab7161b' },
    };
    expect(gameEventSchema.parse(event)).toEqual(event);
    expect(gameEventSchema.safeParse({ ...event, payload: { ...event.payload, stars: 3 } }).success).toBe(false);
  });

  it('caps sync batches at 200 events', () => {
    const event = { ...baseEvent, type: 'session_started' as const, payload: {} };
    expect(gameEventBatchSchema.safeParse(Array.from({ length: 200 }, () => event)).success).toBe(true);
    expect(gameEventBatchSchema.safeParse(Array.from({ length: 201 }, () => event)).success).toBe(false);
  });
});

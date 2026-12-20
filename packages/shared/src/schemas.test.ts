import { describe, expect, it } from 'vitest';
import { ALL_LEVELS, CONCEPTS, LEVELS } from './data/content';
import { JOURNEYS, WORLDS } from './data/worlds';
import { defaultProgress } from './progress';
import { boardConfigSchema, contentPackSchema, gameEventBatchSchema, gameEventSchema, progressSchema } from './schemas';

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
    const all = { ...pack, levels: ALL_LEVELS };
    expect(contentPackSchema.parse(all)).toEqual(all);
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

describe('boardConfigSchema', () => {
  const ok = { layout: ['#####', '#####', '#####', '#####', '#####'], maxConceptKinds: 2, fillerKinds: 2, specials: false, seed: 1 };

  it('accepts every bundled board layout', () => {
    for (const l of ALL_LEVELS.filter((x) => x.board)) expect(boardConfigSchema.safeParse(l.board).success).toBe(true);
  });

  it('rejects unknown fields, bad sizes, bad characters and ragged rows', () => {
    expect(boardConfigSchema.safeParse(ok).success).toBe(true);
    expect(boardConfigSchema.safeParse({ ...ok, extra: 1 }).success).toBe(false);
    expect(boardConfigSchema.safeParse({ ...ok, layout: ok.layout.slice(0, 4) }).success).toBe(false);
    expect(boardConfigSchema.safeParse({ ...ok, layout: [...ok.layout.slice(0, 4), '####x'] }).success).toBe(false);
    expect(boardConfigSchema.safeParse({ ...ok, layout: [...ok.layout.slice(0, 4), '######'] }).success).toBe(false);
    expect(boardConfigSchema.safeParse({ ...ok, maxConceptKinds: 4 }).success).toBe(false);
    expect(boardConfigSchema.safeParse({ ...ok, fillerKinds: 3 }).success).toBe(false);
    expect(boardConfigSchema.safeParse({ ...ok, seed: 2 ** 31 }).success).toBe(false);
  });

  it('rejects a layout without a straight run of four swappable cells', () => {
    const noWindow = ['#c#c#', 'c#c#c', '#c#c#', 'c#c#c', '#c#c#'];
    expect(boardConfigSchema.safeParse({ ...ok, layout: noWindow }).success).toBe(false);
    const voids = ['#.#.#', '.#.#.', '#.#.#', '.#.#.', '#.#.#'];
    expect(boardConfigSchema.safeParse({ ...ok, layout: voids }).success).toBe(false);
    const cloudRow = ['c#c#c', '#c#c#', 'c#c#c', '#c#c#', '#####'];
    expect(boardConfigSchema.safeParse({ ...ok, layout: cloudRow }).success).toBe(true);
  });

  it('accepts a match-board answer event and rejects client score fields', () => {
    const event = {
      ...baseEvent,
      type: 'answer' as const,
      payload: {
        attemptId: '018f47de-9c49-725d-9439-f0d42ab7161b',
        itemId: 'solat',
        stage: 'play' as const,
        activityType: 'match-board' as const,
        chosenItemId: 'solat',
        responseMs: 1200,
      },
    };
    expect(gameEventSchema.parse(event)).toEqual(event);
    expect(gameEventSchema.safeParse({ ...event, payload: { ...event.payload, score: 120 } }).success).toBe(false);
    expect(gameEventSchema.safeParse({ ...event, payload: { ...event.payload, correct: true } }).success).toBe(false);
  });
});

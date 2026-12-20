import { describe, expect, it } from 'vitest';
import { CONCEPTS } from '@fokus-quest/shared/data/content';
import { createFakeGateway, type FakeOutcome } from '../ai/gateway';
import type { Db } from '../db';
import { loadEnv } from '../env';
import { buildServer } from '../server';

const PID = '11111111-1111-4111-8111-111111111111';
const ITEMS = ['syahadah', 'solat', 'zakat', 'puasa', 'haji'];
const URL = '/api/v1/ai/quest-plan';

function fakeDb(): Db & { queries: { text: string; params: unknown[] }[] } {
  const queries: { text: string; params: unknown[] }[] = [];
  const db: Db & { queries: typeof queries } = {
    queries,
    transaction: (fn) => fn(db),
    configured: true,
    ping: async () => true,
    close: async () => {},
    async query<R extends object = Record<string, unknown>>(text: string, params: unknown[] = []) {
      queries.push({ text: text.replace(/\s+/g, ' '), params });
      return { rows: [] as R[], rowCount: 1 };
    },
  };
  return db;
}

const constraints = { maxOptions: 3, hintsEnabled: false, breakOffered: false };

function body(extra: Record<string, unknown> = {}) {
  return {
    levelId: 'faith-village-1',
    stage: 'play',
    stats: ITEMS.map((itemId, i) => ({ itemId, firstTryRate: i < 2 ? 0.2 : 1, attempts: 2, lastCorrect: i >= 2 })),
    constraints,
    ...extra,
  };
}

function setup(script: FakeOutcome[], status: Parameters<typeof createFakeGateway>[1] = {}) {
  const gateway = createFakeGateway(script, status);
  const db = fakeDb();
  const app = buildServer({ env: loadEnv({ LLM_ENABLED: 'true' }), db, gateway, logger: false });
  return { app, gateway, db };
}

const validPlan = { activityType: 'quick-tap', itemIds: ['solat', 'zakat', 'puasa'], optionCount: 3, reasonKey: 'revisit_missed' };

async function post(app: ReturnType<typeof buildServer>, payload: unknown) {
  const res = await app.inject({ method: 'POST', url: URL, payload: payload as object });
  return { status: res.statusCode, json: res.json() };
}

describe('POST /api/v1/ai/quest-plan', () => {
  it('accepts a valid AI plan', async () => {
    const { app } = setup([{ raw: JSON.stringify(validPlan) }]);
    const res = await post(app, body());
    expect(res.status).toBe(200);
    expect(res.json.source).toBe('llm');
    expect(res.json.plan).toMatchObject({ ...validPlan, source: 'llm' });
  });

  const bad: [string, Record<string, unknown>][] = [
    ['foreign item', { ...validPlan, itemIds: ['solat', 'zakat', 'not-an-item'] }],
    ['duplicate item', { ...validPlan, itemIds: ['solat', 'solat', 'zakat'] }],
    ['wrong count', { ...validPlan, itemIds: ['solat', 'zakat'] }],
    ['disallowed activity', { ...validPlan, activityType: 'sort' }],
    ['extra field', { ...validPlan, title: 'Solat' }],
  ];
  it.each(bad)('falls back on %s', async (_name, plan) => {
    const { app } = setup([{ raw: JSON.stringify(plan) }]);
    const res = await post(app, body());
    expect(res.status).toBe(200);
    expect(res.json.source).toBe('fallback');
    expect(res.json.reason).toBe('invalid output');
    expect(res.json.plan.source).toBe('deterministic');
  });

  it('accepts a match-board plan for a board level', async () => {
    const plan = { ...validPlan, activityType: 'match-board', itemIds: ['syahadah', 'solat', 'zakat'] };
    const { app } = setup([{ raw: JSON.stringify(plan) }]);
    const res = await post(app, body({ levelId: 'faith-village-6' }));
    expect(res.status).toBe(200);
    expect(res.json.source).toBe('llm');
    expect(res.json.plan.activityType).toBe('match-board');
  });

  it('rejects a match-board plan for a legacy level and accepts the activity in constraints', async () => {
    const plan = { ...validPlan, activityType: 'match-board' };
    const { app } = setup([{ raw: JSON.stringify(plan) }]);
    const res = await post(app, body({ constraints: { ...constraints, nextActivityType: 'match-board' } }));
    expect(res.status).toBe(200);
    expect(res.json.source).toBe('fallback');
    expect(res.json.plan.source).toBe('deterministic');
  });

  it('falls back on non-JSON output', async () => {
    const { app } = setup([{ raw: 'sure, here you go' }]);
    const res = await post(app, body());
    expect(res.json.source).toBe('fallback');
  });

  it('falls back when the AI is disabled', async () => {
    const { app, gateway } = setup([], { enabled: false, keyConfigured: false });
    const res = await post(app, body());
    expect(res.status).toBe(200);
    expect(res.json.source).toBe('fallback');
    expect(res.json.plan.source).toBe('deterministic');
    expect(gateway.calls).toHaveLength(0);
  });

  it('rejects an unknown level with 400', async () => {
    const { app } = setup([]);
    const res = await post(app, body({ levelId: 'nope' }));
    expect(res.status).toBe(400);
    expect(res.json.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects unknown body fields with 400', async () => {
    const { app } = setup([]);
    expect((await post(app, body({ allowedItems: ['x'] }))).status).toBe(400);
  });

  it('sends the model no content text and no player id, and records one decision', async () => {
    const { app, gateway, db } = setup([{ raw: JSON.stringify(validPlan) }]);
    const res = await post(app, body({ playerId: PID }));
    expect(res.status).toBe(200);
    expect(gateway.calls).toHaveLength(1);
    expect(gateway.calls[0]!.opts.json).toBe(true);
    const sent = JSON.stringify(gateway.calls[0]!.messages);
    expect(sent).not.toContain(PID);
    for (const c of CONCEPTS) {
      for (const text of [c.title, c.prompt, c.meaning, c.hint]) expect(sent).not.toContain(text);
    }
    const inserts = db.queries.filter((q) => q.text.startsWith('INSERT INTO ai_decisions'));
    expect(inserts).toHaveLength(1);
    expect(inserts[0]!.params[0]).toBe(PID);
    expect(inserts[0]!.params[3]).toMatch(/^[0-9a-f]{64}$/);
  });

  it('does not write a decision row without a playerId', async () => {
    const { app, db } = setup([{ raw: JSON.stringify(validPlan) }]);
    await post(app, body());
    expect(db.queries.filter((q) => q.text.startsWith('INSERT INTO ai_decisions'))).toHaveLength(0);
  });
});

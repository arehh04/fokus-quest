import { chooseLine } from '@fokus-quest/shared/agents/companion';
import { afterEach, describe, expect, it } from 'vitest';
import { createFakeGateway, type FakeOutcome } from '../ai/gateway';
import type { Db } from '../db';
import { loadEnv } from '../env';
import { buildServer } from '../server';

const PID = '11111111-1111-4111-8111-111111111111';
const SID = '22222222-2222-4222-8222-222222222222';
const URL = '/api/v1/ai/companion';

const line = chooseLine({ event: 'correct', facts: {}, locale: 'en' });

function fakeDb(inserts: unknown[][] = []): Db {
  const db: Db = {
    configured: true,
    ping: async () => true,
    close: async () => {},
    transaction: (fn) => fn(db),
    async query<R extends object = Record<string, unknown>>(text: string, params: unknown[] = []) {
      if (text.includes('INSERT INTO ai_decisions')) inserts.push(params);
      return { rows: [] as R[], rowCount: 1 };
    },
  };
  return db;
}

const apps: ReturnType<typeof buildServer>[] = [];
function make(script: FakeOutcome[], status = {}, db?: Db) {
  const gateway = createFakeGateway(script, status);
  const app = buildServer({ env: loadEnv({}), logger: false, gateway, ...(db ? { db } : {}) });
  apps.push(app);
  return { app, gateway };
}
afterEach(async () => {
  await Promise.all(apps.splice(0).map((a) => a.close()));
});

const post = (app: ReturnType<typeof buildServer>, payload: unknown) =>
  app.inject({ method: 'POST', url: URL, payload: JSON.stringify(payload) });

describe('POST /api/v1/ai/companion', () => {
  it('returns validated model wording with source llm', async () => {
    const { app } = make([{ raw: 'Nice work, well done!' }]);
    const res = await post(app, { key: line.key, event: 'correct' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ key: line.key, text: 'Nice work, well done!', source: 'llm' });
  });

  it('falls back to the catalog base when the output is filtered', async () => {
    const { app } = make([{ raw: 'That was wrong.' }]);
    const res = await post(app, { key: line.key, event: 'correct' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ key: line.key, text: line.base, source: 'catalog', reason: 'invalid output' });
  });

  it('returns the catalog base when the AI is disabled, without calling the gateway', async () => {
    const { app, gateway } = make([{ raw: 'Nice work!' }], { enabled: false });
    const res = await post(app, { key: line.key, event: 'correct' });
    expect(res.json()).toMatchObject({ text: line.base, source: 'catalog' });
    expect(gateway.calls).toHaveLength(0);
  });

  it('rejects an unknown key with 400 VALIDATION_ERROR', async () => {
    const { app } = make([]);
    const res = await post(app, { key: 'nope.99', event: 'correct' });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects extra fields with 400', async () => {
    const { app } = make([]);
    const res = await post(app, { key: line.key, event: 'correct', text: 'free text' });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('never sends playerId or sessionId to the model, and records the decision', async () => {
    const inserts: unknown[][] = [];
    const { app, gateway } = make([{ raw: 'Nice work, well done!' }], {}, fakeDb(inserts));
    const res = await post(app, { key: line.key, event: 'correct', playerId: PID, sessionId: SID });
    expect(res.statusCode).toBe(200);
    expect(gateway.calls).toHaveLength(1);
    const sent = JSON.stringify(gateway.calls[0]?.messages);
    expect(sent).not.toContain(PID);
    expect(sent).not.toContain(SID);
    expect(sent).toContain(line.base);
    expect(inserts).toHaveLength(1);
    expect(inserts[0]?.[0]).toBe(PID);
    expect(inserts[0]?.[1]).toBe(SID);
  });
});

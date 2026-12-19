import { afterEach, describe, expect, it } from 'vitest';
import { CONCEPTS } from '@fokus-quest/shared/data/content';
import { createFakeGateway, type FakeOutcome } from '../ai/gateway';
import type { Db } from '../db';
import { loadEnv } from '../env';
import { buildServer } from '../server';

const PID = '11111111-1111-4111-8111-111111111111';
const SID = '33333333-3333-4333-8333-333333333333';
const MISSING = '44444444-4444-4444-8444-444444444444';
const ATTEMPT = '55555555-5555-4555-8555-555555555555';
const ITEM = CONCEPTS[0]!.id;

const eventRows = [1, 2].map((n) => ({
  id: `66666666-6666-4666-8666-66666666666${n}`,
  seq: String(n),
  type: 'answer',
  payload: {
    attemptId: ATTEMPT,
    itemId: ITEM,
    stage: 'play',
    activityType: 'quick-tap',
    chosenItemId: ITEM,
    responseMs: 900,
  },
  client_at: new Date('2025-01-01T10:00:30.000Z'),
}));

/** In-memory stub that answers by matching the SQL text and keeps saved reports and AI decisions. */
function fakeDb() {
  const reports = new Map<string, { report_token: string; facts: unknown; intro: string; source: string }>();
  const decisions: unknown[][] = [];
  const db: Db = {
    transaction: (fn) => fn(db),
    configured: true,
    ping: async () => true,
    close: async () => {},
    async query<R extends object = Record<string, unknown>>(text: string, params: unknown[] = []) {
      const t = text.replace(/\s+/g, ' ');
      const rows = (r: object[]) => ({ rows: r as R[], rowCount: r.length });
      if (t.includes('FROM play_sessions')) {
        return rows(
          params[0] === SID
            ? [{ player_id: PID, started_at: new Date('2025-01-01T10:00:00.000Z'), ended_at: null }]
            : [],
        );
      }
      if (t.includes('FROM game_events')) return rows(eventRows);
      if (t.includes('FROM level_attempts')) return rows([{ level_id: 'l1' }]);
      if (t.startsWith('INSERT INTO ai_decisions')) {
        decisions.push(params);
        return rows([]);
      }
      if (t.startsWith('INSERT INTO session_reports')) {
        const sid = String(params[0]);
        if (!reports.has(sid)) {
          reports.set(sid, {
            report_token: String(params[1]),
            facts: JSON.parse(String(params[2])),
            intro: String(params[3]),
            source: String(params[4]),
          });
        }
        return rows([]);
      }
      if (t.includes('FROM session_reports WHERE session_id')) {
        const r = reports.get(String(params[0]));
        return rows(r ? [r] : []);
      }
      if (t.includes('FROM session_reports WHERE report_token')) {
        const r = [...reports.values()].find((x) => x.report_token === params[0]);
        return rows(r ? [r] : []);
      }
      throw new Error(`unexpected query: ${t}`);
    },
  };
  return { db, decisions };
}

const apps: { close(): Promise<unknown> }[] = [];
afterEach(async () => {
  await Promise.all(apps.splice(0).map((a) => a.close()));
});

function setup(script: FakeOutcome[], status: Parameters<typeof createFakeGateway>[1] = {}) {
  const { db, decisions } = fakeDb();
  const gateway = createFakeGateway(script, status);
  const app = buildServer({ env: loadEnv({}), db, gateway, logger: false });
  apps.push(app);
  return { app, decisions, gateway };
}

const post = (app: ReturnType<typeof setup>['app'], id: string) =>
  app.inject({ method: 'POST', url: `/api/v1/sessions/${id}/report`, payload: {} });

describe('session reports', () => {
  it('404s for an unknown session', async () => {
    const { app } = setup([]);
    const res = await post(app, MISSING);
    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe('NOT_FOUND');
  });

  it('uses the template intro when the AI is disabled and records a fallback decision', async () => {
    const { app, decisions } = setup([], { enabled: false, keyConfigured: false });
    const res = await post(app, SID);
    expect(res.statusCode).toBe(201);
    const { report } = res.json();
    expect(report.source).toBe('template');
    expect(report.facts.answers).toBe(2);
    expect(report.facts.firstTryCorrect).toBe(1);
    expect(report.facts.levelsCompleted).toBe(1);
    expect(report.intro).toContain('2 answers');
    expect(report.disclaimer).toMatch(/not a clinical/);
    expect(decisions).toHaveLength(1);
    expect(decisions[0]![0]).toBe(PID);
  });

  it('uses a valid AI intro', async () => {
    const intro = 'Today the player gave 2 answers and finished 1 level.';
    const { app, gateway } = setup([{ raw: intro }]);
    const res = await post(app, SID);
    expect(res.json().report.source).toBe('llm');
    expect(res.json().report.intro).toBe(intro);
    // Only the facts object goes to the model: no identifiers.
    const sent = JSON.stringify(gateway.calls[0]!.messages);
    expect(sent).not.toContain(PID);
    expect(sent).not.toContain(SID);
  });

  it.each([
    ['an invented number', 'Today the player gave 99 answers.'],
    ['a banned word', 'Today the player was a little slow.'],
  ])('rejects an AI intro with %s and uses the template', async (_label, raw) => {
    const { app } = setup([{ raw }]);
    const res = await post(app, SID);
    expect(res.json().report.source).toBe('template');
    expect(res.json().report.intro).not.toBe(raw);
  });

  it('returns a 128-bit base64url token, and GET returns the same report without identifiers', async () => {
    const { app } = setup([], { enabled: false, keyConfigured: false });
    const created = (await post(app, SID)).json();
    expect(created.reportToken).toMatch(/^[A-Za-z0-9_-]{22,}$/);

    const res = await app.inject({ method: 'GET', url: `/api/v1/reports/${created.reportToken}` });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ report: created.report });
    expect(res.body).not.toContain(PID);
    expect(res.body).not.toContain(SID);
    expect(res.body).not.toMatch(/playerId|sessionId/);
  });

  it('404s for an unknown or malformed token', async () => {
    const { app } = setup([]);
    const unknown = await app.inject({ method: 'GET', url: '/api/v1/reports/AAAAAAAAAAAAAAAAAAAAAA' });
    expect(unknown.statusCode).toBe(404);
    const malformed = await app.inject({ method: 'GET', url: '/api/v1/reports/x' });
    expect(malformed.statusCode).toBe(404);
  });

  it('returns the existing report on a second POST', async () => {
    const { app, decisions } = setup([], { enabled: false, keyConfigured: false });
    const first = (await post(app, SID)).json();
    const secondRes = await post(app, SID);
    expect(secondRes.statusCode).toBe(200);
    expect(secondRes.json().reportToken).toBe(first.reportToken);
    expect(secondRes.json().report).toEqual(first.report);
    expect(decisions).toHaveLength(1);
  });
});

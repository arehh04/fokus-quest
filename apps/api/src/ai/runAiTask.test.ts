import { describe, expect, it } from 'vitest';
import type { AiDecisionRow } from '../repo/aiDecisions';
import { recordAiDecision } from '../repo/aiDecisions';
import { createFakeGateway, type FakeOutcome } from './gateway';
import { hashInput, runAiTask } from './runAiTask';

const input = { b: 2, a: ['item-1'], secretText: 'raw-input-marker' };

function run(script: FakeOutcome[], status = {}, failRecord = false) {
  const rows: AiDecisionRow[] = [];
  const gateway = createFakeGateway(script, status);
  const p = runAiTask<typeof input, string>('companion', input, {
    gateway,
    buildMessages: () => [{ role: 'user', content: 'x' }],
    validate: (raw) => (raw.startsWith('ok') ? raw : null),
    fallback: () => 'base',
    record: async (row) => {
      rows.push(row);
      if (failRecord) throw new Error('db down');
    },
  });
  return { p, rows, gateway };
}

describe('runAiTask', () => {
  it('falls back when disabled or without a key, without calling the gateway', async () => {
    const off = run([{ raw: 'ok' }], { enabled: false, keyConfigured: true });
    expect(await off.p).toEqual({ result: 'base', source: 'fallback', reason: 'llm disabled' });
    expect(off.gateway.calls).toHaveLength(0);
    const nokey = run([{ raw: 'ok' }], { enabled: false, keyConfigured: false });
    expect(await nokey.p).toMatchObject({ source: 'fallback', reason: 'no api key' });
  });

  it.each(['timeout', 'http', 'network'] as const)('falls back on %s', async (error) => {
    const r = run([{ error }]);
    expect(await r.p).toEqual({ result: 'base', source: 'fallback', reason: error });
    expect(r.rows).toHaveLength(1);
  });

  it('falls back on invalid output', async () => {
    const r = run([{ raw: 'bad' }]);
    expect(await r.p).toEqual({ result: 'base', source: 'fallback', reason: 'invalid output' });
    expect(r.rows[0]).toMatchObject({ model: 'fake-model', reason: 'invalid output' });
  });

  it('returns the validated llm result and records once with a hash only', async () => {
    const r = run([{ raw: 'ok text', latencyMs: 12 }]);
    expect(await r.p).toEqual({ result: 'ok text', source: 'llm' });
    expect(r.rows).toHaveLength(1);
    const row = r.rows[0]!;
    expect(row.inputHash).toMatch(/^[0-9a-f]{64}$/);
    expect(row).toMatchObject({ task: 'companion', source: 'llm', model: 'fake-model', latencyMs: 12, reason: null });
    expect(JSON.stringify(row)).not.toContain('raw-input-marker');
  });

  it('swallows record failures and still returns the result', async () => {
    const r = run([{ raw: 'ok' }], {}, true);
    expect(await r.p).toEqual({ result: 'ok', source: 'llm' });
  });

  it('hashes the same input identically regardless of key order', () => {
    expect(hashInput({ a: 1, b: { c: 2, d: 3 } })).toBe(hashInput({ b: { d: 3, c: 2 }, a: 1 }));
    expect(hashInput({ a: 1 })).not.toBe(hashInput({ a: 2 }));
  });
});

describe('recordAiDecision', () => {
  const row: AiDecisionRow = {
    task: 'report',
    inputHash: 'h'.repeat(64),
    output: { x: 1 },
    source: 'fallback',
    model: null,
    latencyMs: null,
    reason: 'timeout',
  };

  it('skips when there is no playerId', async () => {
    let called = false;
    const db = {
      query: async () => {
        called = true;
        return { rows: [] };
      },
    };
    expect(await recordAiDecision(db, row)).toBe(false);
    expect(called).toBe(false);
  });

  it('inserts into ai_decisions when a playerId is given', async () => {
    let sql = '';
    let params: unknown[] = [];
    const db = {
      query: async (t: string, p: unknown[] = []) => {
        sql = t;
        params = p;
        return { rows: [] };
      },
    };
    expect(await recordAiDecision(db, { ...row, playerId: 'p1' })).toBe(true);
    expect(sql).toContain('INSERT INTO ai_decisions');
    expect(params[0]).toBe('p1');
    expect(params[3]).toBe(row.inputHash);
  });
});

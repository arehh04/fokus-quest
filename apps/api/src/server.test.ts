import { Writable } from 'node:stream';
import { pino } from 'pino';
import { afterEach, describe, expect, it } from 'vitest';
import { loadEnv } from './env';
import { buildServer, LOG_REDACT_PATHS } from './server';

const apps: ReturnType<typeof buildServer>[] = [];
function make(raw: Record<string, string> = {}) {
  const app = buildServer({ env: loadEnv(raw), logger: false });
  apps.push(app);
  return app;
}
afterEach(async () => {
  await Promise.all(apps.splice(0).map((a) => a.close()));
});

describe('health and readiness', () => {
  it('answers health', async () => {
    const res = await make().inject({ method: 'GET', url: '/api/v1/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ok' });
  });

  it('answers ready with 503 and the error shape when no database is configured', async () => {
    const res = await make().inject({ method: 'GET', url: '/api/v1/ready' });
    expect(res.statusCode).toBe(503);
    expect(res.json().error.code).toBe('DB_UNAVAILABLE');
  });
});

describe('errors', () => {
  it('uses one error shape for unknown routes', async () => {
    const res = await make().inject({ method: 'GET', url: '/api/v1/nope' });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ error: { code: 'NOT_FOUND', message: 'Not found' } });
  });
});

describe('AI status', () => {
  it('never contains the key', async () => {
    const app = make({ LLM_ENABLED: 'true', NEBIUS_API_KEY: 'test-key' });
    for (const url of ['/api/v1/ai/status', '/api/llm/status']) {
      const res = await app.inject({ method: 'GET', url });
      expect(res.statusCode).toBe(200);
      expect(res.body).not.toContain('test-key');
    }
    expect((await app.inject({ method: 'GET', url: '/api/v1/ai/status' })).json()).toEqual({
      enabled: true,
      provider: 'nebius',
      model: 'meta-llama/Llama-3.3-70B-Instruct',
    });
  });
});

describe('legacy POST /api/coach/rephrase', () => {
  const post = (app: ReturnType<typeof make>, payload: unknown) =>
    app.inject({ method: 'POST', url: '/api/coach/rephrase', payload: JSON.stringify(payload) });

  it('answers from the catalog when the LLM is off, even without a content type', async () => {
    const res = await post(make(), { context: 'correct', text: 'Well done!' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ text: 'Well done!', source: 'catalog', reason: 'llm disabled' });
  });

  it('rejects unknown fields and unknown contexts with VALIDATION_ERROR', async () => {
    const app = make();
    const extra = await post(app, { context: 'correct', text: 'Hi', playerId: 'abc' });
    expect(extra.statusCode).toBe(400);
    expect(extra.json().error.code).toBe('VALIDATION_ERROR');
    expect((await post(app, { context: 'nope', text: 'Hi' })).statusCode).toBe(400);
  });

  it('rejects invalid JSON and oversized bodies', async () => {
    const app = make();
    const bad = await app.inject({ method: 'POST', url: '/api/coach/rephrase', payload: '{not json' });
    expect(bad.statusCode).toBe(400);
    const big = await post(app, { context: 'correct', text: 'x'.repeat(3000) });
    expect(big.statusCode).toBe(413);
    expect(big.json().error.code).toBe('PAYLOAD_TOO_LARGE');
  });
});

describe('log redaction', () => {
  it('redacts player and session identifiers and authorization headers', () => {
    let out = '';
    const stream = new Writable({
      write(chunk, _enc, cb) {
        out += String(chunk);
        cb();
      },
    });
    const log = pino({ redact: { paths: LOG_REDACT_PATHS, censor: '[redacted]' } }, stream);
    log.info({ playerId: 'p-1', body: { sessionId: 's-1' }, req: { headers: { authorization: 'Bearer abc' } } }, 'x');
    expect(out).not.toContain('p-1');
    expect(out).not.toContain('s-1');
    expect(out).not.toContain('Bearer abc');
  });
});

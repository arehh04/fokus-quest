import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import { installErrorHandlers } from './errors';
import { aiRateLimit } from './rateLimit';
import { parseTrustProxy } from './server';

function build(limit: number, clock: { t: number }) {
  const app = Fastify();
  installErrorHandlers(app);
  app.addHook('onRequest', aiRateLimit({ limit, windowMs: 60_000, now: () => clock.t }));
  app.get('/api/v1/ai/status', async () => ({ ok: true }));
  app.post('/api/coach/rephrase', async () => ({ ok: true }));
  app.get('/api/v1/health', async () => ({ ok: true }));
  return app;
}

const ai = (app: ReturnType<typeof build>, ip = '10.0.0.1') =>
  app.inject({ method: 'GET', url: '/api/v1/ai/status', remoteAddress: ip });

describe('aiRateLimit', () => {
  it('lets requests through under the limit', async () => {
    const app = build(2, { t: 0 });
    expect((await ai(app)).statusCode).toBe(200);
    expect((await ai(app)).statusCode).toBe(200);
  });

  it('returns 429 RATE_LIMITED with Retry-After over the limit', async () => {
    const clock = { t: 0 };
    const app = build(2, clock);
    await ai(app);
    clock.t = 10_000;
    await ai(app);
    clock.t = 20_000;
    const res = await ai(app);
    expect(res.statusCode).toBe(429);
    expect(res.json().error.code).toBe('RATE_LIMITED');
    expect(res.headers['retry-after']).toBe('40');
  });

  it('limits the legacy coach route too', async () => {
    const app = build(1, { t: 0 });
    const post = () => app.inject({ method: 'POST', url: '/api/coach/rephrase', remoteAddress: '10.0.0.1' });
    expect((await post()).statusCode).toBe(200);
    expect((await post()).statusCode).toBe(429);
  });

  it('tracks client addresses independently', async () => {
    const app = build(1, { t: 0 });
    expect((await ai(app, '10.0.0.1')).statusCode).toBe(200);
    expect((await ai(app, '10.0.0.1')).statusCode).toBe(429);
    expect((await ai(app, '10.0.0.2')).statusCode).toBe(200);
  });

  it('does not limit non-AI routes', async () => {
    const app = build(1, { t: 0 });
    for (let i = 0; i < 5; i++) {
      const res = await app.inject({ method: 'GET', url: '/api/v1/health', remoteAddress: '10.0.0.1' });
      expect(res.statusCode).toBe(200);
    }
  });

  it('allows requests again after the window passes', async () => {
    const clock = { t: 0 };
    const app = build(1, clock);
    await ai(app);
    expect((await ai(app)).statusCode).toBe(429);
    clock.t = 60_000;
    expect((await ai(app)).statusCode).toBe(200);
  });
});

describe('parseTrustProxy', () => {
  it('maps env strings to Fastify values', () => {
    expect(parseTrustProxy(undefined)).toBeUndefined();
    expect(parseTrustProxy('false')).toBeUndefined();
    expect(parseTrustProxy('true')).toBe(true);
    expect(parseTrustProxy('2')).toBe(2);
    expect(parseTrustProxy('10.0.0.0/8')).toBe('10.0.0.0/8');
  });
});

import { describe, expect, it } from 'vitest';
import { createFakeGateway, createNebiusGateway } from './gateway';
import { llmConfig } from './llm';

const KEY = 'secret-key-123';
const cfg = (over: Record<string, string | undefined> = {}) =>
  llmConfig({ LLM_ENABLED: 'true', NEBIUS_API_KEY: KEY, ...over });
const msgs = [{ role: 'user' as const, content: 'hi' }];
const opts = { timeoutMs: 50, maxTokens: 20, json: true };

describe('createNebiusGateway', () => {
  it('returns disabled / no_key without calling fetch', async () => {
    let calls = 0;
    const f = async () => {
      calls++;
      return new Response('{}');
    };
    expect(await createNebiusGateway(cfg({ LLM_ENABLED: 'false' }), f).complete('report', msgs, opts)).toEqual({
      error: 'disabled',
    });
    expect(await createNebiusGateway(cfg({ NEBIUS_API_KEY: '' }), f).complete('report', msgs, opts)).toEqual({
      error: 'no_key',
    });
    expect(calls).toBe(0);
  });

  it('sends an OpenAI-style request and returns the raw content', async () => {
    let seen: { url: string; init: RequestInit } | undefined;
    const f = async (url: string, init: RequestInit) => {
      seen = { url, init };
      return new Response(JSON.stringify({ choices: [{ message: { content: '{"a":1}' } }] }));
    };
    const res = await createNebiusGateway(cfg(), f).complete('quest_plan', msgs, opts);
    expect(res).toMatchObject({ raw: '{"a":1}' });
    expect(seen?.url.endsWith('/chat/completions')).toBe(true);
    const body = JSON.parse(String(seen?.init.body));
    expect(body.max_tokens).toBe(20);
    expect(body.response_format).toEqual({ type: 'json_object' });
    expect((seen?.init.headers as Record<string, string>).Authorization).toBe(`Bearer ${KEY}`);
    expect(JSON.stringify(res)).not.toContain(KEY);
  });

  it('omits response_format when json is not set', async () => {
    let body: Record<string, unknown> = {};
    const f = async (_u: string, init: RequestInit) => {
      body = JSON.parse(String(init.body));
      return new Response(JSON.stringify({ choices: [{ message: { content: 'x' } }] }));
    };
    await createNebiusGateway(cfg(), f).complete('companion', msgs, { timeoutMs: 50, maxTokens: 5 });
    expect(body.response_format).toBeUndefined();
  });

  it('maps http errors, network errors and timeouts', async () => {
    const http = async () => new Response('nope', { status: 500 });
    const net = async () => {
      throw new TypeError('fetch failed');
    };
    const slow = (_u: string, init: RequestInit) =>
      new Promise<Response>((_res, rej) => {
        init.signal?.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' })));
      });
    expect(await createNebiusGateway(cfg(), http).complete('report', msgs, opts)).toEqual({ error: 'http' });
    expect(await createNebiusGateway(cfg(), net).complete('report', msgs, opts)).toEqual({ error: 'network' });
    expect(await createNebiusGateway(cfg(), slow).complete('report', msgs, opts)).toEqual({ error: 'timeout' });
  });

  it('status never includes the key', () => {
    expect(JSON.stringify(createNebiusGateway(cfg()).status())).not.toContain(KEY);
  });
});

describe('createFakeGateway', () => {
  it('returns scripted outcomes in order, then a network error', async () => {
    const g = createFakeGateway([{ raw: 'a' }, { error: 'timeout' }]);
    expect(await g.complete('report', msgs, opts)).toMatchObject({ raw: 'a' });
    expect(await g.complete('report', msgs, opts)).toEqual({ error: 'timeout' });
    expect(await g.complete('report', msgs, opts)).toEqual({ error: 'network' });
    expect(g.calls).toHaveLength(3);
  });
});

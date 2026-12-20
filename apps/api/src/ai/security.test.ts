import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createNebiusGateway } from './gateway';

const KEY = 'sk-test-secret-key-0123456789';
const DIST = join(__dirname, '../../../web/dist');

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

describe('AI key stays on the server', () => {
  it('sends the key only in the Authorization header, never in the body', async () => {
    let init: RequestInit | undefined;
    const gw = createNebiusGateway(
      { enabled: true, key: KEY, model: 'm', baseUrl: 'http://x', timeoutMs: 1000 } as never,
      async (_url, i) => {
        init = i;
        return new Response(JSON.stringify({ choices: [{ message: { content: 'ok' } }] }));
      },
    );
    await gw.complete('companion', [{ role: 'user', content: 'hi' }], { timeoutMs: 1000, maxTokens: 10 });
    expect(String(init?.body)).not.toContain(KEY);
    expect(JSON.stringify(init?.body)).not.toMatch(/playerId|sessionId/);
    expect((init?.headers as Record<string, string>).Authorization).toBe(`Bearer ${KEY}`);
  });

  it.skipIf(!existsSync(DIST))('is not referenced anywhere in the built web app', () => {
    const text = files(DIST)
      .filter((f) => /\.(js|html|css|json|map|webmanifest)$/.test(f))
      .map((f) => readFileSync(f, 'utf8'))
      .join('\n');
    expect(text).not.toMatch(/NEBIUS_API_KEY|Bearer\s|api\.studio\.nebius|tokenfactory\.nebius/i);
  });
});

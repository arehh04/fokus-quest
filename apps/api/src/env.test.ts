import { describe, expect, it } from 'vitest';
import { EnvError, loadEnv } from './env';

describe('loadEnv', () => {
  it('applies defaults and treats empty values as unset', () => {
    const env = loadEnv({ NEBIUS_API_KEY: '', DATABASE_URL: '' });
    expect(env.API_PORT).toBe(3000);
    expect(env.LLM_ENABLED).toBe(false);
    expect(env.CONTENT_POLICY).toBe('demo');
    expect(env.DATABASE_URL).toBeUndefined();
    expect(env.NEBIUS_API_KEY).toBe('');
  });

  it('parses provided values', () => {
    const env = loadEnv({ API_PORT: '4000', LLM_ENABLED: 'true', CONTENT_POLICY: 'reviewed_only' });
    expect([env.API_PORT, env.LLM_ENABLED, env.CONTENT_POLICY]).toEqual([4000, true, 'reviewed_only']);
  });

  it('fails fast on invalid values without echoing them', () => {
    const secret = 'super-secret-value';
    try {
      loadEnv({ CONTENT_POLICY: secret, DATABASE_URL: secret });
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(EnvError);
      const message = (err as Error).message;
      expect(message).toContain('CONTENT_POLICY');
      expect(message).toContain('DATABASE_URL');
      expect(message).not.toContain(secret);
    }
  });
});

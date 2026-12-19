import { describe, expect, it } from 'vitest';
import { llmConfig, llmStatus, rephrase } from './llm';

const on = llmConfig({ LLM_ENABLED: 'true', NEBIUS_API_KEY: 'test-key' });
const reply = (content: string) => async () => ({ choices: [{ message: { content } }] });
const base = 'You finished this level. Well done!';

describe('rephrase', () => {
  it('falls back to the approved text when off, keyless, filtered or failing', async () => {
    expect((await rephrase(llmConfig({}), 'levelComplete', base)).source).toBe('catalog');
    const noKey = await rephrase(llmConfig({ LLM_ENABLED: 'true' }), 'levelComplete', base);
    expect('reason' in noKey && noKey.reason).toBe('no api key');
    const filtered = await rephrase(on, 'levelComplete', base, reply('May Allah reward you!'));
    expect([filtered.source, filtered.text]).toEqual(['catalog', base]);
    const failing = await rephrase(on, 'levelComplete', base, async () => {
      throw new Error('down');
    });
    expect([failing.source, failing.text]).toEqual(['catalog', base]);
  });

  it('uses the LLM text when it passes the filter', async () => {
    const r = await rephrase(on, 'levelComplete', base, reply('Amazing work, you finished the level!'));
    expect(r).toEqual({ text: 'Amazing work, you finished the level!', source: 'llm' });
  });

  it('status never exposes the key', () => {
    const s = llmStatus(on);
    expect(JSON.stringify(s)).not.toContain('test-key');
    expect(s.enabled).toBe(true);
  });
});

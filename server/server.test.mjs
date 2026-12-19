// Offline tests: no network, no key. Run with: node --test server
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkBase, checkOutput } from './safety.mjs';
import { llmConfig, llmStatus, rephrase } from './llm.mjs';
import { createServer } from './server.mjs';

const on = { ...llmConfig({ LLM_ENABLED: 'true', NEBIUS_API_KEY: 'test-key' }) };
const reply = (content) => async () => ({ choices: [{ message: { content } }] });

test('accepts short positive English', () => {
  assert.deepEqual(checkOutput('  "You did it, great job!"  '), { ok: true, text: 'You did it, great job!' });
});

test('rejects religious, clinical, negative, Arabic, questions and markup', () => {
  for (const bad of [
    'Allah is pleased with you.',
    'Read the Quran every day.',
    'Your ADHD did not stop you!',
    'That was wrong, try harder.',
    'Well done \u0628!',
    'Ready for the next one?',
    'Great **job**!',
    'Visit https://example.com now!',
    'One. Two. Three. Four.',
  ]) {
    assert.equal(checkOutput(bad).ok, false, bad);
  }
});

test('validates the approved input sentence', () => {
  assert.equal(checkBase('levelComplete', 'You finished this level. Well done!'), null);
  assert.ok(checkBase('somethingElse', 'Hi'));
  assert.ok(checkBase('correct', 'x'.repeat(200)));
  assert.ok(checkBase('correct', 'Email me@example.com'));
});

test('falls back to the approved text when the LLM is off, missing a key, filtered or failing', async () => {
  const base = 'You finished this level. Well done!';
  assert.equal((await rephrase(llmConfig({}), 'levelComplete', base)).source, 'catalog');
  assert.equal((await rephrase(llmConfig({ LLM_ENABLED: 'true' }), 'levelComplete', base)).reason, 'no api key');
  const filtered = await rephrase(on, 'levelComplete', base, reply('May Allah reward you!'));
  assert.equal(filtered.source, 'catalog');
  assert.equal(filtered.text, base);
  const failing = await rephrase(on, 'levelComplete', base, async () => { throw new Error('down'); });
  assert.deepEqual([failing.source, failing.text], ['catalog', base]);
});

test('uses the LLM text when it passes the filter', async () => {
  const r = await rephrase(on, 'levelComplete', 'You finished this level. Well done!', reply('Amazing work, you finished the level!'));
  assert.deepEqual(r, { text: 'Amazing work, you finished the level!', source: 'llm' });
});

test('status never exposes the key', () => {
  const s = llmStatus(on);
  assert.equal(JSON.stringify(s).includes('test-key'), false);
  assert.equal(s.enabled, true);
});

test('API validates requests and answers from the catalog when the LLM is off', async () => {
  const server = createServer({});
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  const post = (body) =>
    fetch(`http://127.0.0.1:${port}/api/coach/rephrase`, { method: 'POST', body: JSON.stringify(body) });
  try {
    const ok = await post({ context: 'correct', text: 'Well done!' });
    assert.equal(ok.status, 200);
    assert.deepEqual(await ok.json(), { text: 'Well done!', source: 'catalog', reason: 'llm disabled' });
    assert.equal((await post({ context: 'correct', text: 'Hi', playerId: 'abc' })).status, 400);
    assert.equal((await post({ context: 'nope', text: 'Hi' })).status, 400);
    const status = await (await fetch(`http://127.0.0.1:${port}/api/llm/status`)).json();
    assert.equal(status.enabled, false);
  } finally {
    server.close();
  }
});

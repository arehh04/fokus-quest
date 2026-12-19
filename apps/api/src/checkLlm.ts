// Checks the Nebius setup: key present, model available, one real test call through the safety filter.
// Run with: npm run llm:check   (the key is read from .env and is never printed)
import { DEFAULT_MODEL, listModels, llmConfig, rephrase, type LlmConfig } from './ai/llm';

const cfg: LlmConfig = { ...llmConfig(), enabled: true, timeoutMs: 20000 };

if (!cfg.key) {
  console.error('NEBIUS_API_KEY is empty. Put your key in .env (not .env.example) and run again.');
  process.exit(1);
}
console.log(`Key: configured (${cfg.key.length} characters, not shown)`);
console.log(`Base URL: ${cfg.baseUrl}`);

let models: string[] = [];
try {
  models = await listModels(cfg);
} catch (err) {
  console.error(`Could not list models: ${err instanceof Error ? err.message : 'unknown error'}`);
  console.error('Check the key and NEBIUS_BASE_URL.');
  process.exit(1);
}
console.log(`\nModels available to this key: ${models.length}`);
const chat = models.filter(
  (m) => /instruct|chat|-it\b|qwen|llama|gemma|mistral|gpt-oss/i.test(m) && !/embed|guard|vision|vl\b/i.test(m),
);
for (const m of chat) console.log(`  ${m}`);

if (!models.includes(cfg.model)) {
  const fallback = models.includes(DEFAULT_MODEL) ? DEFAULT_MODEL : chat[0];
  console.warn(`\nModel "${cfg.model}" is not in the list.${fallback ? ` Using "${fallback}" for this test.` : ''}`);
  console.warn('Set NEBIUS_MODEL in .env to one of the models above.');
  if (!fallback) process.exit(1);
  cfg.model = fallback;
}
console.log(`\nTesting model: ${cfg.model}`);

const samples: [string, string][] = [
  ['levelComplete', 'You finished this level. Well done!'],
  ['tryAgain', 'Good try. Have another look.'],
  ['simplified', 'I made this a little easier for you. Hints are ready if you want them.'],
];
let passed = 0;
for (const [context, text] of samples) {
  const started = Date.now();
  const r = await rephrase(cfg, context, text);
  const ms = Date.now() - started;
  if (r.source === 'llm') passed++;
  console.log(`\n[${context}] ${ms} ms, source: ${r.source}${'reason' in r ? ` (${r.reason})` : ''}`);
  console.log(`  approved: ${text}`);
  console.log(`  shown:    ${r.text}`);
}
console.log(`\n${passed} of ${samples.length} re-worded by the LLM and passed the safety filter.`);
console.log(
  passed > 0
    ? 'Nebius is working. Set LLM_ENABLED=true in .env to use it in the game.'
    : 'Nothing passed. The game will keep using the approved messages.',
);

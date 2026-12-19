// Starts the Fokus Quest API. Run with: npm run api   (reads .env from the repo root)
import { createServer } from './server.mjs';
import { llmConfig, llmStatus } from './llm.mjs';

const port = Number(process.env.API_PORT) || 3000;
const status = llmStatus(llmConfig());
createServer().listen(port, '127.0.0.1', () => {
  console.log(`Fokus Quest API on http://127.0.0.1:${port}`);
  if (status.enabled) console.log(`LLM: on (${status.provider}, ${status.model})`);
  else console.log(`LLM: off ${status.keyConfigured ? '(set LLM_ENABLED=true in .env)' : '(no NEBIUS_API_KEY in .env)'}. Coach uses approved messages.`);
});
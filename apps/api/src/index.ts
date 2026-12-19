// Starts the Fokus Quest API. Run from the repo root with: npm run api   (reads .env)
import { llmConfigFromEnv, llmStatus } from './ai/llm';
import { EnvError, loadEnv, type Env } from './env';
import { buildServer } from './server';

let env: Env;
try {
  env = loadEnv();
} catch (err) {
  console.error(err instanceof EnvError ? err.message : 'Could not read the environment.');
  process.exit(1);
}

const app = buildServer({ env });
const status = llmStatus(llmConfigFromEnv(env));

try {
  await app.listen({ port: env.API_PORT, host: env.API_HOST });
} catch (err) {
  app.log.error({ err }, 'could not start');
  process.exit(1);
}

console.log(`Fokus Quest API on http://${env.API_HOST}:${env.API_PORT}`);
if (status.enabled) console.log(`LLM: on (${status.provider}, ${status.model})`);
else {
  console.log(
    `LLM: off ${status.keyConfigured ? '(set LLM_ENABLED=true in .env)' : '(no NEBIUS_API_KEY in .env)'}. Coach uses approved messages.`,
  );
}
console.log(`Database: ${env.DATABASE_URL ? 'configured' : 'not configured (/api/v1/ready will answer 503)'}`);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    void app.close().then(() => process.exit(0));
  });
}

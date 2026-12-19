import Fastify, { type FastifyInstance, type FastifyRequest } from 'fastify';
import { createNebiusGateway, type AiGateway } from './ai/gateway';
import { llmConfigFromEnv } from './ai/llm';
import { createDb, type Db } from './db';
import type { Env } from './env';
import { ApiError, installErrorHandlers } from './errors';
import { aiRoutes } from './routes/ai';
import { aiCompanionRoutes } from './routes/aiCompanion';
import { aiQuestPlanRoutes } from './routes/aiQuestPlan';
import { catalogRoutes } from './routes/catalog';
import { healthRoutes } from './routes/health';
import { playerRoutes } from './routes/players';
import type { ApplyCompleted } from './repo/sync';
import { reportRoutes } from './routes/reports';
import { syncRoutes } from './routes/sync';
import { aiRateLimit, DEFAULT_AI_RATE_LIMIT_PER_MIN } from './rateLimit';

/** Fields that identify a player or carry credentials. Never written to logs. */
export const LOG_REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-api-key"]',
  'playerId',
  'sessionId',
  '*.playerId',
  '*.sessionId',
  '*.*.playerId',
  '*.*.sessionId',
];

/** 'true' trusts all proxies, digits mean a hop count, anything else is a CIDR/address list. */
export function parseTrustProxy(value: string | undefined): boolean | number | string | undefined {
  if (value === undefined) return undefined;
  const v = value.trim().toLowerCase();
  if (v === '' || v === 'false' || v === '0') return undefined;
  if (v === 'true') return true;
  if (/^\d+$/.test(v)) return Number(v);
  return value.trim();
}

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

export interface BuildOptions {
  env: Env;
  /** Defaults to a lazy pool on env.DATABASE_URL. */
  db?: Db;
  /** Defaults to the Nebius gateway built from env. Tests pass a fake. */
  gateway?: AiGateway;
  /** Replaces the reward replay run for attempt_completed events (tests). */
  syncApply?: ApplyCompleted;
  /** Set false to silence logs (tests). */
  logger?: boolean;
}

export function buildServer(opts: BuildOptions): FastifyInstance {
  const { env } = opts;
  const db = opts.db ?? createDb(env.DATABASE_URL);
  const gateway = opts.gateway ?? createNebiusGateway(llmConfigFromEnv(env));

  // Fastify accepts a hop count at runtime but its types omit number, hence the cast above.
  const app = Fastify({
    bodyLimit: 64 * 1024,
    // Behind nginx every connection comes from the web container, so req.ip would be one shared
    // address and the AI rate limit would throttle all players together. Only trust
    // X-Forwarded-For when the operator says a trusted proxy is in front (TRUST_PROXY).
    // Never set it when the API is exposed directly: clients could spoof their address.
    ...(parseTrustProxy(env.TRUST_PROXY) !== undefined ? { trustProxy: parseTrustProxy(env.TRUST_PROXY) as boolean | string } : {}),
    logger:
      opts.logger === false
        ? false
        : {
            level: env.LOG_LEVEL,
            redact: { paths: LOG_REDACT_PATHS, censor: '[redacted]' },
            serializers: {
              // Drop query strings and player/session ids from logged URLs.
              req: (req: FastifyRequest) => ({
                method: req.method,
                url: req.url.split('?')[0]?.replace(UUID, ':id'),
              }),
            },
          },
  });

  // Accept any content type as JSON (the legacy client sends none), and treat an empty body as {}.
  app.removeAllContentTypeParsers();
  const parseJson = (_req: FastifyRequest, body: string, done: (err: Error | null, value?: unknown) => void) => {
    if (body.trim() === '') return done(null, {});
    try {
      done(null, JSON.parse(body));
    } catch {
      done(new ApiError(400, 'BAD_REQUEST', 'invalid JSON'));
    }
  };
  app.addContentTypeParser('application/json', { parseAs: 'string' }, parseJson);
  app.addContentTypeParser('*', { parseAs: 'string' }, parseJson);

  installErrorHandlers(app);
  // Global so every /api/v1/ai/* route (including ones added later) and /api/coach/rephrase is covered.
  app.addHook('onRequest', aiRateLimit({ limit: env.AI_RATE_LIMIT_PER_MIN ?? DEFAULT_AI_RATE_LIMIT_PER_MIN }));
  healthRoutes(app, db);
  playerRoutes(app, db);
  catalogRoutes(app, db);
  syncRoutes(app, { db, ...(opts.syncApply ? { apply: opts.syncApply } : {}) });
  aiRoutes(app, llmConfigFromEnv(env));
  aiCompanionRoutes(app, { gateway, db, timeoutMs: env.LLM_TIMEOUT_MS });
  aiQuestPlanRoutes(app, { gateway, db, env });
  reportRoutes(app, { gateway, db, timeoutMs: env.LLM_TIMEOUT_MS });

  app.addHook('onClose', async () => {
    await db.close();
  });

  return app;
}

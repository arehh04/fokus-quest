import Fastify, { type FastifyInstance, type FastifyRequest } from 'fastify';
import { llmConfigFromEnv } from './ai/llm';
import { createDb, type Db } from './db';
import type { Env } from './env';
import { ApiError, installErrorHandlers } from './errors';
import { aiRoutes } from './routes/ai';
import { catalogRoutes } from './routes/catalog';
import { healthRoutes } from './routes/health';
import { playerRoutes } from './routes/players';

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

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

export interface BuildOptions {
  env: Env;
  /** Defaults to a lazy pool on env.DATABASE_URL. */
  db?: Db;
  /** Set false to silence logs (tests). */
  logger?: boolean;
}

export function buildServer(opts: BuildOptions): FastifyInstance {
  const { env } = opts;
  const db = opts.db ?? createDb(env.DATABASE_URL);

  const app = Fastify({
    bodyLimit: 64 * 1024,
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
  healthRoutes(app, db);
  playerRoutes(app, db);
  catalogRoutes(app, db);
  aiRoutes(app, llmConfigFromEnv(env));

  app.addHook('onClose', async () => {
    await db.close();
  });

  return app;
}

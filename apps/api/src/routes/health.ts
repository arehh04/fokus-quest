import type { FastifyInstance } from 'fastify';
import type { Db } from '../db';
import { errorBody } from '../errors';

export function healthRoutes(app: FastifyInstance, db: Db): void {
  const health = async () => ({ status: 'ok' });
  app.get('/api/v1/health', health);
  app.get('/api/health', health); // legacy alias

  app.get('/api/v1/ready', async (_request, reply) => {
    if (await db.ping()) return { status: 'ready' };
    return reply
      .code(503)
      .send(errorBody('DB_UNAVAILABLE', db.configured ? 'Database is unreachable' : 'Database is not configured'));
  });
}

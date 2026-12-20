import type { FastifyInstance } from 'fastify';
import { catalogQuerySchema, type CatalogResponse } from '../contracts';
import type { Db } from '../db';
import { ApiError } from '../errors';
import { currentCatalogVersion, loadCatalog } from '../repo/catalog';
import { parseBody } from '../validate';

export function catalogRoutes(app: FastifyInstance, db: Db): void {
  // A published version never changes, so the six-query load runs once per version per process.
  let cached: { version: number; body: Promise<CatalogResponse> } | undefined;
  app.get('/api/v1/catalog', async (request, reply) => {
    const { since } = parseBody(catalogQuerySchema, request.query);
    const version = await currentCatalogVersion(db);
    if (version === null) throw new ApiError(503, 'CATALOG_UNAVAILABLE', 'Catalog has not been seeded');
    if (since === version) return reply.code(304).send();
    if (cached?.version !== version) {
      const body = loadCatalog(db, version);
      cached = { version, body };
      body.catch(() => {
        if (cached?.body === body) cached = undefined;
      });
    }
    return cached.body;
  });
}

import type { FastifyInstance } from 'fastify';
import { catalogQuerySchema } from '../contracts';
import type { Db } from '../db';
import { ApiError } from '../errors';
import { currentCatalogVersion, loadCatalog } from '../repo/catalog';
import { parseBody } from '../validate';

export function catalogRoutes(app: FastifyInstance, db: Db): void {
  app.get('/api/v1/catalog', async (request, reply) => {
    const { since } = parseBody(catalogQuerySchema, request.query);
    const version = await currentCatalogVersion(db);
    if (version === null) throw new ApiError(503, 'CATALOG_UNAVAILABLE', 'Catalog has not been seeded');
    if (since === version) return reply.code(304).send();
    return loadCatalog(db, version);
  });
}

import {
  legacyImportRequestSchema,
  legacyPayloadHash,
  syncRequestSchema,
  type LegacyImportResponse,
  type SyncResponse,
} from '@fokus-quest/shared';
import type { FastifyInstance } from 'fastify';
import type { Db } from '../db';
import { ApiError } from '../errors';
import { applyLegacyImport } from '../repo/legacyImport';
import { playerExists } from '../repo/players';
import { loadProgress } from '../repo/progress';
import { processSyncBatch, type ApplyCompleted } from '../repo/sync';
import { parseBody } from '../validate';

export interface SyncRouteDeps {
  db: Db;
  /** Tests replace the reward replay. */
  apply?: ApplyCompleted;
}

// 200 events of a few hundred bytes each exceed the global 64 KB body limit.
const SYNC_BODY_LIMIT = 1024 * 1024;

export function syncRoutes(app: FastifyInstance, { db, apply }: SyncRouteDeps): void {
  app.post('/api/v1/sync', { bodyLimit: SYNC_BODY_LIMIT }, async (request): Promise<SyncResponse> => {
    const { playerId, events } = parseBody(syncRequestSchema, request.body);
    if (!(await playerExists(db, playerId))) throw new ApiError(404, 'NOT_FOUND', 'Player not found');
    const outcome = await processSyncBatch(db, playerId, events, apply);
    return { ...outcome, progress: await loadProgress(db, playerId) };
  });

  app.post('/api/v1/imports/legacy', async (request): Promise<LegacyImportResponse> => {
    const { playerId, payload, payloadHash } = parseBody(legacyImportRequestSchema, request.body);
    // The server recomputes the hash, so a client cannot reuse another payload's hash.
    if ((await legacyPayloadHash(payload)) !== payloadHash) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'payloadHash does not match the payload');
    }
    if (!(await playerExists(db, playerId))) throw new ApiError(404, 'NOT_FOUND', 'Player not found');
    const result = await applyLegacyImport(db, playerId, payload, payloadHash);
    return { ...result, progress: await loadProgress(db, playerId) };
  });
}

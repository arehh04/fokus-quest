import {
  COMPANION_EVENTS,
  companionCatalog,
  type CatalogLine,
  type CompanionCatalog,
  type CompanionEvent,
} from '@fokus-quest/shared/agents/companion';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AiGateway } from '../ai/gateway';
import { runAiTask } from '../ai/runAiTask';
import { buildMessages, checkOutput } from '../ai/safety';
import type { Db } from '../db';
import { ApiError } from '../errors';
import { recordAiDecision } from '../repo/aiDecisions';
import { parseBody } from '../validate';

const companionBody = z.strictObject({
  key: z.string().min(1).max(64),
  event: z.enum(COMPANION_EVENTS as [CompanionEvent, ...CompanionEvent[]]),
  playerId: z.uuid().optional(),
  sessionId: z.uuid().optional(),
});

export interface AiCompanionDeps {
  gateway: AiGateway;
  db: Db;
  timeoutMs?: number;
  catalog?: CompanionCatalog;
}

function findLine(catalog: CompanionCatalog, key: string): CatalogLine | undefined {
  const groups: CatalogLine[][] = [...Object.values(catalog.lines ?? {}), ...Object.values(catalog.adapted ?? {})];
  for (const lines of groups) {
    const hit = lines.find((l) => l.key === key);
    if (hit) return hit;
  }
  return undefined;
}

/**
 * POST /api/v1/ai/companion. The client sends a catalog key; the server looks up the approved
 * base text, so only approved text is ever sent to the model. playerId and sessionId are used
 * for decision recording only and never reach the model.
 */
export function aiCompanionRoutes(app: FastifyInstance, deps: AiCompanionDeps): void {
  const { gateway, db } = deps;
  const catalog = deps.catalog ?? companionCatalog;

  // Rate limiting is the global aiRateLimit onRequest hook in server.ts.
  app.post('/api/v1/ai/companion', { bodyLimit: 2048 }, async (request) => {
    const body = parseBody(companionBody, request.body);
    const line = findLine(catalog, body.key);
    if (!line) throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid request', [{ path: 'key', message: 'unknown key' }]);

    const input = { key: body.key, event: body.event, base: line.text };
    const out = await runAiTask('companion', input, {
      gateway,
      buildMessages: (i) => buildMessages(i.event, i.base),
      validate: (raw) => {
        const checked = checkOutput(raw);
        return checked.ok ? checked.text : null;
      },
      fallback: (i) => i.base,
      record: async (row) => {
        if (!body.playerId || !db.configured) return;
        await recordAiDecision(db, {
          ...row,
          playerId: body.playerId,
          ...(body.sessionId ? { sessionId: body.sessionId } : {}),
        });
      },
      onRecordError: (name) => request.log.warn({ name }, 'ai decision not recorded'),
      maxTokens: 60,
      ...(deps.timeoutMs ? { timeoutMs: deps.timeoutMs } : {}),
    });

    // Log only the outcome, never text or ids.
    request.log.info({ event: body.event, source: out.source, reason: out.reason }, 'ai companion');
    return {
      key: body.key,
      text: out.result,
      source: out.source === 'llm' ? 'llm' : 'catalog',
      ...(out.reason ? { reason: out.reason } : {}),
    };
  });
}

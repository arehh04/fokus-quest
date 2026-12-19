import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { checkBase } from '../ai/safety';
import { llmStatus, rephrase, type LlmConfig } from '../ai/llm';
import { ApiError } from '../errors';
import { parseBody } from '../validate';

const rephraseBody = z.strictObject({ context: z.string(), text: z.string() });

export function aiRoutes(app: FastifyInstance, cfg: LlmConfig): void {
  // Public status. Never includes the key.
  app.get('/api/v1/ai/status', async () => {
    const { enabled, provider, model } = llmStatus(cfg);
    return { enabled, provider, model };
  });

  // Legacy routes, kept because apps/web/src/lib/coachLLM.ts calls them.
  app.get('/api/llm/status', async () => llmStatus(cfg));

  // Rate limiting for this route is the global aiRateLimit onRequest hook in server.ts.
  app.post('/api/coach/rephrase', { bodyLimit: 2048 }, async (request) => {
    const body = parseBody(rephraseBody, request.body);
    const problem = checkBase(body.context, body.text);
    if (problem) throw new ApiError(400, 'VALIDATION_ERROR', problem);
    const result = await rephrase(cfg, body.context, body.text);
    // Log only the outcome, never the text or any client detail.
    request.log.info(
      { context: body.context, source: result.source, reason: 'reason' in result ? result.reason : undefined },
      'coach rephrase',
    );
    return result;
  });
}

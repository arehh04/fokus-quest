import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { levelById } from '@fokus-quest/shared/agents/contentAgent';
import {
  directorInputFor,
  planDeterministic,
  validatePlan,
  type DirectorInput,
  type QuestPlan,
} from '@fokus-quest/shared/agents/questDirector';
import type { AiGateway } from '../ai/gateway';
import { buildQuestPlanMessages } from '../ai/questPlanPrompt';
import { runAiTask } from '../ai/runAiTask';
import type { Db } from '../db';
import type { Env } from '../env';
import { ApiError, errorBody } from '../errors';
import { createRateLimiter } from '../rateLimit';
import { recordAiDecision } from '../repo/aiDecisions';
import { parseBody } from '../validate';

const constraintsSchema = z.strictObject({
  maxOptions: z.union([z.literal(2), z.literal(3)]),
  hintsEnabled: z.boolean(),
  breakOffered: z.boolean(),
  maxItemsNextRound: z.number().int().min(1).max(50).optional(),
  nextActivityType: z.enum(['quick-tap', 'match-pair', 'sort']).optional(),
});

const statSchema = z.strictObject({
  itemId: z.string().min(1).max(64),
  firstTryRate: z.number().min(0).max(1),
  attempts: z.number().int().min(0).max(10_000),
  lastCorrect: z.boolean(),
});

export const questPlanBody = z.strictObject({
  levelId: z.string().min(1).max(64),
  stage: z.enum(['play', 'review']),
  stats: z.array(statSchema).max(50),
  constraints: constraintsSchema,
  playerId: z.uuid().optional(),
  sessionId: z.uuid().optional(),
});

/** Parses the model reply as JSON. Returns the plan only if it passes validatePlan. */
function validateRaw(raw: string, input: DirectorInput): QuestPlan | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  return validatePlan(parsed, input);
}

export interface QuestPlanRouteDeps {
  db: Db;
  gateway: AiGateway;
  env: Env;
}

export function aiQuestPlanRoutes(app: FastifyInstance, deps: QuestPlanRouteDeps): void {
  const limited = createRateLimiter(30);

  app.post('/api/v1/ai/quest-plan', async (request, reply) => {
    if (limited(request.ip)) {
      return reply.code(429).send(errorBody('RATE_LIMITED', 'Too many requests'));
    }
    const body = parseBody(questPlanBody, request.body);
    if (!levelById(body.levelId)) throw new ApiError(400, 'VALIDATION_ERROR', 'Unknown level');

    // Keep stats for known items only. The builder also ignores unknown ids.
    const stats: Record<string, { firstTryRate: number; attempts: number; lastCorrect: boolean }> = {};
    for (const s of body.stats) {
      stats[s.itemId] = { firstTryRate: s.firstTryRate, attempts: s.attempts, lastCorrect: s.lastCorrect };
    }

    // The allowed item set is built here. The client never chooses it.
    const input = directorInputFor(body.levelId, body.stage, stats, body.constraints, deps.env.CONTENT_POLICY);
    if (input.items.length === 0) throw new ApiError(400, 'VALIDATION_ERROR', 'No approved items for this level');

    const { playerId, sessionId } = body;
    const out = await runAiTask<DirectorInput, QuestPlan>('quest_plan', input, {
      gateway: deps.gateway,
      buildMessages: buildQuestPlanMessages,
      validate: validateRaw,
      fallback: planDeterministic,
      record: async (row) => {
        if (!playerId) return;
        await recordAiDecision(deps.db, { ...row, playerId, ...(sessionId ? { sessionId } : {}) });
      },
      onRecordError: (name) => request.log.warn({ err: name }, 'ai decision not recorded'),
      timeoutMs: deps.env.LLM_TIMEOUT_MS,
      maxTokens: 250,
      json: true,
    });

    return { plan: out.result, source: out.source, ...(out.reason ? { reason: out.reason } : {}) };
  });
}

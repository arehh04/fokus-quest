import { randomBytes } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  buildFacts,
  REPORT_DISCLAIMER,
  templateIntro,
  validateIntro,
  type AnswerEvent,
  type ReportFacts,
} from '@fokus-quest/shared/agents/report';
import type { AiGateway } from '../ai/gateway';
import { buildReportMessages } from '../ai/reportPrompt';
import { runAiTask } from '../ai/runAiTask';
import type { Db } from '../db';
import { ApiError } from '../errors';
import { gradeAnswer } from '../replay/compute';
import { recordAiDecision } from '../repo/aiDecisions';
import {
  findReportBySession,
  findReportByToken,
  loadSessionEvents,
  saveReport,
  type StoredReport,
} from '../repo/reports';
import { parseBody } from '../validate';

const sessionParams = z.strictObject({ id: z.string().uuid() });
const emptyBody = z.strictObject({});
const tokenParams = z.strictObject({ reportToken: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/) });

export interface SessionReport {
  facts: ReportFacts;
  intro: string;
  source: 'llm' | 'template';
  disclaimer: string;
}

export interface ReportRouteDeps {
  gateway: AiGateway;
  db: Db;
  timeoutMs?: number;
}

/** Re-grades an answer event on the server. Response time and any client "correct" flag are ignored. */
function gradeEvent(e: AnswerEvent): boolean {
  const p = e.payload;
  return gradeAnswer({
    itemId: p.itemId,
    stage: p.stage,
    activityType: p.activityType,
    ...(p.chosenItemId !== undefined ? { chosenItemId: p.chosenItemId } : {}),
    ...(p.chosenGroupKey !== undefined ? { chosenGroupKey: p.chosenGroupKey } : {}),
  });
}

const toReport = (r: StoredReport): SessionReport => ({
  facts: r.facts,
  intro: r.intro,
  source: r.source,
  disclaimer: REPORT_DISCLAIMER,
});

export function reportRoutes(app: FastifyInstance, deps: ReportRouteDeps): void {
  const { db, gateway } = deps;

  app.post('/api/v1/sessions/:id/report', async (request, reply) => {
    const { id } = parseBody(sessionParams, request.params);
    parseBody(emptyBody, request.body);

    const session = await loadSessionEvents(db, id);
    if (!session) throw new ApiError(404, 'NOT_FOUND', 'Session not found');

    const existing = await findReportBySession(db, id);
    if (existing) return reply.code(200).send({ reportToken: existing.token, report: toReport(existing) });

    const facts = buildFacts(session, gradeEvent);
    const ai = await runAiTask<ReportFacts, string>('report', facts, {
      gateway,
      buildMessages: buildReportMessages,
      validate: (raw, input) => validateIntro(raw, input),
      fallback: templateIntro,
      record: async (row) => {
        await recordAiDecision(db, { ...row, playerId: session.playerId, sessionId: id });
      },
      maxTokens: 120,
      ...(deps.timeoutMs !== undefined ? { timeoutMs: deps.timeoutMs } : {}),
      onRecordError: (name) => request.log.warn({ err: name }, 'ai decision not recorded'),
    });

    // 128 random bits, base64url (22 characters).
    const token = randomBytes(16).toString('base64url');
    const stored: StoredReport = {
      token,
      facts,
      intro: ai.result,
      source: ai.source === 'llm' ? 'llm' : 'template',
    };
    await saveReport(db, id, stored);

    // A concurrent request may have saved first; return whatever is stored.
    const saved = (await findReportBySession(db, id)) ?? stored;
    return reply.code(saved.token === token ? 201 : 200).send({ reportToken: saved.token, report: toReport(saved) });
  });

  app.get('/api/v1/reports/:reportToken', async (request) => {
    const parsed = tokenParams.safeParse(request.params);
    if (!parsed.success) throw new ApiError(404, 'NOT_FOUND', 'Report not found');
    const found = await findReportByToken(db, parsed.data.reportToken);
    if (!found) throw new ApiError(404, 'NOT_FOUND', 'Report not found');
    return { report: toReport(found) };
  });
}

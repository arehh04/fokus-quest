import type { AiTask } from '../ai/gateway';
import type { Queryable } from '../db';

export interface AiDecisionRow {
  task: AiTask;
  /** sha256 hex of the canonical input. The raw input is never stored. */
  inputHash: string;
  output: unknown;
  source: 'llm' | 'fallback';
  model: string | null;
  latencyMs: number | null;
  reason: string | null;
  /** ai_decisions.player_id is NOT NULL, so a row without a playerId is skipped. */
  playerId?: string;
  sessionId?: string;
}

/**
 * Inserts one ai_decisions row. Returns false when skipped (no playerId, because the
 * table requires one). Throws on database errors; runAiTask swallows them.
 */
export async function recordAiDecision(db: Queryable, row: AiDecisionRow): Promise<boolean> {
  if (!row.playerId) return false;
  await db.query(
    `INSERT INTO ai_decisions (player_id, session_id, task, input_hash, output, source, model, latency_ms, reason)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9)`,
    [
      row.playerId,
      row.sessionId ?? null,
      row.task,
      row.inputHash,
      row.output === undefined ? null : JSON.stringify(row.output),
      row.source,
      row.model,
      row.latencyMs,
      row.reason,
    ],
  );
  return true;
}

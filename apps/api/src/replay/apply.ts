import { activityTypeSchema, ALL_LEVELS } from '@fokus-quest/shared';
import { z } from 'zod';
import { withTransaction, type Queryable } from '../db';
import { ApiError } from '../errors';
import { computeAttemptOutcome, type AnswerPayload, type AttemptOutcome } from './compute';

// Payloads were validated strictly at sync time. Here only the graded fields are read; extras are dropped.
const answerPayloadSchema = z.object({
  itemId: z.string().min(1),
  stage: z.enum(['play', 'review']),
  activityType: activityTypeSchema,
  chosenItemId: z.string().min(1).optional(),
  chosenGroupKey: z.string().min(1).optional(),
});

export interface ApplyResult {
  /** True when the attempt had already been applied and nothing was written. */
  alreadyApplied: boolean;
  levelId: string;
  starsEarned: number;
  xpGained: number;
  objectiveMet: boolean;
  neededReview: boolean;
  firstTryCorrect: number;
  totalItems: number;
  /** Only present on the call that applied the attempt. */
  detail?: AttemptOutcome;
}

interface AttemptRow {
  level_id: string;
  completed_at: string | Date | null;
  first_try_correct: number;
  total_items: number;
  needed_review: boolean;
  objective_met: boolean;
  stars_awarded: number;
  xp_awarded: number;
}

/**
 * Re-grades a completed attempt from raw events and writes the authoritative rewards.
 * Runs in one transaction and is idempotent per attempt id.
 */
export function applyAttemptCompleted(
  db: Queryable,
  playerId: string,
  sessionId: string,
  attemptId: string,
): Promise<ApplyResult> {
  return withTransaction(db, async (q) => {
    const started = await q.query<{ payload: { levelId?: unknown } }>(
      `SELECT payload FROM game_events
        WHERE player_id = $1 AND session_id = $2 AND type = 'attempt_started' AND payload->>'attemptId' = $3
        ORDER BY seq LIMIT 1`,
      [playerId, sessionId, attemptId],
    );
    const levelId = started.rows[0]?.payload.levelId;
    if (typeof levelId !== 'string') {
      throw new ApiError(400, 'VALIDATION_ERROR', 'attempt_completed has no matching attempt_started');
    }
    const level = ALL_LEVELS.find((l) => l.id === levelId);
    if (!level) throw new ApiError(400, 'VALIDATION_ERROR', `Unknown level: ${levelId}`);

    // Create the row if absent, then lock it so concurrent syncs serialise on this attempt.
    await q.query(
      `INSERT INTO level_attempts (id, session_id, player_id, level_id) VALUES ($1, $2, $3, $4)
       ON CONFLICT (id) DO NOTHING`,
      [attemptId, sessionId, playerId, levelId],
    );
    const attempt = await q.query<AttemptRow>(
      `SELECT level_id, completed_at, first_try_correct, total_items, needed_review, objective_met,
              stars_awarded, xp_awarded
         FROM level_attempts WHERE id = $1 AND player_id = $2 AND session_id = $3 FOR UPDATE`,
      [attemptId, playerId, sessionId],
    );
    const row = attempt.rows[0];
    if (!row) throw new ApiError(400, 'VALIDATION_ERROR', 'Attempt belongs to another player or session');
    if (row.completed_at !== null) {
      return {
        alreadyApplied: true,
        levelId: row.level_id,
        starsEarned: row.stars_awarded,
        xpGained: row.xp_awarded,
        objectiveMet: row.objective_met,
        neededReview: row.needed_review,
        firstTryCorrect: row.first_try_correct,
        totalItems: row.total_items,
      };
    }

    const events = await q.query<{ payload: unknown }>(
      `SELECT payload FROM game_events
        WHERE player_id = $1 AND type = 'answer' AND payload->>'attemptId' = $2
        ORDER BY seq`,
      [playerId, attemptId],
    );
    const answers: AnswerPayload[] = [];
    for (const e of events.rows) {
      const parsed = answerPayloadSchema.safeParse(e.payload);
      if (parsed.success) answers.push(parsed.data);
    }

    const prior = await q.query<{ best_stars: number; completions: number }>(
      'SELECT best_stars, completions FROM player_level_progress WHERE player_id = $1 AND level_id = $2',
      [playerId, levelId],
    );
    const before = await q.query<{ n: string | number }>(
      `SELECT count(*) AS n FROM level_attempts
        WHERE session_id = $1 AND completed_at IS NOT NULL AND id <> $2`,
      [sessionId, attemptId],
    );

    const outcome = computeAttemptOutcome({
      level,
      answers,
      priorBestStars: prior.rows[0]?.best_stars ?? 0,
      alreadyCompleted: (prior.rows[0]?.completions ?? 0) > 0,
      sessionLevelsCompletedBefore: Number(before.rows[0]?.n ?? 0),
    });

    await q.query(
      `UPDATE level_attempts
          SET completed_at = now(), first_try_correct = $2, total_items = $3, needed_review = $4,
              objective_met = $5, stars_awarded = $6, xp_awarded = $7
        WHERE id = $1`,
      [
        attemptId,
        outcome.firstTryCorrect,
        outcome.totalItems,
        outcome.neededReview,
        outcome.objectiveMet,
        outcome.starsEarned,
        outcome.xpGained,
      ],
    );

    await q.query(
      `INSERT INTO player_level_progress (player_id, level_id, best_stars, completions) VALUES ($1, $2, $3, 1)
       ON CONFLICT (player_id, level_id) DO UPDATE
         SET best_stars = GREATEST(player_level_progress.best_stars, EXCLUDED.best_stars),
             completions = player_level_progress.completions + 1`,
      [playerId, levelId, outcome.bestStars],
    );

    // Ledger amounts must be positive. A first completion is at least 20 XP; a replay is 5.
    const base = outcome.xpGained - outcome.streakBonus;
    const ledger: [number, string][] = [[base, outcome.firstCompletion ? 'level_first' : 'level_replay']];
    if (outcome.streakBonus > 0) ledger.push([outcome.streakBonus, 'session_bonus']);
    for (const [amount, reason] of ledger) {
      await q.query('INSERT INTO xp_ledger (player_id, attempt_id, amount, reason) VALUES ($1, $2, $3, $4)', [
        playerId,
        attemptId,
        amount,
        reason,
      ]);
    }

    for (const s of outcome.itemStats) {
      await q.query(
        `INSERT INTO item_stats (player_id, item_id, attempts, first_try_correct, last_correct)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (player_id, item_id) DO UPDATE
           SET attempts = item_stats.attempts + EXCLUDED.attempts,
               first_try_correct = item_stats.first_try_correct + EXCLUDED.first_try_correct,
               last_correct = EXCLUDED.last_correct`,
        [playerId, s.itemId, s.attempts, s.firstTryCorrect, s.lastCorrect],
      );
    }

    if (outcome.revealWorldId) {
      await q.query(
        `INSERT INTO player_world_reveals (player_id, world_id) VALUES ($1, $2)
         ON CONFLICT (player_id, world_id) DO NOTHING`,
        [playerId, outcome.revealWorldId],
      );
    }

    return {
      alreadyApplied: false,
      levelId,
      starsEarned: outcome.starsEarned,
      xpGained: outcome.xpGained,
      objectiveMet: outcome.objectiveMet,
      neededReview: outcome.neededReview,
      firstTryCorrect: outcome.firstTryCorrect,
      totalItems: outcome.totalItems,
      detail: outcome,
    };
  });
}

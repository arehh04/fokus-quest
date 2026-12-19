import { LEVELS, WORLDS, type LegacyImportResponse, type LegacyPayload } from '@fokus-quest/shared';
import { withTransaction, type Db, type Queryable } from '../db';

type Applied = Pick<LegacyImportResponse, 'status' | 'applied' | 'skipped'>;

/**
 * Applies a legacy LocalStorage payload once per (player, payload hash). Rewards only grow:
 * stars use GREATEST and XP is added as the difference to what earlier imports already granted.
 */
export function applyLegacyImport(
  db: Queryable & Partial<Pick<Db, 'transaction'>>,
  playerId: string,
  payload: LegacyPayload,
  payloadHash: string,
): Promise<Applied> {
  const levelIds = new Set(LEVELS.map((l) => l.id));
  const worldIds = new Set(WORLDS.map((w) => w.id));

  return withTransaction(db, async (q) => {
    const fresh = await q.query(
      `INSERT INTO legacy_imports (player_id, payload_hash, status) VALUES ($1, $2, 'applied')
       ON CONFLICT (player_id, payload_hash) DO NOTHING RETURNING id`,
      [playerId, payloadHash],
    );
    const row = fresh.rows[0] as { id: string } | undefined;
    if (!row) return { status: 'already_applied', applied: { levels: 0, xp: 0, worlds: 0 }, skipped: [] };

    const claimed = [...new Set([...payload.completed, ...Object.keys(payload.stars)])];
    const levels = claimed.filter((id) => levelIds.has(id));
    const worlds = [...new Set(payload.revealed)].filter((id) => worldIds.has(id));
    const skipped = [
      ...claimed.filter((id) => !levelIds.has(id)),
      ...payload.revealed.filter((id) => !worldIds.has(id)),
    ];

    for (const id of levels) {
      await q.query(
        `INSERT INTO player_level_progress (player_id, level_id, best_stars, completions) VALUES ($1, $2, $3, 1)
         ON CONFLICT (player_id, level_id) DO UPDATE
           SET best_stars = GREATEST(player_level_progress.best_stars, EXCLUDED.best_stars),
               completions = GREATEST(player_level_progress.completions, 1)`,
        [playerId, id, payload.stars[id] ?? 0],
      );
    }

    const prior = await q.query<{ total: string | number | null }>(
      `SELECT sum(amount) AS total FROM xp_ledger WHERE player_id = $1 AND reason = 'legacy_import'`,
      [playerId],
    );
    const xp = Math.max(0, payload.xp - Number(prior.rows[0]?.total ?? 0));
    if (xp > 0) {
      await q.query(`INSERT INTO xp_ledger (player_id, amount, reason) VALUES ($1, $2, 'legacy_import')`, [
        playerId,
        xp,
      ]);
    }

    // Legacy players have already seen their reveals, so the cloud animation must not replay.
    for (const id of worlds) {
      await q.query(
        `INSERT INTO player_world_reveals (player_id, world_id, seen_at) VALUES ($1, $2, now())
         ON CONFLICT (player_id, world_id) DO NOTHING`,
        [playerId, id],
      );
    }

    const applied = { levels: levels.length, xp, worlds: worlds.length };
    await q.query('UPDATE legacy_imports SET result = $2::jsonb WHERE id = $1', [row.id, JSON.stringify({ applied, skipped })]);
    return { status: 'applied', applied, skipped };
  });
}

import type { ProgressSnapshot } from '../contracts';
import type { Queryable } from '../db';

/** Builds the confirmed snapshot for a player. The caller has already checked the player exists. */
export async function loadProgress(q: Queryable, playerId: string): Promise<ProgressSnapshot> {
  const [seq, xp, levels, worlds] = await Promise.all([
    q.query<{ seq: string | number | null }>('SELECT max(seq) AS seq FROM game_events WHERE player_id = $1', [playerId]),
    q.query<{ total: string | number | null }>('SELECT sum(amount) AS total FROM xp_ledger WHERE player_id = $1', [
      playerId,
    ]),
    q.query<{
      id: string;
      world_id: string;
      best_stars: number | null;
      completions: number | null;
      has_progress: boolean;
    }>(
      `SELECT l.id, l.world_id, p.best_stars, p.completions, (p.player_id IS NOT NULL) AS has_progress
         FROM levels l
         LEFT JOIN player_level_progress p ON p.level_id = l.id AND p.player_id = $1
        ORDER BY l.world_id, l.sort_order`,
      [playerId],
    ),
    q.query<{
      id: string;
      availability: 'playable' | 'preview' | 'hidden';
      revealed: boolean;
      seen_at: string | Date | null;
    }>(
      `SELECT w.id, w.availability, (r.player_id IS NOT NULL) AS revealed, r.seen_at
         FROM worlds w
         LEFT JOIN player_world_reveals r ON r.world_id = w.id AND r.player_id = $1
        ORDER BY w.id`,
      [playerId],
    ),
  ]);

  // Order 1 of each world is always unlocked; later levels need a progress row on the previous level.
  const levelOut: ProgressSnapshot['levels'] = [];
  let prevWorld: string | null = null;
  let prevHasProgress = false;
  for (const l of levels.rows) {
    const first = l.world_id !== prevWorld;
    levelOut.push({
      levelId: l.id,
      unlocked: first || prevHasProgress,
      bestStars: l.best_stars ?? 0,
      completions: l.completions ?? 0,
    });
    prevWorld = l.world_id;
    prevHasProgress = l.has_progress;
  }

  return {
    playerId,
    asOfSeq: Number(seq.rows[0]?.seq ?? 0),
    xpTotal: Number(xp.rows[0]?.total ?? 0),
    levels: levelOut,
    worlds: worlds.rows.map((w) => ({
      worldId: w.id,
      state: w.revealed && w.availability === 'hidden' ? 'preview' : w.availability,
      pendingReveal: w.revealed && w.seen_at === null,
    })),
  };
}

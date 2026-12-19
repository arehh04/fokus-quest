import type { Queryable } from '../db';

export async function createPlayer(q: Queryable): Promise<string> {
  const res = await q.query<{ id: string }>('INSERT INTO players DEFAULT VALUES RETURNING id');
  const row = res.rows[0];
  if (!row) throw new Error('player insert returned no row');
  return row.id;
}

/** Deletes the player; foreign keys cascade to all player rows (Req 11.4). True when a row was removed. */
export async function deletePlayer(q: Queryable, id: string): Promise<boolean> {
  const res = await q.query('DELETE FROM players WHERE id = $1', [id]);
  return (res.rowCount ?? 0) > 0;
}

export async function playerExists(q: Queryable, id: string): Promise<boolean> {
  const res = await q.query('SELECT 1 FROM players WHERE id = $1', [id]);
  return res.rows.length > 0;
}

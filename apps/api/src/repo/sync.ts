import { gameEventSchema, MAX_BATCH, type GameEvent, type SyncRejection } from '@fokus-quest/shared';
import { withTransaction, type Db, type Queryable } from '../db';
import { ApiError } from '../errors';
import { applyAttemptCompleted } from '../replay/apply';

export type ApplyCompleted = (q: Queryable, playerId: string, sessionId: string, attemptId: string) => Promise<unknown>;

export interface SyncOutcome {
  acknowledged: string[];
  rejected: SyncRejection[];
}

function rawEventId(raw: unknown, index: number): string {
  if (raw && typeof raw === 'object') {
    const id = (raw as { eventId?: unknown }).eventId;
    if (typeof id === 'string' && id.length > 0 && id.length <= 64) return id;
  }
  // The client cannot match an unnamed event, so name it by its position in the batch.
  return `index:${index}`;
}

/** What one batch already knows from two prefetch queries, so each event needs no lookups of its own. */
interface BatchContext {
  /** event id -> owner, for ids already stored. */
  events: Map<string, string>;
  /** session id -> owner, for sessions already stored or created earlier in this batch. */
  sessions: Map<string, string>;
}

async function prefetch(q: Queryable, events: GameEvent[]): Promise<BatchContext> {
  const eventIds = events.map((e) => e.eventId);
  const sessionIds = [...new Set(events.map((e) => e.sessionId))];
  const [known, sessions] = await Promise.all([
    q.query<{ id: string; player_id: string }>('SELECT id, player_id FROM game_events WHERE id = ANY($1::uuid[])', [eventIds]),
    q.query<{ id: string; player_id: string }>('SELECT id, player_id FROM play_sessions WHERE id = ANY($1::uuid[])', [sessionIds]),
  ]);
  return {
    events: new Map(known.rows.map((r) => [r.id, r.player_id])),
    sessions: new Map(sessions.rows.map((r) => [r.id, r.player_id])),
  };
}

/**
 * Stores one new event and applies its side effects. The caller has already ruled out known event ids.
 * Throws ApiError for a permanent problem with this event.
 */
async function storeEvent(
  q: Queryable,
  playerId: string,
  ev: GameEvent,
  apply: ApplyCompleted,
  ctx: BatchContext,
): Promise<'stored' | 'duplicate'> {
  if (!ctx.sessions.has(ev.sessionId)) {
    await q.query('INSERT INTO play_sessions (id, player_id) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING', [
      ev.sessionId,
      playerId,
    ]);
    const session = await q.query<{ player_id: string }>('SELECT player_id FROM play_sessions WHERE id = $1', [
      ev.sessionId,
    ]);
    if (session.rows[0]) ctx.sessions.set(ev.sessionId, session.rows[0].player_id);
  }
  if (ctx.sessions.get(ev.sessionId) !== playerId) {
    throw new ApiError(409, 'SESSION_CONFLICT', 'Session belongs to another player');
  }

  const inserted = await q.query(
    `INSERT INTO game_events (id, player_id, session_id, seq, type, payload, client_at)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7) ON CONFLICT DO NOTHING RETURNING id`,
    [ev.eventId, playerId, ev.sessionId, ev.seq, ev.type, JSON.stringify(ev.payload), ev.clientAt],
  );
  if (inserted.rows.length === 0) {
    // A concurrent request may have stored this very event between the check and the insert.
    const again = await q.query<{ player_id: string }>('SELECT player_id FROM game_events WHERE id = $1', [ev.eventId]);
    if (again.rows[0]?.player_id === playerId) return 'duplicate';
    throw new ApiError(409, 'SEQ_CONFLICT', 'Sequence number already used by a different event');
  }

  switch (ev.type) {
    case 'session_ended':
      await q.query('UPDATE play_sessions SET ended_at = COALESCE(ended_at, now()) WHERE id = $1', [ev.sessionId]);
      break;
    case 'attempt_completed':
      await apply(q, playerId, ev.sessionId, ev.payload.attemptId);
      break;
    case 'reveal_seen':
      await q.query(
        'UPDATE player_world_reveals SET seen_at = COALESCE(seen_at, now()) WHERE player_id = $1 AND world_id = $2',
        [playerId, ev.payload.worldId],
      );
      break;
    case 'settings_changed':
      await q.query('UPDATE players SET settings = settings || $2::jsonb WHERE id = $1', [
        playerId,
        JSON.stringify(ev.payload.settings),
      ]);
      break;
    default:
      break; // Other events are stored for the report and the Quest Director only.
  }
  return 'stored';
}

/**
 * Processes a batch idempotently. Each event runs under a savepoint, so a rejected event leaves no
 * partial writes and the rest of the batch still applies. Any other error aborts the whole batch.
 */
export async function processSyncBatch(
  db: Db,
  playerId: string,
  rawEvents: unknown[],
  apply: ApplyCompleted = applyAttemptCompleted,
): Promise<SyncOutcome> {
  if (rawEvents.length > MAX_BATCH) throw new ApiError(400, 'VALIDATION_ERROR', `At most ${MAX_BATCH} events per batch`);

  const rejected: SyncRejection[] = [];
  const events: GameEvent[] = [];
  const seen = new Set<string>();
  rawEvents.forEach((raw, i) => {
    const parsed = gameEventSchema.safeParse(raw);
    if (!parsed.success) {
      rejected.push({ eventId: rawEventId(raw, i), code: 'VALIDATION_ERROR' });
    } else if (!seen.has(parsed.data.eventId)) {
      // The same id twice in one batch is one event; the second copy is dropped.
      seen.add(parsed.data.eventId);
      events.push(parsed.data);
    }
  });
  events.sort((a, b) => a.seq - b.seq);

  const acknowledged: string[] = [];
  if (events.length === 0) return { acknowledged, rejected };
  await withTransaction(db, async (tx) => {
    const ctx = await prefetch(tx, events);
    for (const ev of events) {
      const owner = ctx.events.get(ev.eventId);
      if (owner !== undefined) {
        // Already stored: a re-send is acknowledged again, another player's id is rejected. No writes either way.
        if (owner === playerId) acknowledged.push(ev.eventId);
        else rejected.push({ eventId: ev.eventId, code: 'EVENT_CONFLICT' });
        continue;
      }
      const sessionsBefore = new Map(ctx.sessions);
      await tx.query('SAVEPOINT sync_event');
      try {
        await storeEvent(tx, playerId, ev, apply, ctx);
        await tx.query('RELEASE SAVEPOINT sync_event');
        acknowledged.push(ev.eventId);
      } catch (err) {
        if (!(err instanceof ApiError)) throw err;
        await tx.query('ROLLBACK TO SAVEPOINT sync_event');
        ctx.sessions = sessionsBefore; // a rolled-back session insert is not ours to reuse
        rejected.push({ eventId: ev.eventId, code: err.code });
      }
    }
  });
  return { acknowledged, rejected };
}

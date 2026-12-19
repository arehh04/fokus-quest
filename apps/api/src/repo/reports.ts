import { gameEventSchema, type GameEvent } from '@fokus-quest/shared/schemas';
import type { ReportFacts, SessionEvents } from '@fokus-quest/shared/agents/report';
import type { Queryable } from '../db';

export interface StoredReport {
  token: string;
  facts: ReportFacts;
  intro: string;
  source: 'llm' | 'template';
}

const toIso = (v: unknown): string | undefined => {
  if (v instanceof Date) return Number.isFinite(v.getTime()) ? v.toISOString() : undefined;
  if (typeof v === 'string') {
    const t = Date.parse(v);
    return Number.isFinite(t) ? new Date(t).toISOString() : undefined;
  }
  return undefined;
};

/**
 * Loads the session, its stored events (by seq) and the levels of its completed attempts.
 * Returns null when the session does not exist. `playerId` is for server use only.
 * Rows that do not parse as a known game event are skipped.
 */
export async function loadSessionEvents(
  db: Queryable,
  sessionId: string,
): Promise<(SessionEvents & { playerId: string }) | null> {
  const s = await db.query<{ player_id: string; started_at: unknown; ended_at: unknown }>(
    'SELECT player_id, started_at, ended_at FROM play_sessions WHERE id = $1',
    [sessionId],
  );
  const session = s.rows[0];
  if (!session) return null;

  const ev = await db.query<{ id: string; seq: string | number; type: string; payload: unknown; client_at: unknown }>(
    `SELECT id, seq, type, payload, COALESCE(client_at, received_at) AS client_at
       FROM game_events WHERE session_id = $1 ORDER BY seq`,
    [sessionId],
  );
  const events: GameEvent[] = [];
  for (const r of ev.rows) {
    const parsed = gameEventSchema.safeParse({
      eventId: r.id,
      seq: Number(r.seq),
      clientAt: toIso(r.client_at),
      sessionId,
      type: r.type,
      payload: r.payload ?? {},
    });
    if (parsed.success) events.push(parsed.data);
  }

  const att = await db.query<{ level_id: string }>(
    'SELECT level_id FROM level_attempts WHERE session_id = $1 AND completed_at IS NOT NULL',
    [sessionId],
  );

  const startedAt = toIso(session.started_at) ?? new Date(0).toISOString();
  const endedAt = toIso(session.ended_at);
  return {
    playerId: session.player_id,
    startedAt,
    ...(endedAt ? { endedAt } : {}),
    events,
    completedAttemptLevels: att.rows.map((r) => r.level_id),
  };
}

interface ReportRow {
  report_token: string;
  facts: ReportFacts;
  intro: string;
  source: 'llm' | 'template';
}

const toStored = (r: ReportRow): StoredReport => ({ token: r.report_token, facts: r.facts, intro: r.intro, source: r.source });

/** Inserts the report. A report that already exists for the session is left unchanged. */
export async function saveReport(db: Queryable, sessionId: string, report: StoredReport): Promise<void> {
  await db.query(
    `INSERT INTO session_reports (session_id, report_token, facts, intro, source)
     VALUES ($1, $2, $3::jsonb, $4, $5)
     ON CONFLICT (session_id) DO NOTHING`,
    [sessionId, report.token, JSON.stringify(report.facts), report.intro, report.source],
  );
}

export async function findReportByToken(db: Queryable, token: string): Promise<StoredReport | null> {
  const res = await db.query<ReportRow>(
    'SELECT report_token, facts, intro, source FROM session_reports WHERE report_token = $1',
    [token],
  );
  return res.rows[0] ? toStored(res.rows[0]) : null;
}

export async function findReportBySession(db: Queryable, sessionId: string): Promise<StoredReport | null> {
  const res = await db.query<ReportRow>(
    'SELECT report_token, facts, intro, source FROM session_reports WHERE session_id = $1',
    [sessionId],
  );
  return res.rows[0] ? toStored(res.rows[0]) : null;
}

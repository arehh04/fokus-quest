import { describe, expect, it } from 'vitest';
import { canonicalJson, legacyPayloadHash, type LegacyPayload } from '@fokus-quest/shared';
import type { Db } from '../db';
import { loadEnv } from '../env';
import { buildServer } from '../server';

const PID = '11111111-1111-4111-8111-111111111111';
const OTHER = '99999999-9999-4999-8999-999999999999';
const SID = '33333333-3333-4333-8333-333333333333';

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

interface State {
  players: Set<string>;
  events: Map<string, { player: string; seq: number; type: string }>;
  seqs: Set<string>;
  sessions: Map<string, string>;
  ended: Set<string>;
  legacy: Set<string>;
  xpLegacy: number;
  progressRows: Map<string, number>;
}

function newState(): State {
  return {
    players: new Set([PID, OTHER]),
    events: new Map(),
    seqs: new Set(),
    sessions: new Map(),
    ended: new Set(),
    legacy: new Set(),
    xpLegacy: 0,
    progressRows: new Map(),
  };
}

/** In-memory Db that understands only the statements the sync routes issue. Savepoints snapshot the state. */
function fakeDb(state: State) {
  let saved: State | undefined;
  const clone = (s: State): State => ({
    players: new Set(s.players),
    events: new Map(s.events),
    seqs: new Set(s.seqs),
    sessions: new Map(s.sessions),
    ended: new Set(s.ended),
    legacy: new Set(s.legacy),
    xpLegacy: s.xpLegacy,
    progressRows: new Map(s.progressRows),
  });
  const db: Db = {
    transaction: (fn) => fn(db),
    configured: true,
    ping: async () => true,
    close: async () => {},
    async query<R extends object = Record<string, unknown>>(text: string, p: unknown[] = []) {
      const t = text.replace(/\s+/g, ' ').trim();
      const rows = (r: object[]) => ({ rows: r as R[], rowCount: r.length });
      if (t === 'SAVEPOINT sync_event') {
        saved = clone(state);
        return rows([]);
      }
      if (t === 'ROLLBACK TO SAVEPOINT sync_event') {
        if (saved) Object.assign(state, clone(saved));
        return rows([]);
      }
      if (t === 'RELEASE SAVEPOINT sync_event') return rows([]);
      if (t.startsWith('SELECT 1 FROM players')) return rows(state.players.has(String(p[0])) ? [{ x: 1 }] : []);
      if (t.startsWith('SELECT id, player_id FROM game_events')) {
        const ids = p[0] as string[];
        return rows(ids.filter((i) => state.events.has(i)).map((i) => ({ id: i, player_id: state.events.get(i)!.player })));
      }
      if (t.startsWith('SELECT id, player_id FROM play_sessions')) {
        const ids = p[0] as string[];
        return rows(ids.filter((i) => state.sessions.has(i)).map((i) => ({ id: i, player_id: state.sessions.get(i)! })));
      }
      if (t.startsWith('SELECT player_id FROM game_events')) {
        const e = state.events.get(String(p[0]));
        return rows(e ? [{ player_id: e.player }] : []);
      }
      if (t.startsWith('INSERT INTO play_sessions')) {
        if (!state.sessions.has(String(p[0]))) state.sessions.set(String(p[0]), String(p[1]));
        return rows([]);
      }
      if (t.startsWith('SELECT player_id FROM play_sessions')) {
        const o = state.sessions.get(String(p[0]));
        return rows(o ? [{ player_id: o }] : []);
      }
      if (t.startsWith('INSERT INTO game_events')) {
        const key = `${String(p[1])}:${String(p[3])}`;
        if (state.events.has(String(p[0])) || state.seqs.has(key)) return rows([]);
        state.events.set(String(p[0]), { player: String(p[1]), seq: Number(p[3]), type: String(p[4]) });
        state.seqs.add(key);
        return rows([{ id: p[0] as string }]);
      }
      if (t.startsWith('UPDATE play_sessions SET ended_at')) {
        state.ended.add(String(p[0]));
        return rows([]);
      }
      if (t.startsWith('UPDATE player_world_reveals') || t.startsWith('UPDATE players SET settings')) return rows([]);
      if (t.includes('max(seq)')) {
        const seqs = [...state.events.values()].filter((e) => e.player === String(p[0])).map((e) => e.seq);
        return rows([{ seq: seqs.length ? String(Math.max(...seqs)) : null }]);
      }
      if (t.includes('sum(amount)') && t.includes("reason = 'legacy_import'")) return rows([{ total: String(state.xpLegacy) }]);
      if (t.includes('sum(amount)')) return rows([{ total: null }]);
      if (t.includes('FROM levels l') || t.includes('FROM worlds w')) return rows([]);
      if (t.startsWith('INSERT INTO legacy_imports')) {
        const key = `${String(p[0])}:${String(p[1])}`;
        if (state.legacy.has(key)) return rows([]);
        state.legacy.add(key);
        return rows([{ id: 'imp-1' }]);
      }
      if (t.startsWith('INSERT INTO player_level_progress')) {
        const k = String(p[1]);
        state.progressRows.set(k, Math.max(state.progressRows.get(k) ?? 0, Number(p[2])));
        return rows([]);
      }
      if (t.startsWith(`INSERT INTO xp_ledger`)) {
        state.xpLegacy += Number(p[1]);
        return rows([]);
      }
      if (t.startsWith('INSERT INTO player_world_reveals') || t.startsWith('UPDATE legacy_imports')) return rows([]);
      throw new Error(`fake db: unexpected SQL: ${t}`);
    },
  };
  return db;
}

function setup(state = newState()) {
  const applied: string[] = [];
  const db = fakeDb(state);
  const app = buildServer({
    env: loadEnv({}),
    db,
    logger: false,
    // Reward replay is covered by the replay tests. Here it only records calls.
    syncApply: async (_q, _player, _session, attemptId) => void applied.push(attemptId),
  });
  return { app, state, applied };
}

function ev(n: number, type: string, payload: object, session = SID) {
  return { eventId: uuid(n), seq: n, clientAt: '2025-01-01T10:00:00.000Z', sessionId: session, type, payload };
}

const started = (n: number) => ev(n, 'attempt_started', { attemptId: uuid(500), levelId: 'faith-village-1', catalogVersion: 1 });
const completed = (n: number) => ev(n, 'attempt_completed', { attemptId: uuid(500) });

async function sync(app: ReturnType<typeof buildServer>, events: unknown[], playerId = PID) {
  const res = await app.inject({ method: 'POST', url: '/api/v1/sync', payload: { playerId, events } });
  return { status: res.statusCode, json: res.json() };
}

describe('sync round trips', () => {
  it('a 200-event batch of one session needs a handful of statements per event, not seven', async () => {
    const state = newState();
    const db = fakeDb(state);
    const calls: string[] = [];
    const wrapped: Db = { ...db, query: ((t: string, p?: unknown[]) => (calls.push(t), db.query(t, p))) as Db['query'] };
    const app = buildServer({ env: loadEnv({}), db: wrapped, logger: false, syncApply: async () => undefined });
    const events = Array.from({ length: 200 }, (_, i) => ev(i + 1, 'adaptation', { attemptId: uuid(500), kind: 'offer-hint', signal: {}, reasonKey: 'r' }));
    const res = await sync(app, events);
    expect(res.json.acknowledged).toHaveLength(200);
    const syncStatements = calls.filter((t) => /SAVEPOINT|game_events|play_sessions/.test(t)).length;
    expect(syncStatements).toBeLessThanOrEqual(200 * 3 + 5);
  });

  it('a full re-send writes nothing and opens no savepoint', async () => {
    const state = newState();
    const db = fakeDb(state);
    const batch = [ev(1, 'session_started', {}), started(2)];
    const app = buildServer({ env: loadEnv({}), db, logger: false, syncApply: async () => undefined });
    await sync(app, batch);
    const calls: string[] = [];
    const wrapped: Db = { ...db, query: ((t: string, p?: unknown[]) => (calls.push(t), db.query(t, p))) as Db['query'] };
    const app2 = buildServer({ env: loadEnv({}), db: wrapped, logger: false, syncApply: async () => undefined });
    const res = await sync(app2, batch);
    expect(res.json.acknowledged).toEqual([uuid(1), uuid(2)]);
    expect(calls.some((t) => /SAVEPOINT|INSERT/.test(t))).toBe(false);
  });

  it('two concurrent copies of one batch reward the attempt once', async () => {
    const { app, state, applied } = setup();
    const batch = [started(1), completed(2)];
    const [a, b] = await Promise.all([sync(app, batch), sync(app, batch)]);
    expect(a.json.acknowledged).toEqual([uuid(1), uuid(2)]);
    expect(b.json.acknowledged).toEqual([uuid(1), uuid(2)]);
    expect(state.events.size).toBe(2);
    expect(applied).toEqual([uuid(500)]);
  });
});

describe('POST /api/v1/sync', () => {
  it('acknowledges stored events and returns the snapshot', async () => {
    const { app, state } = setup();
    const res = await sync(app, [ev(1, 'session_started', {}), started(2)]);
    expect(res.status).toBe(200);
    expect(res.json.acknowledged).toEqual([uuid(1), uuid(2)]);
    expect(res.json.rejected).toEqual([]);
    expect(res.json.progress.asOfSeq).toBe(2);
    expect(state.events.size).toBe(2);
  });

  it('re-sends are no-ops that return the original acknowledgement (Req 12.9)', async () => {
    const { app, state, applied } = setup();
    const batch = [started(1), completed(2)];
    const first = await sync(app, batch);
    const second = await sync(app, batch);
    expect(second.json.acknowledged).toEqual(first.json.acknowledged);
    expect(state.events.size).toBe(2);
    expect(applied).toEqual([uuid(500)]); // rewards replayed once
  });

  it('rejects an invalid event and still stores the valid ones', async () => {
    const { app, state } = setup();
    const bad = { ...ev(2, 'answer', { attemptId: uuid(500) }), extra: true };
    const res = await sync(app, [ev(1, 'session_started', {}), bad, { nonsense: 1 }]);
    expect(res.json.acknowledged).toEqual([uuid(1)]);
    expect(res.json.rejected).toEqual([
      { eventId: uuid(2), code: 'VALIDATION_ERROR' },
      { eventId: 'index:2', code: 'VALIDATION_ERROR' },
    ]);
    expect(state.events.size).toBe(1);
  });

  it('rejects a reused sequence number and a session owned by another player, leaving no partial writes', async () => {
    const { app, state } = setup();
    await sync(app, [ev(1, 'session_started', {})]);
    const clash = ev(3, 'session_started', {});
    clash.seq = 1;
    const res = await sync(app, [clash]);
    expect(res.json.rejected).toEqual([{ eventId: uuid(3), code: 'SEQ_CONFLICT' }]);
    expect(state.events.has(uuid(3))).toBe(false);

    const stolen = await sync(app, [ev(9, 'session_started', {})], OTHER);
    expect(stolen.json.rejected).toEqual([{ eventId: uuid(9), code: 'SESSION_CONFLICT' }]);
    expect(state.events.has(uuid(9))).toBe(false);
  });

  it('rejects an attempt_completed whose replay fails, without storing the event', async () => {
    const state = newState();
    const { ApiError } = await import('../errors');
    const app = buildServer({
      env: loadEnv({}),
      db: fakeDb(state),
      logger: false,
      syncApply: async () => {
        throw new ApiError(400, 'VALIDATION_ERROR', 'no matching attempt_started');
      },
    });
    const res = await sync(app, [completed(1)]);
    expect(res.json.rejected).toEqual([{ eventId: uuid(1), code: 'VALIDATION_ERROR' }]);
    expect(state.events.size).toBe(0);
  });

  it('returns 404 for an unknown player and 400 for unknown body fields or oversize batches', async () => {
    const { app } = setup();
    expect((await sync(app, [], uuid(777))).status).toBe(404);
    const extra = await app.inject({ method: 'POST', url: '/api/v1/sync', payload: { playerId: PID, events: [], x: 1 } });
    expect(extra.statusCode).toBe(400);
    const big = Array.from({ length: 201 }, (_, i) => ev(i + 1, 'session_started', {}));
    expect((await sync(app, big)).status).toBe(400);
  });

  it('accepts a full 200-event batch above the default body limit', async () => {
    const { app, state } = setup();
    const pad = 'x'.repeat(400);
    const events = Array.from({ length: 200 }, (_, i) =>
      ev(i + 1, 'adaptation', { attemptId: uuid(500), kind: 'offer-hint', signal: { pad }, reasonKey: 'r' }),
    );
    const res = await sync(app, events);
    expect(res.status).toBe(200);
    expect(state.events.size).toBe(200);
  });
});

// Deterministic generator, so a failing case can be replayed.
function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('Property 12: sync is idempotent', () => {
  it('any number of sends in any interleaving gives the same stored events and snapshot as one send', async () => {
    for (let seed = 1; seed <= 25; seed++) {
      const r = rng(seed);
      const n = 3 + Math.floor(r() * 20);
      const events: unknown[] = [];
      for (let i = 1; i <= n; i++) {
        const pick = r();
        events.push(
          pick < 0.2
            ? started(i)
            : pick < 0.4
              ? completed(i)
              : pick < 0.6
                ? ev(i, 'reveal_seen', { worldId: 'w' })
                : pick < 0.75
                  ? ev(i, 'break_ended', {})
                  : pick < 0.9
                    ? ev(i, 'session_started', {})
                    : { ...ev(i, 'break_ended', {}), junk: 1 }, // invalid: always rejected
        );
      }

      const once = setup();
      const base = await sync(once.app, events);

      const many = setup();
      let last = base;
      const sends = 2 + Math.floor(r() * 5);
      for (let k = 0; k < sends; k++) {
        // Random subset in random order, then the full batch at the end.
        const subset = events.filter(() => r() < 0.6).sort(() => r() - 0.5);
        await sync(many.app, subset);
        last = await sync(many.app, [...events].sort(() => r() - 0.5));
      }

      expect([...many.state.events.keys()].sort(), `seed ${seed}`).toEqual([...once.state.events.keys()].sort());
      expect(last.json.progress, `seed ${seed}`).toEqual(base.json.progress);
      expect([...last.json.acknowledged].sort(), `seed ${seed}`).toEqual([...base.json.acknowledged].sort());
      expect([...new Set(many.applied)], `seed ${seed}`).toEqual([...new Set(once.applied)]);
    }
  });
});

describe('POST /api/v1/imports/legacy', () => {
  const payload: LegacyPayload = { xp: 60, stars: { 'faith-village-1': 2 }, completed: ['faith-village-1'], revealed: [] };

  async function importLegacy(app: ReturnType<typeof buildServer>, body: unknown) {
    const res = await app.inject({ method: 'POST', url: '/api/v1/imports/legacy', payload: body as object });
    return { status: res.statusCode, json: res.json() };
  }

  it('applies once per payload hash and reports the second call as already applied', async () => {
    const { app, state } = setup();
    const payloadHash = await legacyPayloadHash(payload);
    const first = await importLegacy(app, { playerId: PID, payload, payloadHash });
    expect(first.status).toBe(200);
    expect(first.json).toMatchObject({ status: 'applied', applied: { levels: 1, xp: 60, worlds: 0 } });
    const second = await importLegacy(app, { playerId: PID, payload, payloadHash });
    expect(second.json.status).toBe('already_applied');
    expect(state.xpLegacy).toBe(60);
  });

  it('never grants XP twice across different payloads', async () => {
    const { app, state } = setup();
    for (const xp of [40, 90, 60]) {
      const p = { ...payload, xp };
      await importLegacy(app, { playerId: PID, payload: p, payloadHash: await legacyPayloadHash(p) });
    }
    expect(state.xpLegacy).toBe(90);
  });

  it('drops unknown ids and rejects a wrong hash', async () => {
    const { app } = setup();
    const p: LegacyPayload = { ...payload, completed: ['faith-village-1', 'nope'] };
    const ok = await importLegacy(app, { playerId: PID, payload: p, payloadHash: await legacyPayloadHash(p) });
    expect(ok.json.skipped).toEqual(['nope']);
    const bad = await importLegacy(app, { playerId: PID, payload, payloadHash: 'a'.repeat(64) });
    expect(bad.status).toBe(400);
    const stars = await importLegacy(app, { playerId: PID, payload: { ...payload, stars: { x: 9 } }, payloadHash: 'a'.repeat(64) });
    expect(stars.status).toBe(400);
  });

  it('canonical JSON ignores key order', () => {
    expect(canonicalJson({ b: 1, a: [2, { d: 1, c: 2 }] })).toBe(canonicalJson({ a: [2, { c: 2, d: 1 }], b: 1 }));
  });
});

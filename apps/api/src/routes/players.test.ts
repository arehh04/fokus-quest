import { afterEach, describe, expect, it } from 'vitest';
import type { Db } from '../db';
import { loadEnv } from '../env';
import { buildServer } from '../server';

const PID = '11111111-1111-4111-8111-111111111111';
const MISSING = '22222222-2222-4222-8222-222222222222';

/** In-memory stub: answers by matching the SQL text, returning canned rows. */
function fakeDb(version: number | null = 3): Db {
  const db: Db = {
    // No real transaction: run the function against the fake itself.
    transaction: (fn) => fn(db),
    configured: true,
    ping: async () => true,
    close: async () => {},
    async query<R extends object = Record<string, unknown>>(text: string, params: unknown[] = []) {
      const t = text.replace(/\s+/g, ' ');
      // Canned rows are cast to the caller's row type; the routes under test read only the fields set here.
      const rows = (r: object[], rowCount = r.length) => ({ rows: r as R[], rowCount });
      if (t.startsWith('INSERT INTO players')) return rows([{ id: PID }]);
      if (t.startsWith('DELETE FROM players')) return rows([], params[0] === PID ? 1 : 0);
      if (t.startsWith('SELECT 1 FROM players')) return rows(params[0] === PID ? [{ '?column?': 1 }] : []);
      if (t.includes('max(version)')) return rows([{ version }]);
      if (t.includes('max(seq)')) return rows([{ seq: '7' }]);
      if (t.includes('sum(amount)')) return rows([{ total: '40' }]);
      if (t.includes('FROM levels l')) {
        return rows([
          { id: 'l1', world_id: 'w1', best_stars: 2, completions: 1, has_progress: true },
          { id: 'l2', world_id: 'w1', best_stars: null, completions: null, has_progress: false },
          { id: 'l3', world_id: 'w1', best_stars: null, completions: null, has_progress: false },
          { id: 'm1', world_id: 'w2', best_stars: null, completions: null, has_progress: false },
        ]);
      }
      if (t.includes('FROM worlds w')) {
        return rows([
          { id: 'w1', availability: 'playable', revealed: false, seen_at: null },
          { id: 'w2', availability: 'hidden', revealed: true, seen_at: null },
        ]);
      }
      if (t.includes('FROM journeys')) return rows([{ id: 'A', name: 'J', subtitle: 's', sort_order: 1 }]);
      if (t.includes('FROM worlds ORDER')) {
        return rows([
          {
            id: 'w1',
            journey_id: 'A',
            name: 'W',
            topics: 't',
            availability: 'playable',
            revealed_by_level_id: null,
            icon: 'village',
            palette: {},
            map_x: '10.5',
            map_y: null,
          },
        ]);
      }
      if (t.includes('FROM levels ORDER')) {
        return rows([
          {
            id: 'l1',
            world_id: 'w1',
            sort_order: 1,
            title: 'L',
            objective_text: '',
            activity_type: 'quick_tap',
            min_items: 3,
            max_items: 5,
            no_review_star: false,
            objective_rule: {},
          },
        ]);
      }
      if (t.includes('FROM content_items')) {
        return rows([
          {
            id: 'i1',
            title: 'T',
            prompt: 'P',
            meaning: 'M',
            hint: null,
            group_key: null,
            source_id: 's1',
            review_status: 'pending_review',
          },
        ]);
      }
      if (t.includes('FROM content_sources')) {
        return rows([{ id: 's1', label: 'S', citation: null, verification: 'unverified' }]);
      }
      if (t.includes('FROM level_items')) {
        return rows([
          { level_id: 'l1', item_id: 'i1', role: 'discover' },
          { level_id: 'l1', item_id: 'i1', role: 'play' },
        ]);
      }
      throw new Error(`unexpected SQL: ${t}`);
    },
  };
  return db;
}

const apps: ReturnType<typeof buildServer>[] = [];
function make(db?: Db) {
  const app = buildServer({ env: loadEnv({}), logger: false, ...(db ? { db } : {}) });
  apps.push(app);
  return app;
}
afterEach(async () => {
  await Promise.all(apps.splice(0).map((a) => a.close()));
});

describe('POST /api/v1/players', () => {
  it('creates a player with 201 and only a playerId', async () => {
    const res = await make(fakeDb()).inject({ method: 'POST', url: '/api/v1/players', payload: '{}' });
    expect(res.statusCode).toBe(201);
    expect(res.json()).toEqual({ playerId: PID });
  });

  it('rejects extra body fields', async () => {
    const res = await make(fakeDb()).inject({ method: 'POST', url: '/api/v1/players', payload: '{"name":"x"}' });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 503 DB_UNAVAILABLE without a database', async () => {
    const res = await make().inject({ method: 'POST', url: '/api/v1/players', payload: '{}' });
    expect(res.statusCode).toBe(503);
    expect(res.json().error.code).toBe('DB_UNAVAILABLE');
  });
});

describe('DELETE /api/v1/players/:id', () => {
  it('204 on success, 404 when missing, 400 on bad uuid', async () => {
    const app = make(fakeDb());
    expect((await app.inject({ method: 'DELETE', url: `/api/v1/players/${PID}` })).statusCode).toBe(204);
    const missing = await app.inject({ method: 'DELETE', url: `/api/v1/players/${MISSING}` });
    expect(missing.statusCode).toBe(404);
    expect(missing.json().error.code).toBe('NOT_FOUND');
    expect((await app.inject({ method: 'DELETE', url: '/api/v1/players/nope' })).statusCode).toBe(400);
  });
});

describe('GET /api/v1/players/:id/progress', () => {
  it('returns the snapshot with unlock and world state rules applied', async () => {
    const res = await make(fakeDb()).inject({ method: 'GET', url: `/api/v1/players/${PID}/progress` });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      playerId: PID,
      asOfSeq: 7,
      xpTotal: 40,
      levels: [
        { levelId: 'l1', unlocked: true, bestStars: 2, completions: 1 },
        { levelId: 'l2', unlocked: true, bestStars: 0, completions: 0 },
        { levelId: 'l3', unlocked: false, bestStars: 0, completions: 0 },
        { levelId: 'm1', unlocked: true, bestStars: 0, completions: 0 },
      ],
      worlds: [
        { worldId: 'w1', state: 'playable', pendingReveal: false },
        { worldId: 'w2', state: 'preview', pendingReveal: true },
      ],
    });
  });

  it('404 for an unknown player, 400 for a bad uuid, 503 without db', async () => {
    const app = make(fakeDb());
    expect((await app.inject({ method: 'GET', url: `/api/v1/players/${MISSING}/progress` })).statusCode).toBe(404);
    expect((await app.inject({ method: 'GET', url: '/api/v1/players/x/progress' })).statusCode).toBe(400);
    expect((await make().inject({ method: 'GET', url: `/api/v1/players/${PID}/progress` })).statusCode).toBe(503);
  });
});

describe('GET /api/v1/catalog', () => {
  it('returns the catalog with item ids per role', async () => {
    const res = await make(fakeDb()).inject({ method: 'GET', url: '/api/v1/catalog' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.version).toBe(3);
    expect(body.levels[0]).toMatchObject({ discoverItemIds: ['i1'], playItemIds: ['i1'], activityType: 'quick_tap' });
    expect(body.worlds[0]).toMatchObject({ mapX: 10.5, mapY: null });
    expect(body.items[0]).toMatchObject({ groupKey: null, reviewStatus: 'pending_review', sourceId: 's1' });
  });

  it('returns 304 with no body when since equals the current version', async () => {
    const res = await make(fakeDb()).inject({ method: 'GET', url: '/api/v1/catalog?since=3' });
    expect(res.statusCode).toBe(304);
    expect(res.body).toBe('');
  });

  it('returns the full catalog for an older since, 400 for a bad since, 503 without db', async () => {
    const app = make(fakeDb());
    expect((await app.inject({ method: 'GET', url: '/api/v1/catalog?since=2' })).statusCode).toBe(200);
    expect((await app.inject({ method: 'GET', url: '/api/v1/catalog?since=abc' })).statusCode).toBe(400);
    expect((await make().inject({ method: 'GET', url: '/api/v1/catalog' })).statusCode).toBe(503);
  });
});

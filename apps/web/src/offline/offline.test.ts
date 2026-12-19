import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  backoffDelayMs,
  LEGACY_BACKUP_KEY,
  LEGACY_STORAGE_KEY,
  LEVELS,
  MAX_BATCH,
  type GameEvent,
  type ServerSnapshot,
  type SyncResponse,
} from '@fokus-quest/shared';
import { runLegacyImport } from './legacyImport';
import { createSyncEngine, HttpError, type SyncTransport } from './syncEngine';
import { openOfflineStore, type EventDraft, type OfflineStore } from './store';

const PID = '11111111-1111-4111-8111-111111111111';
const SID = '33333333-3333-4333-8333-333333333333';
const snapshot = (over: Partial<ServerSnapshot> = {}): ServerSnapshot => ({
  playerId: PID,
  asOfSeq: 0,
  xpTotal: 0,
  levels: [],
  worlds: [],
  ...over,
});
const draft: EventDraft = { sessionId: SID, type: 'session_started', payload: {} };

let n = 0;
let store: OfflineStore;
beforeEach(async () => {
  n = 0;
  store = await openOfflineStore(new IDBFactory(), 'test', () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`);
});

async function enqueue(count: number): Promise<GameEvent[]> {
  const out: GameEvent[] = [];
  for (let i = 0; i < count; i++) out.push(await store.append(PID, draft));
  return out;
}

/** A transport scripted per call. Records every batch it receives. */
function transport(handler: (events: GameEvent[], call: number) => SyncResponse | Error) {
  const calls: GameEvent[][] = [];
  let created = 0;
  const t: SyncTransport = {
    async createPlayer() {
      created++;
      return PID;
    },
    async sync(_pid, events) {
      calls.push(events);
      const r = handler(events, calls.length);
      if (r instanceof Error) throw r;
      return r;
    },
  };
  return { t, calls, created: () => created };
}

const ackAll = (events: GameEvent[]): SyncResponse => ({ acknowledged: events.map((e) => e.eventId), rejected: [], progress: snapshot() });

/** Timers that only run when the test says so. */
function manualTimers() {
  const pending = new Map<number, { fn: () => void; ms: number }>();
  let id = 0;
  return {
    setTimer: (fn: () => void, ms: number) => {
      pending.set(++id, { fn, ms });
      return id;
    },
    clearTimer: (h: unknown) => void pending.delete(h as number),
    pending,
    fire() {
      const [[k, v]] = [...pending];
      pending.delete(k!);
      v!.fn();
    },
  };
}

describe('store (Req 12.1, 12.2)', () => {
  it('gives every event a unique id and a per-player increasing sequence number', async () => {
    const events = await enqueue(5);
    expect(events.map((e) => e.seq)).toEqual([1, 2, 3, 4, 5]);
    expect(new Set(events.map((e) => e.eventId)).size).toBe(5);
    const other = await store.append('99999999-9999-4999-8999-999999999999', draft);
    expect(other.seq).toBe(1);
    expect((await store.append(PID, draft)).seq).toBe(6);
  });

  it('persists across reopen, returns oldest first and keeps sequence after acknowledgement', async () => {
    const factory = new IDBFactory();
    const a = await openOfflineStore(factory, 'persist');
    await a.append(PID, draft);
    await a.append(PID, draft);
    a.close();
    const b = await openOfflineStore(factory, 'persist');
    const queued = await b.peek(10);
    expect(queued.map((e) => e.seq)).toEqual([1, 2]);
    await b.ack(queued.map((e) => e.eventId));
    expect((await b.append(PID, draft)).seq).toBe(3);
  });

  it('moves rejected events out of the queue and keeps their code', async () => {
    const [a, b] = await enqueue(2);
    await store.reject([{ eventId: a!.eventId, code: 'VALIDATION_ERROR' }]);
    expect(await store.counts()).toEqual({ queued: 1, rejected: 1 });
    expect((await store.rejected())[0]).toMatchObject({ code: 'VALIDATION_ERROR', event: { eventId: a!.eventId } });
    expect((await store.peek(10)).map((e) => e.eventId)).toEqual([b!.eventId]);
  });

  it('clear erases queue, rejected, meta and snapshot', async () => {
    await enqueue(2);
    await store.setMeta('playerId', PID);
    await store.saveSnapshot(snapshot());
    await store.clear();
    expect(await store.counts()).toEqual({ queued: 0, rejected: 0 });
    expect(await store.getMeta('playerId')).toBeUndefined();
    expect(await store.getSnapshot()).toBeUndefined();
  });
});

describe('sync engine', () => {
  it('sends batches of at most 200 and empties the queue only through acknowledgements (Req 12.4, 12.5)', async () => {
    await enqueue(450);
    const { t, calls } = transport((e) => ackAll(e));
    const engine = createSyncEngine({ store, transport: t });
    await engine.syncNow();
    expect(calls.map((c) => c.length)).toEqual([200, 200, 50]);
    expect(calls.every((c) => c.length <= MAX_BATCH)).toBe(true);
    expect(await store.counts()).toEqual({ queued: 0, rejected: 0 });
    expect(engine.state()).toMatchObject({ status: 'saved_server', lastSyncOk: true, failures: 0 });
  });

  it('keeps events that the server did not acknowledge (Property 12, client half)', async () => {
    const events = await enqueue(4);
    // The server only confirms the first two. The rest stay queued, and the attempt fails rather than looping.
    const { t } = transport((e, call) => ({
      acknowledged: call === 1 ? e.slice(0, 2).map((x) => x.eventId) : [],
      rejected: [],
      progress: snapshot(),
    }));
    const timers = manualTimers();
    const engine = createSyncEngine({ store, transport: t, ...timers });
    await engine.syncNow();
    const left = await store.peek(10);
    expect(left.map((e) => e.eventId)).toEqual(events.slice(2).map((e) => e.eventId));
    expect(engine.state().lastSyncOk).toBe(false);
  });

  it('retries with exponential backoff from 2 s to 5 min and resets after success (Req 12.6)', async () => {
    await enqueue(1);
    let fail = true;
    const { t } = transport((e) => (fail ? new TypeError('offline') : ackAll(e)));
    const timers = manualTimers();
    const engine = createSyncEngine({ store, transport: t, ...timers });

    const delays: number[] = [];
    for (let i = 0; i < 12; i++) {
      await engine.syncNow();
      expect(engine.state().status).toBe('saved_local');
      const [[, next]] = [...timers.pending];
      delays.push(next!.ms);
      timers.pending.clear();
    }
    expect(delays).toEqual(Array.from({ length: 12 }, (_, i) => backoffDelayMs(i + 1)));
    expect(delays[0]).toBe(2000);
    expect(delays.at(-1)).toBe(300_000);

    fail = false;
    await engine.syncNow();
    expect(engine.state()).toMatchObject({ failures: 0, status: 'saved_server' });
    expect(timers.pending.size).toBe(0);
  });

  it('moves server-rejected events to the rejected store and never resends them (Req 12.8)', async () => {
    const events = await enqueue(3);
    const badId = events[1]!.eventId;
    const { t, calls } = transport((e) => ({
      acknowledged: e.filter((x) => x.eventId !== badId).map((x) => x.eventId),
      rejected: [{ eventId: badId, code: 'VALIDATION_ERROR' }],
      progress: snapshot(),
    }));
    const engine = createSyncEngine({ store, transport: t });
    await engine.syncNow();
    expect(await store.counts()).toEqual({ queued: 0, rejected: 1 });
    expect(engine.state().status).toBe('rejected');
    await engine.syncNow();
    expect(calls).toHaveLength(1);
  });

  it('rejects a whole batch the server calls invalid, but retries on 503, 404 and 429', async () => {
    await enqueue(2);
    const { t, calls } = transport((_e, call) => new HttpError(call === 1 ? 400 : 503, call === 1 ? 'VALIDATION_ERROR' : 'DB_UNAVAILABLE'));
    const engine = createSyncEngine({ store, transport: t, ...manualTimers() });
    await engine.syncNow();
    expect(await store.counts()).toEqual({ queued: 0, rejected: 2 });
    expect(calls).toHaveLength(1);

    await enqueue(1);
    for (const status of [503, 404, 429]) {
      const r = transport(() => new HttpError(status, 'X'));
      const e2 = createSyncEngine({ store, transport: r.t, ...manualTimers() });
      await e2.syncNow();
      expect((await store.counts()).queued).toBe(1);
      expect(e2.state().lastSyncOk).toBe(false);
    }
  });

  it('runs one attempt at a time (single flight)', async () => {
    await enqueue(3);
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    let inFlight = 0;
    let maxInFlight = 0;
    const calls: number[] = [];
    const t: SyncTransport = {
      createPlayer: async () => PID,
      async sync(_p, events) {
        inFlight++;
        maxInFlight = Math.max(maxInFlight, inFlight);
        calls.push(events.length);
        await gate;
        inFlight--;
        return ackAll(events);
      },
    };
    const engine = createSyncEngine({ store, transport: t });
    const a = engine.syncNow();
    const b = engine.syncNow();
    await new Promise((r) => setTimeout(r, 10));
    expect(engine.state().status).toBe('pending');
    release();
    await Promise.all([a, b]);
    expect(maxInFlight).toBe(1);
    expect(calls).toEqual([3]);
  });

  it('starts a sync when the browser reconnects (Req 12.7) and stops listening after stop()', async () => {
    await enqueue(1);
    const target = new EventTarget();
    const { t, calls } = transport((e) => ackAll(e));
    const engine = createSyncEngine({ store, transport: t, target });
    // Not started yet: the event is ignored.
    target.dispatchEvent(new Event('online'));
    await new Promise((r) => setTimeout(r, 10));
    expect(calls).toHaveLength(0);

    engine.start();
    await engine.syncNow();
    await enqueue(1);
    target.dispatchEvent(new Event('online'));
    await new Promise((r) => setTimeout(r, 20));
    expect(calls).toHaveLength(2);

    engine.stop();
    await enqueue(1);
    target.dispatchEvent(new Event('online'));
    await new Promise((r) => setTimeout(r, 20));
    expect(calls).toHaveLength(2);
  });

  it('debounces notify() into one batch and reports "Saved on this device" while waiting', async () => {
    const timers = manualTimers();
    const { t, calls } = transport((e) => ackAll(e));
    const engine = createSyncEngine({ store, transport: t, ...timers });
    for (let i = 0; i < 3; i++) {
      await store.append(PID, draft);
      engine.notify();
    }
    await new Promise((r) => setTimeout(r, 10));
    expect(engine.state().status).toBe('saved_local');
    expect(timers.pending.size).toBe(1);
    timers.fire();
    await new Promise((r) => setTimeout(r, 20));
    expect(calls.map((c) => c.length)).toEqual([3]);
  });

  it('creates the player once and keeps the id', async () => {
    await enqueue(1);
    const { t, created } = transport((e) => ackAll(e));
    const engine = createSyncEngine({ store, transport: t });
    await engine.syncNow();
    await enqueue(1);
    await engine.syncNow();
    expect(created()).toBe(1);
    expect(await store.getMeta('playerId')).toBe(PID);
  });

  it('never reports "saved to server" while anything is queued or rejected (Property 14, engine half)', async () => {
    const seen: string[] = [];
    const { t } = transport((e, call) => (call === 1 ? new TypeError('offline') : ackAll(e)));
    const engine = createSyncEngine({ store, transport: t, ...manualTimers() });
    engine.subscribe((s) => {
      if (s.status === 'saved_server') expect(s.queued + s.rejected).toBe(0);
      seen.push(s.status);
    });
    await enqueue(2);
    await engine.syncNow();
    await engine.syncNow();
    expect(seen).toContain('saved_local');
    expect(seen.at(-1)).toBe('saved_server');
  });
});

describe('legacy import (Req 14)', () => {
  const lv = LEVELS[0]!.id;
  const raw = JSON.stringify({ version: 1, xp: 45, stars: { [lv]: 2, ghost: 3 }, completed: [lv], revealed: [], pendingReveal: null, settings: { sound: true } });

  function memoryStorage(initial: Record<string, string> = {}) {
    const data = new Map(Object.entries(initial));
    return {
      data,
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
    };
  }
  const matching = snapshot({ xpTotal: 45, levels: [{ levelId: lv, unlocked: true, bestStars: 2, completions: 1 }] });

  it('backs up the raw value first, sends only valid fields, then removes the backup', async () => {
    const storage = memoryStorage({ [LEGACY_STORAGE_KEY]: raw });
    const order: string[] = [];
    const result = await runLegacyImport({
      storage,
      playerId: async () => {
        order.push(`backup:${storage.data.get(LEGACY_BACKUP_KEY) === raw}`);
        return PID;
      },
      send: async (_p, payload, hash) => {
        order.push('send');
        expect(payload).toEqual({ xp: 45, stars: { [lv]: 2 }, completed: [lv], revealed: [] });
        expect(hash).toMatch(/^[0-9a-f]{64}$/);
        return { status: 'applied', applied: { levels: 1, xp: 45, worlds: 0 }, skipped: [], progress: matching };
      },
    });
    expect(order).toEqual(['backup:true', 'send']);
    expect(result.status).toBe('imported');
    expect(storage.data.has(LEGACY_BACKUP_KEY)).toBe(false);
    expect(storage.data.get(LEGACY_STORAGE_KEY)).toBe(raw); // original untouched
  });

  it('keeps original and backup when the request fails (Req 14.5)', async () => {
    const storage = memoryStorage({ [LEGACY_STORAGE_KEY]: raw });
    const result = await runLegacyImport({
      storage,
      playerId: async () => PID,
      send: async () => {
        throw new Error('network');
      },
    });
    expect(result.status).toBe('failed');
    expect(storage.data.get(LEGACY_BACKUP_KEY)).toBe(raw);
    expect(storage.data.get(LEGACY_STORAGE_KEY)).toBe(raw);
  });

  it('keeps the backup when the server snapshot lacks imported fields (Req 14.4)', async () => {
    const storage = memoryStorage({ [LEGACY_STORAGE_KEY]: raw });
    const result = await runLegacyImport({
      storage,
      playerId: async () => PID,
      send: async () => ({ status: 'applied', applied: { levels: 0, xp: 0, worlds: 0 }, skipped: [], progress: snapshot() }),
    });
    expect(result.status).toBe('mismatch');
    expect(storage.data.has(LEGACY_BACKUP_KEY)).toBe(true);
  });

  it('does nothing without stored progress, with corrupt JSON, or with nothing valid', async () => {
    const send = async () => {
      throw new Error('must not be called');
    };
    for (const value of [undefined, '{oops', JSON.stringify({ version: 1, xp: 0, stars: {}, completed: ['ghost'], revealed: [] })]) {
      const storage = memoryStorage(value === undefined ? {} : { [LEGACY_STORAGE_KEY]: value });
      const result = await runLegacyImport({ storage, playerId: async () => PID, send });
      expect(result.status).toBe('nothing_to_import');
      expect(storage.data.get(LEGACY_STORAGE_KEY)).toBe(value);
    }
  });

  it('does not overwrite an older backup', async () => {
    const storage = memoryStorage({ [LEGACY_STORAGE_KEY]: raw, [LEGACY_BACKUP_KEY]: 'older' });
    await runLegacyImport({ storage, playerId: async () => PID, send: async () => { throw new Error('x'); } });
    expect(storage.data.get(LEGACY_BACKUP_KEY)).toBe('older');
  });
});

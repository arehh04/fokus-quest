import type { GameEvent, ServerSnapshot } from '@fokus-quest/shared';

/** The event queue and its companions, persisted in IndexedDB (Req 12.1, 12.2). */

type Distribute<T> = T extends unknown ? Omit<T, 'eventId' | 'seq' | 'clientAt'> : never;
/** An event before the store gives it an id, a sequence number and a timestamp. */
export type EventDraft = Distribute<GameEvent>;

export interface RejectedEvent {
  event: GameEvent;
  code: string;
  at: string;
}

export interface OfflineStore {
  /** Assigns the id and the next per-player sequence number, then queues the event. One transaction. */
  append(playerId: string, draft: EventDraft): Promise<GameEvent>;
  /** Oldest events first, at most `limit`. */
  peek(limit: number): Promise<GameEvent[]>;
  /** Removes events the server has acknowledged. */
  ack(eventIds: string[]): Promise<void>;
  /** Moves events to the rejected store with their error code. They are never resent unchanged. */
  reject(items: { eventId: string; code: string }[]): Promise<void>;
  counts(): Promise<{ queued: number; rejected: number }>;
  rejected(): Promise<RejectedEvent[]>;
  getMeta<T = unknown>(key: string): Promise<T | undefined>;
  setMeta(key: string, value: unknown): Promise<void>;
  saveSnapshot(snapshot: ServerSnapshot): Promise<void>;
  getSnapshot(): Promise<ServerSnapshot | undefined>;
  /** Erases everything (player reset). */
  clear(): Promise<void>;
  close(): void;
}

const QUEUE = 'queue';
const REJECTED = 'rejected';
const META = 'meta';
const SNAPSHOT = 'snapshot';
const DB_VERSION = 1;

function wrap<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

export async function openOfflineStore(
  factory: IDBFactory = indexedDB,
  name = 'fokusquest-offline',
  makeId: () => string = () => crypto.randomUUID(),
  now: () => Date = () => new Date(),
): Promise<OfflineStore> {
  const open = factory.open(name, DB_VERSION);
  open.onupgradeneeded = () => {
    const db = open.result;
    const queue = db.createObjectStore(QUEUE, { keyPath: 'eventId' });
    queue.createIndex('seq', 'seq', { unique: false });
    db.createObjectStore(REJECTED, { keyPath: 'event.eventId' });
    db.createObjectStore(META);
    db.createObjectStore(SNAPSHOT);
  };
  const db = await wrap(open);

  return {
    async append(playerId, draft) {
      const tx = db.transaction([QUEUE, META], 'readwrite');
      const meta = tx.objectStore(META);
      const key = `seq:${playerId}`;
      const last = ((await wrap(meta.get(key))) as number | undefined) ?? 0;
      const event = { ...draft, eventId: makeId(), seq: last + 1, clientAt: now().toISOString() } as GameEvent;
      meta.put(last + 1, key);
      tx.objectStore(QUEUE).put(event);
      await done(tx);
      return event;
    },

    async peek(limit) {
      const tx = db.transaction(QUEUE, 'readonly');
      const out: GameEvent[] = [];
      await new Promise<void>((resolve, reject) => {
        const cursor = tx.objectStore(QUEUE).index('seq').openCursor();
        cursor.onsuccess = () => {
          const c = cursor.result;
          if (!c || out.length >= limit) return resolve();
          out.push(c.value as GameEvent);
          c.continue();
        };
        cursor.onerror = () => reject(cursor.error);
      });
      return out;
    },

    async ack(eventIds) {
      const tx = db.transaction(QUEUE, 'readwrite');
      for (const id of eventIds) tx.objectStore(QUEUE).delete(id);
      await done(tx);
    },

    async reject(items) {
      const tx = db.transaction([QUEUE, REJECTED], 'readwrite');
      const queue = tx.objectStore(QUEUE);
      const rejected = tx.objectStore(REJECTED);
      for (const { eventId, code } of items) {
        const event = (await wrap(queue.get(eventId))) as GameEvent | undefined;
        if (!event) continue;
        rejected.put({ event, code, at: now().toISOString() } satisfies RejectedEvent);
        queue.delete(eventId);
      }
      await done(tx);
    },

    async counts() {
      const tx = db.transaction([QUEUE, REJECTED], 'readonly');
      const [queued, rejected] = await Promise.all([wrap(tx.objectStore(QUEUE).count()), wrap(tx.objectStore(REJECTED).count())]);
      return { queued, rejected };
    },

    async rejected() {
      const tx = db.transaction(REJECTED, 'readonly');
      return (await wrap(tx.objectStore(REJECTED).getAll())) as RejectedEvent[];
    },

    async getMeta<T>(key: string) {
      const tx = db.transaction(META, 'readonly');
      return (await wrap(tx.objectStore(META).get(key))) as T | undefined;
    },

    async setMeta(key, value) {
      const tx = db.transaction(META, 'readwrite');
      tx.objectStore(META).put(value, key);
      await done(tx);
    },

    async saveSnapshot(snapshot) {
      const tx = db.transaction(SNAPSHOT, 'readwrite');
      tx.objectStore(SNAPSHOT).put(snapshot, 'progress');
      await done(tx);
    },

    async getSnapshot() {
      const tx = db.transaction(SNAPSHOT, 'readonly');
      return (await wrap(tx.objectStore(SNAPSHOT).get('progress'))) as ServerSnapshot | undefined;
    },

    async clear() {
      const tx = db.transaction([QUEUE, REJECTED, META, SNAPSHOT], 'readwrite');
      for (const s of [QUEUE, REJECTED, META, SNAPSHOT]) tx.objectStore(s).clear();
      await done(tx);
    },

    close() {
      db.close();
    },
  };
}

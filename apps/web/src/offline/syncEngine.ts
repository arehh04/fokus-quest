import {
  backoffDelayMs,
  MAX_BATCH,
  syncStatus,
  type ServerSnapshot,
  type SyncResponse,
  type SyncSnapshot,
  type SyncStatusKey,
} from '@fokus-quest/shared';
import type { GameEvent } from '@fokus-quest/shared';
import type { OfflineStore } from './store';

/** Thrown by the transport for an HTTP error answer. Network failures throw anything else. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(`HTTP ${status} ${code}`);
    this.name = 'HttpError';
  }
}

export interface SyncTransport {
  createPlayer(): Promise<string>;
  sync(playerId: string, events: GameEvent[]): Promise<SyncResponse>;
}

export interface SyncEngineDeps {
  store: OfflineStore;
  transport: SyncTransport;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
  /** Wait after an enqueue before sending, so rapid events travel in one batch. */
  debounceMs?: number;
  /** Where to listen for reconnects. Defaults to `window` when present. */
  target?: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;
}

export interface SyncEngineState extends SyncSnapshot {
  status: SyncStatusKey;
  /** Consecutive failed attempts. */
  failures: number;
}

export interface SyncEngine {
  start(): void;
  stop(): void;
  /** Call after queueing events. Sends after a short delay. */
  notify(): void;
  /** Runs now. Concurrent calls share one attempt. Resolves when the queue is empty or an attempt failed. */
  syncNow(): Promise<void>;
  state(): SyncEngineState;
  subscribe(listener: (s: SyncEngineState) => void): () => void;
  /** Refreshes the queued and rejected counts from the store. */
  refresh(): Promise<void>;
}

/** A 4xx answer for the whole request means the batch itself is wrong. Resending it cannot help. */
function isPermanent(err: unknown): err is HttpError {
  return err instanceof HttpError && err.status >= 400 && err.status < 500 && ![404, 408, 429].includes(err.status);
}

export function createSyncEngine(deps: SyncEngineDeps): SyncEngine {
  const { store, transport } = deps;
  const setTimer = deps.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
  const clearTimer = deps.clearTimer ?? ((h) => clearTimeout(h as ReturnType<typeof setTimeout>));
  const debounceMs = deps.debounceMs ?? 300;

  let queued = 0;
  let rejected = 0;
  let syncing = false;
  let lastSyncOk: boolean | null = null;
  let failures = 0;
  let timer: unknown;
  let running: Promise<void> | undefined;
  let started = false;
  const listeners = new Set<(s: SyncEngineState) => void>();

  const state = (): SyncEngineState => ({
    queued,
    rejected,
    syncing,
    lastSyncOk,
    failures,
    status: syncStatus({ queued, rejected, syncing, lastSyncOk }),
  });
  const emit = () => {
    const s = state();
    for (const l of listeners) l(s);
  };

  async function refresh(): Promise<void> {
    const c = await store.counts();
    queued = c.queued;
    rejected = c.rejected;
    emit();
  }

  function schedule(ms: number): void {
    if (timer !== undefined) clearTimer(timer);
    timer = setTimer(() => {
      timer = undefined;
      void syncNow();
    }, ms);
  }

  async function playerId(): Promise<string> {
    const known = await store.getMeta<string>('playerId');
    if (known) return known;
    const created = await transport.createPlayer();
    await store.setMeta('playerId', created);
    return created;
  }

  /** Sends batches until the queue is empty. Only acknowledged events leave the queue. */
  async function attempt(): Promise<void> {
    await refresh();
    if (queued === 0) return;
    syncing = true;
    lastSyncOk = null;
    emit();
    try {
      const pid = await playerId();
      for (;;) {
        const batch = await store.peek(MAX_BATCH);
        if (batch.length === 0) break;
        let res: SyncResponse;
        try {
          res = await transport.sync(pid, batch);
        } catch (err) {
          if (!isPermanent(err)) throw err;
          await store.reject(batch.map((e) => ({ eventId: e.eventId, code: err.code })));
          await refresh();
          continue;
        }
        const sent = new Set(batch.map((e) => e.eventId));
        const acked = res.acknowledged.filter((id) => sent.has(id));
        const bad = res.rejected.filter((r) => sent.has(r.eventId) && !acked.includes(r.eventId));
        // An answer that settles nothing would loop forever, so treat it as a failure.
        if (acked.length + bad.length === 0) throw new Error('server settled no events');
        await store.ack(acked);
        if (bad.length > 0) await store.reject(bad);
        await store.saveSnapshot(res.progress as ServerSnapshot);
        await refresh();
      }
      failures = 0;
      lastSyncOk = true;
    } catch {
      failures += 1;
      lastSyncOk = false;
      schedule(backoffDelayMs(failures));
    } finally {
      syncing = false;
      await refresh().catch(() => {});
    }
  }

  function syncNow(): Promise<void> {
    if (timer !== undefined) {
      clearTimer(timer);
      timer = undefined;
    }
    // Single flight: a second caller waits for the attempt already running.
    running ??= attempt().finally(() => {
      running = undefined;
    });
    return running;
  }

  const onOnline = () => {
    // A reconnect is new information, so the backoff starts over.
    failures = 0;
    void syncNow();
  };
  const target = deps.target ?? (typeof window !== 'undefined' ? window : undefined);

  return {
    start() {
      if (started) return;
      started = true;
      target?.addEventListener('online', onOnline);
      void syncNow();
    },
    stop() {
      started = false;
      target?.removeEventListener('online', onOnline);
      if (timer !== undefined) clearTimer(timer);
      timer = undefined;
    },
    notify() {
      void refresh().then(() => schedule(debounceMs));
    },
    syncNow,
    state,
    refresh,
    subscribe(listener) {
      listeners.add(listener);
      listener(state());
      return () => void listeners.delete(listener);
    },
  };
}

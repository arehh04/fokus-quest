import type { OfflineRuntime } from './runtime';
import type { EventDraft } from './store';

/** Seq numbers count per device. The server maps the device to one anonymous player. */
const NAMESPACE = 'device';

export interface Recorder {
  record(draft: EventDraft): void;
  /** Resolves when everything recorded so far is in the queue. */
  idle(): Promise<void>;
}

/**
 * Writes gameplay events to the queue in call order, then asks the engine to sync (Req 12.1).
 * It never throws and never blocks the game: when no runtime exists (tests, no IndexedDB), it does nothing.
 */
export function createRecorder(getRuntime: () => Promise<OfflineRuntime | null>): Recorder {
  let chain: Promise<void> = Promise.resolve();
  return {
    record(draft) {
      chain = chain.then(async () => {
        try {
          const rt = await getRuntime();
          if (!rt) return;
          await rt.store.append(NAMESPACE, draft);
          rt.engine.notify();
        } catch {
          // Losing one analytics-style event must never break play.
        }
      });
    },
    idle: () => chain,
  };
}

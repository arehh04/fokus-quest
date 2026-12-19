import { createHttpTransport } from './api';
import { runLegacyImport } from './legacyImport';
import { createSyncEngine, type SyncEngine } from './syncEngine';
import { openOfflineStore, type OfflineStore } from './store';

export interface OfflineRuntime {
  store: OfflineStore;
  engine: SyncEngine;
}

let runtime: Promise<OfflineRuntime | null> | undefined;

/**
 * The one store and sync engine of this page. Null where IndexedDB is missing (and in unit tests),
 * so the game keeps working with LocalStorage alone.
 */
export function getOfflineRuntime(): Promise<OfflineRuntime | null> {
  if (import.meta.env.MODE === 'test' || typeof indexedDB === 'undefined') return Promise.resolve(null);
  runtime ??= (async () => {
    try {
      const store = await openOfflineStore();
      const transport = createHttpTransport();
      const engine = createSyncEngine({ store, transport });
      const playerId = async () => {
        const known = await store.getMeta<string>('playerId');
        if (known) return known;
        const created = await transport.createPlayer();
        await store.setMeta('playerId', created);
        return created;
      };
      engine.start();
      // One attempt per device. The server ignores a repeated payload, so a crash in between is safe.
      if (!(await store.getMeta('legacyImported'))) {
        const result = await runLegacyImport({
          storage: localStorage,
          playerId,
          send: (pid, payload, hash) => transport.importLegacy(pid, payload, hash),
        });
        if (result.status === 'imported' || result.status === 'already_imported' || result.status === 'nothing_to_import') {
          await store.setMeta('legacyImported', true);
        }
      }
      return { store, engine };
    } catch {
      return null;
    }
  })();
  return runtime;
}

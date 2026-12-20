import { useEffect, useState } from 'react';
import type { SyncEngine, SyncEngineState } from '../offline/syncEngine';

/** Follows an engine. Without one (no IndexedDB, tests) nothing is shown. */
export function useSyncState(engine: SyncEngine | null): SyncEngineState | null {
  const [state, setState] = useState<SyncEngineState | null>(null);
  useEffect(() => (engine ? engine.subscribe(setState) : undefined), [engine]);
  return engine ? state : null;
}

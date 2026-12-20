import { useEffect, useState } from 'react';
import { SYNC_STATUS_TEXT } from '@fokus-quest/shared';
import { getOfflineRuntime } from '../offline/runtime';
import './shell.css';
import { useSyncState } from '../lib/useSyncState';
import type { SyncEngine, SyncEngineState } from '../offline/syncEngine';

/** Shows the four sync states with fixed wording (Req 13). */
export function SyncStatusView({ state }: { state: Pick<SyncEngineState, 'status'> }) {
  return (
    <p className="fq-sync" role="status" data-status={state.status}>
      {SYNC_STATUS_TEXT[state.status]}
    </p>
  );
}

export default function SyncStatus({ engine }: { engine?: SyncEngine | null }) {
  const [own, setOwn] = useState<SyncEngine | null>(null);
  useEffect(() => {
    if (engine !== undefined) return;
    let live = true;
    void getOfflineRuntime().then((rt) => live && setOwn(rt?.engine ?? null));
    return () => {
      live = false;
    };
  }, [engine]);
  const state = useSyncState(engine === undefined ? own : engine);
  return state ? <SyncStatusView state={state} /> : null;
}

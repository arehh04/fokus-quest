import { useEffect, type Dispatch, type SetStateAction } from 'react';
import { mergeServerSnapshot } from '@fokus-quest/shared';
import type { Progress } from '@fokus-quest/shared/types';
import { getOfflineRuntime } from './runtime';

/**
 * Folds the server snapshot into local progress: the cached one at start (works offline), and a fresh
 * one each time a sync finishes with nothing left to send. Local progress only grows (Req 11.1, 12.3).
 */
export function useServerProgress(setProgress: Dispatch<SetStateAction<Progress>>): void {
  useEffect(() => {
    let live = true;
    let unsubscribe: (() => void) | undefined;
    void getOfflineRuntime().then(async (rt) => {
      if (!rt || !live) return;
      const fold = async () => {
        const snap = await rt.store.getSnapshot();
        if (live && snap) setProgress((p) => mergeServerSnapshot(p, snap));
      };
      await fold();
      let last = '';
      unsubscribe = rt.engine.subscribe((s) => {
        if (s.status === 'saved_server' && last !== 'saved_server') void fold();
        last = s.status;
      });
    });
    return () => {
      live = false;
      unsubscribe?.();
    };
  }, [setProgress]);
}

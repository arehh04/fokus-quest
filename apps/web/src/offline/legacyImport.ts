import {
  LEGACY_BACKUP_KEY,
  LEGACY_STORAGE_KEY,
  legacyPayloadHash,
  sanitizeLegacyProgress,
  snapshotMatchesLegacy,
  type LegacyImportResponse,
  type LegacyPayload,
} from '@fokus-quest/shared';

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export type LegacyImportResult =
  | { status: 'nothing_to_import' }
  | { status: 'imported' | 'already_imported'; payload: LegacyPayload }
  /** The server answered but its snapshot lacks imported fields. The backup stays. */
  | { status: 'mismatch'; payload: LegacyPayload }
  /** The request failed. Original data and backup are unchanged. */
  | { status: 'failed' };

export interface LegacyImportDeps {
  storage: StorageLike;
  /** Returns the player id, creating the player when needed. */
  playerId(): Promise<string>;
  send(playerId: string, payload: LegacyPayload, payloadHash: string): Promise<LegacyImportResponse>;
}

/**
 * One-time move of the LocalStorage progress to the server (Req 14).
 * The raw value is copied to a backup before anything else. The backup is removed only after the
 * server snapshot holds every valid imported field. The original key is never changed.
 */
export async function runLegacyImport({ storage, playerId, send }: LegacyImportDeps): Promise<LegacyImportResult> {
  const raw = storage.getItem(LEGACY_STORAGE_KEY);
  if (raw === null) return { status: 'nothing_to_import' };

  // Keep an existing backup: it may be the only copy left after an earlier interrupted run.
  const madeBackup = storage.getItem(LEGACY_BACKUP_KEY) === null;
  if (madeBackup) storage.setItem(LEGACY_BACKUP_KEY, raw);

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { status: 'nothing_to_import' };
  }
  const payload = sanitizeLegacyProgress(parsed);
  const empty = payload.xp === 0 && payload.completed.length === 0 && Object.keys(payload.stars).length === 0 && payload.revealed.length === 0;
  if (empty) {
    if (madeBackup) storage.removeItem(LEGACY_BACKUP_KEY);
    return { status: 'nothing_to_import' };
  }

  try {
    const hash = await legacyPayloadHash(payload);
    const res = await send(await playerId(), payload, hash);
    if (!snapshotMatchesLegacy(res.progress, payload)) return { status: 'mismatch', payload };
    storage.removeItem(LEGACY_BACKUP_KEY);
    return { status: res.status === 'applied' ? 'imported' : 'already_imported', payload };
  } catch {
    return { status: 'failed' };
  }
}

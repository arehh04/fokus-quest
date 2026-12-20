import { z } from 'zod';
import { LEVELS } from './data/content';
import { WORLDS } from './data/worlds';
import type { LevelDef, Progress } from './types';

/** Pure rules shared by the sync engine, the API and their tests. */

export const MAX_BATCH = 200;
export const BACKOFF_MIN_MS = 2_000;
export const BACKOFF_MAX_MS = 5 * 60_000;

/** Delay before retry number `failures` (1 for the first failure). Doubles from 2 s and stops at 5 min. */
export function backoffDelayMs(failures: number): number {
  const n = Number.isFinite(failures) ? Math.max(1, Math.floor(failures)) : 1;
  // The exponent is capped so the shift cannot overflow for very long outages.
  return Math.min(BACKOFF_MAX_MS, BACKOFF_MIN_MS * 2 ** Math.min(n - 1, 20));
}

// ---------------------------------------------------------------------------
// Sync status (Req 13)
// ---------------------------------------------------------------------------

export type SyncStatusKey = 'saved_local' | 'pending' | 'saved_server' | 'rejected';

export const SYNC_STATUS_TEXT: Record<SyncStatusKey, string> = {
  saved_local: 'Saved on this device',
  pending: 'Sync pending',
  saved_server: 'Progress saved to server',
  rejected: 'Some progress could not be synced',
};

export interface SyncSnapshot {
  queued: number;
  rejected: number;
  /** A sync attempt is running now. */
  syncing: boolean;
  /** Outcome of the latest finished attempt. null before any attempt. */
  lastSyncOk: boolean | null;
}

/**
 * "Progress saved to server" appears only when nothing is queued, nothing is rejected, no attempt
 * is running and the last attempt succeeded (Req 13.3, 13.5).
 */
export function syncStatus(s: SyncSnapshot): SyncStatusKey {
  if (s.rejected > 0) return 'rejected';
  if (s.syncing) return 'pending';
  if (s.queued === 0 && s.lastSyncOk === true) return 'saved_server';
  return 'saved_local';
}

// ---------------------------------------------------------------------------
// Sync wire format (POST /sync)
// ---------------------------------------------------------------------------

export const syncRequestSchema = z
  .object({
    playerId: z.string().uuid(),
    // Events are validated one by one on the server so a single bad event cannot block a batch.
    events: z.array(z.unknown()).max(MAX_BATCH),
  })
  .strict();

export interface SyncRejection {
  eventId: string;
  code: string;
}

export interface SyncResponse {
  /** Event ids the server has stored. Includes events it had already stored (re-sends). */
  acknowledged: string[];
  rejected: SyncRejection[];
  progress: ServerSnapshot;
}

/** The parts of the server progress snapshot the client reads. */
export interface ServerSnapshot {
  playerId: string;
  asOfSeq: number;
  xpTotal: number;
  levels: { levelId: string; unlocked: boolean; bestStars: number; completions: number }[];
  worlds: { worldId: string; state: 'playable' | 'preview' | 'hidden'; pendingReveal: boolean }[];
}

export const syncResponseSchema = z.object({
  acknowledged: z.array(z.string()),
  rejected: z.array(z.object({ eventId: z.string(), code: z.string() })),
  progress: z.object({ playerId: z.string(), asOfSeq: z.number(), xpTotal: z.number() }).loose(),
});

// ---------------------------------------------------------------------------
// Legacy import (Req 14)
// ---------------------------------------------------------------------------

export const LEGACY_STORAGE_KEY = 'fokusquest.progress.v1';
export const LEGACY_BACKUP_KEY = 'fokusquest.progress.v1.backup';

export const legacyPayloadSchema = z
  .object({
    xp: z.number().int().nonnegative().max(1_000_000),
    stars: z.record(z.string().max(64), z.number().int().min(0).max(3)),
    completed: z.array(z.string().max(64)).max(200),
    revealed: z.array(z.string().max(64)).max(200),
  })
  .strict();

export type LegacyPayload = z.infer<typeof legacyPayloadSchema>;

export const legacyImportRequestSchema = z
  .object({
    playerId: z.string().uuid(),
    payload: legacyPayloadSchema,
    payloadHash: z.string().regex(/^[0-9a-f]{64}$/),
  })
  .strict();

export interface LegacyImportResponse {
  status: 'applied' | 'already_applied';
  applied: { levels: number; xp: number; worlds: number };
  /** Level and world ids the server did not recognise and dropped. */
  skipped: string[];
  progress: ServerSnapshot;
}

/** Keeps only what the game can use: known levels and worlds, stars 0 to 3, XP of at least 0. */
export function sanitizeLegacyProgress(raw: unknown): LegacyPayload {
  const levelIds = new Set(LEVELS.map((l) => l.id));
  const worldIds = new Set(WORLDS.map((w) => w.id));
  const out: LegacyPayload = { xp: 0, stars: {}, completed: [], revealed: [] };
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Record<string, unknown>;
  if (r.version !== 1) return out;

  if (typeof r.xp === 'number' && Number.isInteger(r.xp) && r.xp >= 0 && r.xp <= 1_000_000) out.xp = r.xp;
  if (r.stars && typeof r.stars === 'object' && !Array.isArray(r.stars)) {
    for (const [id, v] of Object.entries(r.stars)) {
      if (levelIds.has(id) && typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 3) out.stars[id] = v;
    }
  }
  const ids = (v: unknown, known: Set<string>) =>
    Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && known.has(x)))].sort() : [];
  out.completed = ids(r.completed, levelIds);
  out.revealed = ids(r.revealed, worldIds);
  return out;
}

/** JSON with sorted object keys, so the same data always gives the same text and hash. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function legacyPayloadHash(payload: LegacyPayload): Promise<string> {
  return sha256Hex(canonicalJson(payload));
}

/** True when the server snapshot already holds every valid field of the imported payload (Req 14.4). */
export function snapshotMatchesLegacy(snapshot: ServerSnapshot, payload: LegacyPayload): boolean {
  if (snapshot.xpTotal < payload.xp) return false;
  const byLevel = new Map(snapshot.levels.map((l) => [l.levelId, l]));
  const done = new Set([...payload.completed, ...Object.keys(payload.stars)]);
  for (const id of done) {
    const l = byLevel.get(id);
    if (!l || l.completions < 1 || l.bestStars < (payload.stars[id] ?? 0)) return false;
  }
  const worlds = new Map(snapshot.worlds.map((w) => [w.worldId, w]));
  for (const id of payload.revealed) {
    const w = worlds.get(id);
    if (!w || w.state === 'hidden') return false;
  }
  return true;
}

// ---------------------------------------------------------------------------
// Server snapshot into local progress (Req 11.1, 12.3)
// ---------------------------------------------------------------------------

/**
 * Folds the confirmed server snapshot into the local progress. It only ever adds: XP and stars take
 * the larger value, completed and revealed levels and worlds are unioned. A stale or partial snapshot
 * therefore cannot take anything away, and the game stays playable from local data when offline.
 * Returns the same object when nothing changes.
 */
export function mergeServerSnapshot(local: Progress, snap: ServerSnapshot, levels: LevelDef[] = LEVELS): Progress {
  const levelIds = new Set(levels.map((l) => l.id));
  const stars = { ...local.stars };
  const completed = new Set(local.completed);
  let changed = false;

  for (const l of snap.levels) {
    if (!levelIds.has(l.levelId)) continue;
    if (l.bestStars > (stars[l.levelId] ?? 0)) {
      stars[l.levelId] = Math.min(3, l.bestStars);
      changed = true;
    }
    if (l.completions > 0 && !completed.has(l.levelId)) {
      completed.add(l.levelId);
      changed = true;
    }
  }

  const revealed = new Set(local.revealed);
  for (const w of WORLDS) {
    const s = snap.worlds.find((x) => x.worldId === w.id);
    if (s && w.initial === 'clouded' && s.state !== 'hidden' && !revealed.has(w.id)) {
      revealed.add(w.id);
      changed = true;
    }
  }

  const xp = Math.max(local.xp, snap.xpTotal);
  if (xp !== local.xp) changed = true;
  if (!changed) return local;
  return {
    ...local,
    xp,
    stars,
    completed: levels.map((l) => l.id).filter((id) => completed.has(id)),
    revealed: [...revealed],
  };
}

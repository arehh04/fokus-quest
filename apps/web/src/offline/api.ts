import type { LegacyImportResponse, LegacyPayload, ServerSnapshot, SyncResponse } from '@fokus-quest/shared';
import type { GameEvent } from '@fokus-quest/shared';
import { HttpError, type SyncTransport } from './syncEngine';

const BASE = '/api/v1';
const TIMEOUT_MS = 10_000;

async function request<T>(method: string, path: string, body?: unknown, fetchFn: typeof fetch = fetch): Promise<T> {
  const res = await fetchFn(`${BASE}${path}`, {
    method,
    headers: body === undefined ? {} : { 'content-type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    let code = 'HTTP_ERROR';
    try {
      code = ((await res.json()) as { error?: { code?: string } }).error?.code ?? code;
    } catch {
      // body was not JSON (for example a proxy error page)
    }
    throw new HttpError(res.status, code);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

export function createHttpTransport(fetchFn?: typeof fetch): SyncTransport & {
  importLegacy(playerId: string, payload: LegacyPayload, payloadHash: string): Promise<LegacyImportResponse>;
  deletePlayer(playerId: string): Promise<void>;
  getProgress(playerId: string): Promise<ServerSnapshot>;
} {
  return {
    async createPlayer() {
      return (await request<{ playerId: string }>('POST', '/players', {}, fetchFn)).playerId;
    },
    sync(playerId: string, events: GameEvent[]) {
      return request<SyncResponse>('POST', '/sync', { playerId, events }, fetchFn);
    },
    importLegacy(playerId, payload, payloadHash) {
      return request<LegacyImportResponse>('POST', '/imports/legacy', { playerId, payload, payloadHash }, fetchFn);
    },
    getProgress(playerId) {
      return request<ServerSnapshot>('GET', `/players/${playerId}/progress`, undefined, fetchFn);
    },
    async deletePlayer(playerId) {
      await request<void>('DELETE', `/players/${playerId}`, undefined, fetchFn);
    },
  };
}

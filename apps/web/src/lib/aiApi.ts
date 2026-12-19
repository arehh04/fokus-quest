import type { QuestPlan } from '@fokus-quest/shared/agents/questDirector';
import type { CompanionEvent } from '@fokus-quest/shared/agents/companion';
import type { FocusConstraints } from '@fokus-quest/shared/agents/focusAgent';

/**
 * AI calls. Every function resolves: null means "use the deterministic result". Nothing here runs in
 * tests or while the browser is offline, and nothing waits longer than the timeout (Req 8.5, 12.3).
 */
import { getOfflineRuntime } from '../offline/runtime';
import { sessionId } from '../offline/session';

const TIMEOUT_MS = 4000;

let allowInTests = false;
/** Integration tests turn the AI calls on and point them at a mock server. */
export function allowAiInTests(on: boolean): void {
  allowInTests = on;
}

function available(): boolean {
  return (import.meta.env.MODE !== 'test' || allowInTests) && !(typeof navigator !== 'undefined' && navigator.onLine === false);
}

async function post<T>(path: string, body: unknown, timeoutMs = TIMEOUT_MS): Promise<T | null> {
  if (!available()) return null;
  try {
    const res = await fetch(`/api/v1${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

const cache = new Map<string, string>();

/** AI wording for an approved companion line. Null keeps the catalog text. */
export async function rewordCompanion(
  line: { key: string; text: string },
  event: CompanionEvent,
  ids: { playerId?: string; sessionId?: string } = {},
): Promise<string | null> {
  const hit = cache.get(line.key);
  if (hit) return hit;
  const res = await post<{ text: string; source: 'llm' | 'catalog' }>('/ai/companion', { key: line.key, event, ...ids });
  if (!res || res.source !== 'llm' || typeof res.text !== 'string' || res.text === line.text) return null;
  cache.set(line.key, res.text);
  return res.text;
}

export interface QuestPlanRequest {
  levelId: string;
  stage: 'play' | 'review';
  stats: { itemId: string; firstTryRate: number; attempts: number; lastCorrect: boolean }[];
  constraints: FocusConstraints;
  playerId?: string;
  sessionId?: string;
}

/** An AI round plan, or null. The caller still validates it before use. */
export async function fetchQuestPlan(req: QuestPlanRequest): Promise<QuestPlan | null> {
  const res = await post<{ plan: QuestPlan; source: 'llm' | 'fallback' }>('/ai/quest-plan', req);
  return res && res.source === 'llm' ? res.plan : null;
}

/** Creates (or fetches) the report of a session. The caller syncs events first. */
export async function createSessionReport(sessionId: string): Promise<string | null> {
  const res = await post<{ reportToken: string }>(`/sessions/${sessionId}/report`, {}, 15_000);
  return res?.reportToken ?? null;
}

/** Ids that let the server record the decision. They are not part of the model prompt. */
export async function sessionIdentity(): Promise<{ playerId?: string; sessionId: string }> {
  const playerId = await (await getOfflineRuntime())?.playerId();
  return { ...(playerId ? { playerId } : {}), sessionId: sessionId() };
}

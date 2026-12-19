import type { FastifyReply, FastifyRequest } from 'fastify';
import { errorBody } from './errors';

export const DEFAULT_AI_RATE_LIMIT_PER_MIN = 30;
const MAX_KEYS = 10_000;

export interface RateLimiterOptions {
  limit: number;
  windowMs?: number;
  /** Cap on tracked keys. The oldest entries are evicted beyond it. */
  maxKeys?: number;
  /** Injectable clock for tests. */
  now?: () => number;
}

export interface RateLimitResult {
  limited: boolean;
  /** Whole seconds until a slot frees up. Only meaningful when limited. */
  retryAfterSec: number;
}

/**
 * Sliding-window limiter, in memory, per key. Rejected requests are not counted, so a
 * client that keeps retrying recovers as soon as its oldest hit leaves the window.
 * Memory is bounded: expired hits are dropped on access and the key map is capped.
 */
export function createRateLimiter(opts: RateLimiterOptions): (key: string) => RateLimitResult {
  const { limit, windowMs = 60_000, maxKeys = MAX_KEYS, now = Date.now } = opts;
  // Map keeps insertion order. Keys are re-inserted on every hit, so the first key is the stalest.
  const hits = new Map<string, number[]>();

  const sweep = (t: number): void => {
    for (const [key, times] of hits) {
      const last = times[times.length - 1];
      if (last === undefined || t - last >= windowMs) hits.delete(key);
      else break; // later keys were hit more recently
    }
  };

  return (key) => {
    const t = now();
    const recent = (hits.get(key) ?? []).filter((h) => t - h < windowMs);
    if (recent.length >= limit) {
      hits.set(key, recent);
      const oldest = recent[0] ?? t;
      return { limited: true, retryAfterSec: Math.max(1, Math.ceil((oldest + windowMs - t) / 1000)) };
    }
    recent.push(t);
    hits.delete(key);
    hits.set(key, recent);
    if (hits.size > maxKeys) {
      sweep(t);
      while (hits.size > maxKeys) {
        const stalest = hits.keys().next().value;
        if (stalest === undefined) break;
        hits.delete(stalest);
      }
    }
    return { limited: false, retryAfterSec: 0 };
  };
}

/** Routes that reach the model provider: every /api/v1/ai/* route and the legacy coach route. */
export function isAiPath(url: string): boolean {
  const path = url.split('?')[0] ?? '';
  return path.startsWith('/api/v1/ai/') || path === '/api/coach/rephrase';
}

export interface AiRateLimitOptions {
  limit?: number;
  windowMs?: number;
  maxKeys?: number;
  now?: () => number;
}

/**
 * Fastify `onRequest` hook factory. Register it once with `app.addHook('onRequest', ...)`.
 * It limits AI routes per client address (`request.ip`) and ignores all other routes.
 */
export function aiRateLimit(opts: AiRateLimitOptions = {}) {
  const check = createRateLimiter({ ...opts, limit: opts.limit ?? DEFAULT_AI_RATE_LIMIT_PER_MIN });
  return async function aiRateLimitHook(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply | undefined> {
    if (!isAiPath(request.url)) return undefined;
    const { limited, retryAfterSec } = check(request.ip);
    if (!limited) return undefined;
    return reply
      .code(429)
      .header('Retry-After', String(retryAfterSec))
      .send(errorBody('RATE_LIMITED', 'Too many requests'));
  };
}

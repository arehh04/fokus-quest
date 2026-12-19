/**
 * Optional AI wording for the Coach Agent.
 *
 * The browser sends only the situation and an approved, generic encouragement sentence.
 * No player ID, answers, names or timings are sent. The API holds the Nebius key, runs the
 * safety filter, and returns the approved sentence whenever the LLM is off, slow or filtered.
 * If the API is not running (for example on GitHub Pages or offline), the game keeps its
 * approved messages.
 */
export type CoachContext =
  | 'correct'
  | 'tryAgain'
  | 'levelComplete'
  | 'nudge'
  | 'simplified'
  | 'break'
  | 'resume'
  | 'review';

export interface CoachWording {
  text: string;
  source: 'llm' | 'catalog';
}

const cache = new Map<string, CoachWording>();

export async function rewordCoachLine(context: CoachContext, text: string, timeoutMs = 3500): Promise<CoachWording> {
  const fallback: CoachWording = { text, source: 'catalog' };
  // Never call out during automated tests, or when the browser is offline.
  if (import.meta.env.MODE === 'test' || (typeof navigator !== 'undefined' && navigator.onLine === false)) return fallback;
  const key = `${context}|${text}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch('/api/coach/rephrase', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context, text }),
      signal: controller.signal,
    });
    if (!res.ok) return fallback;
    const data = (await res.json()) as Partial<CoachWording>;
    if (typeof data.text !== 'string' || (data.source !== 'llm' && data.source !== 'catalog')) return fallback;
    const result: CoachWording = { text: data.text, source: data.source };
    cache.set(key, result);
    return result;
  } catch {
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}

// Nebius Token Factory client (OpenAI-compatible). Server side only: the key never reaches the browser.
import { buildMessages, checkOutput } from './safety.mjs';

export const DEFAULT_MODEL = 'meta-llama/Llama-3.3-70B-Instruct';

export function llmConfig(env = process.env) {
  return {
    enabled: String(env.LLM_ENABLED).toLowerCase() === 'true',
    provider: env.LLM_PROVIDER || 'nebius',
    key: env.NEBIUS_API_KEY || '',
    baseUrl: (env.NEBIUS_BASE_URL || 'https://api.tokenfactory.nebius.com/v1').replace(/\/+$/, ''),
    model: env.NEBIUS_MODEL || DEFAULT_MODEL,
    timeoutMs: Number(env.LLM_TIMEOUT_MS) > 0 ? Number(env.LLM_TIMEOUT_MS) : 3000,
  };
}

/** Public status. Never includes the key. */
export function llmStatus(cfg) {
  return {
    enabled: cfg.enabled && !!cfg.key,
    provider: cfg.provider,
    model: cfg.model,
    keyConfigured: !!cfg.key,
  };
}

async function request(cfg, path, init = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);
  try {
    const res = await fetch(`${cfg.baseUrl}${path}`, {
      ...init,
      signal: controller.signal,
      headers: { Authorization: `Bearer ${cfg.key}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
    });
    if (!res.ok) {
      const detail = (await res.text()).slice(0, 200);
      throw new Error(`Nebius HTTP ${res.status}: ${detail}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function listModels(cfg) {
  const data = await request(cfg, '/models');
  return (data.data ?? []).map((m) => m.id).sort();
}

/**
 * Asks the model to re-word an approved sentence. Always resolves:
 * { text, source: 'llm' } when the output passes the safety filter,
 * otherwise { text: baseText, source: 'catalog', reason }.
 */
export async function rephrase(cfg, context, baseText, fetchImpl) {
  if (!cfg.enabled) return { text: baseText, source: 'catalog', reason: 'llm disabled' };
  if (!cfg.key) return { text: baseText, source: 'catalog', reason: 'no api key' };
  try {
    const body = JSON.stringify({
      model: cfg.model,
      messages: buildMessages(context, baseText),
      temperature: 0.6,
      max_tokens: 60,
    });
    const data = fetchImpl
      ? await fetchImpl(body)
      : await request(cfg, '/chat/completions', { method: 'POST', body });
    const raw = data?.choices?.[0]?.message?.content;
    const checked = checkOutput(raw);
    if (!checked.ok) return { text: baseText, source: 'catalog', reason: `filtered: ${checked.reason}` };
    return { text: checked.text, source: 'llm' };
  } catch (err) {
    const reason = err?.name === 'AbortError' ? 'timeout' : 'request failed';
    return { text: baseText, source: 'catalog', reason };
  }
}

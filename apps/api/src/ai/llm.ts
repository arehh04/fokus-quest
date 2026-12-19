// Nebius Token Factory client (OpenAI-compatible). Server side only: the key never reaches the browser.
import { buildMessages, checkOutput } from './safety';

export const DEFAULT_MODEL = 'meta-llama/Llama-3.3-70B-Instruct';
const DEFAULT_BASE_URL = 'https://api.tokenfactory.nebius.com/v1';

export interface LlmConfig {
  enabled: boolean;
  provider: string;
  key: string;
  baseUrl: string;
  model: string;
  timeoutMs: number;
}

type EnvSource = Record<string, string | undefined>;

/** Lenient config from a raw environment (used by tests and the check script). */
export function llmConfig(env: EnvSource = process.env): LlmConfig {
  return {
    enabled: String(env.LLM_ENABLED).toLowerCase() === 'true',
    provider: env.LLM_PROVIDER || 'nebius',
    key: env.NEBIUS_API_KEY || '',
    baseUrl: (env.NEBIUS_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, ''),
    model: env.NEBIUS_MODEL || DEFAULT_MODEL,
    timeoutMs: Number(env.LLM_TIMEOUT_MS) > 0 ? Number(env.LLM_TIMEOUT_MS) : 3000,
  };
}

/** Config from the validated environment. */
export function llmConfigFromEnv(env: {
  LLM_ENABLED: boolean;
  LLM_PROVIDER: string;
  NEBIUS_API_KEY: string;
  NEBIUS_BASE_URL: string;
  NEBIUS_MODEL: string;
  LLM_TIMEOUT_MS: number;
}): LlmConfig {
  return {
    enabled: env.LLM_ENABLED,
    provider: env.LLM_PROVIDER,
    key: env.NEBIUS_API_KEY,
    baseUrl: env.NEBIUS_BASE_URL.replace(/\/+$/, ''),
    model: env.NEBIUS_MODEL,
    timeoutMs: env.LLM_TIMEOUT_MS,
  };
}

export interface LlmStatus {
  enabled: boolean;
  provider: string;
  model: string;
  keyConfigured: boolean;
}

/** Public status. Never includes the key. */
export function llmStatus(cfg: LlmConfig): LlmStatus {
  return {
    enabled: cfg.enabled && !!cfg.key,
    provider: cfg.provider,
    model: cfg.model,
    keyConfigured: !!cfg.key,
  };
}

export interface ChatCompletion {
  choices?: { message?: { content?: unknown } }[];
}

async function request<T>(cfg: LlmConfig, path: string, init: RequestInit = {}): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);
  try {
    const res = await fetch(`${cfg.baseUrl}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${cfg.key}`,
        'Content-Type': 'application/json',
        ...(init.headers as Record<string, string> | undefined),
      },
    });
    if (!res.ok) {
      const detail = (await res.text()).slice(0, 200);
      throw new Error(`Nebius HTTP ${res.status}: ${detail}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function listModels(cfg: LlmConfig): Promise<string[]> {
  const data = await request<{ data?: { id: string }[] }>(cfg, '/models');
  return (data.data ?? []).map((m) => m.id).sort();
}

export type RephraseResult =
  | { text: string; source: 'llm' }
  | { text: string; source: 'catalog'; reason: string };

/**
 * Asks the model to re-word an approved sentence. Always resolves:
 * { text, source: 'llm' } when the output passes the safety filter,
 * otherwise { text: baseText, source: 'catalog', reason }.
 */
export async function rephrase(
  cfg: LlmConfig,
  context: string,
  baseText: string,
  fetchImpl?: (body: string) => Promise<ChatCompletion>,
): Promise<RephraseResult> {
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
      : await request<ChatCompletion>(cfg, '/chat/completions', { method: 'POST', body });
    const raw = data?.choices?.[0]?.message?.content;
    const checked = checkOutput(raw);
    if (!checked.ok) return { text: baseText, source: 'catalog', reason: `filtered: ${checked.reason}` };
    return { text: checked.text, source: 'llm' };
  } catch (err) {
    const reason = (err as { name?: string } | null)?.name === 'AbortError' ? 'timeout' : 'request failed';
    return { text: baseText, source: 'catalog', reason };
  }
}

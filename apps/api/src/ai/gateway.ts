// AI gateway: the only place that talks to the model provider. Server side only.
// complete() never throws and never returns or logs the API key.
import type { ChatMessage } from './safety';
import type { LlmConfig, LlmStatus } from './llm';
import { llmStatus } from './llm';

export type AiTask = 'companion' | 'quest_plan' | 'report';

export type GatewayError = 'disabled' | 'no_key' | 'timeout' | 'http' | 'network';

export interface CompleteOptions {
  timeoutMs: number;
  maxTokens: number;
  json?: boolean;
}

export type CompleteResult = { raw: string; model: string; latencyMs: number } | { error: GatewayError };

export interface AiGateway {
  status(): LlmStatus;
  complete(task: AiTask, messages: ChatMessage[], opts: CompleteOptions): Promise<CompleteResult>;
}

type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

export function createNebiusGateway(cfg: LlmConfig, fetchImpl: FetchLike = fetch): AiGateway {
  return {
    status: () => llmStatus(cfg),
    async complete(_task, messages, opts) {
      if (!cfg.enabled) return { error: 'disabled' };
      if (!cfg.key) return { error: 'no_key' };
      const started = Date.now();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), opts.timeoutMs);
      try {
        const body: Record<string, unknown> = {
          model: cfg.model,
          messages,
          max_tokens: opts.maxTokens,
          temperature: 0.4,
        };
        if (opts.json) body.response_format = { type: 'json_object' };
        let res: Response;
        try {
          res = await fetchImpl(`${cfg.baseUrl}/chat/completions`, {
            method: 'POST',
            signal: controller.signal,
            headers: { Authorization: `Bearer ${cfg.key}`, 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          });
        } catch (err) {
          return { error: (err as { name?: string } | null)?.name === 'AbortError' ? 'timeout' : 'network' };
        }
        if (!res.ok) return { error: 'http' };
        let data: { choices?: { message?: { content?: unknown } }[] };
        try {
          data = (await res.json()) as typeof data;
        } catch (err) {
          return { error: (err as { name?: string } | null)?.name === 'AbortError' ? 'timeout' : 'http' };
        }
        const content = data?.choices?.[0]?.message?.content;
        if (typeof content !== 'string') return { error: 'http' };
        return { raw: content, model: cfg.model, latencyMs: Date.now() - started };
      } catch {
        return { error: 'network' };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

/** One scripted outcome: a raw model reply, or a gateway error. */
export type FakeOutcome = { raw: string; model?: string; latencyMs?: number } | { error: GatewayError };

/** Test gateway. Returns outcomes in order; once exhausted it returns a network error. No network access. */
export function createFakeGateway(
  script: FakeOutcome[],
  status: Partial<LlmStatus> = {},
): AiGateway & { calls: { task: AiTask; messages: ChatMessage[]; opts: CompleteOptions }[] } {
  const queue = [...script];
  const calls: { task: AiTask; messages: ChatMessage[]; opts: CompleteOptions }[] = [];
  return {
    calls,
    status: () => ({ enabled: true, provider: 'fake', model: 'fake-model', keyConfigured: true, ...status }),
    async complete(task, messages, opts) {
      calls.push({ task, messages, opts });
      const next = queue.shift();
      if (!next) return { error: 'network' };
      if ('error' in next) return next;
      return { raw: next.raw, model: next.model ?? 'fake-model', latencyMs: next.latencyMs ?? 1 };
    },
  };
}

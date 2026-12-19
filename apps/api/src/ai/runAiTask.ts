import { createHash } from 'node:crypto';
import type { AiDecisionRow } from '../repo/aiDecisions';
import type { AiGateway, AiTask } from './gateway';
import type { ChatMessage } from './safety';

export interface AiTaskDeps<I, O> {
  gateway: AiGateway;
  buildMessages: (input: I) => ChatMessage[];
  /** Returns the valid result, or null to reject the raw model output. */
  validate: (raw: string, input: I) => O | null;
  fallback: (input: I) => O;
  record: (row: AiDecisionRow) => Promise<void>;
  timeoutMs?: number;
  maxTokens?: number;
  json?: boolean;
  /** Called with an error name only when record fails. */
  onRecordError?: (name: string) => void;
}

export interface AiTaskResult<O> {
  result: O;
  source: 'llm' | 'fallback';
  reason?: string;
}

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(value).sort()) out[k] = canonical((value as Record<string, unknown>)[k]);
    return out;
  }
  return value;
}

/** sha256 hex of the input as JSON with sorted keys. */
export function hashInput(input: unknown): string {
  return createHash('sha256')
    .update(JSON.stringify(canonical(input)) ?? 'null')
    .digest('hex');
}

/** Runs one AI task. Always resolves; records exactly one decision (input hash only). */
export async function runAiTask<I, O>(task: AiTask, input: I, deps: AiTaskDeps<I, O>): Promise<AiTaskResult<O>> {
  let outcome: AiTaskResult<O> | undefined;
  let model: string | null = null;
  let latencyMs: number | null = null;

  const fallback = (reason: string): AiTaskResult<O> => ({ result: deps.fallback(input), source: 'fallback', reason });

  try {
    const status = deps.gateway.status();
    if (!status.enabled) {
      outcome = fallback(status.keyConfigured ? 'llm disabled' : 'no api key');
    } else {
      const res = await deps.gateway.complete(task, deps.buildMessages(input), {
        timeoutMs: deps.timeoutMs ?? 3000,
        maxTokens: deps.maxTokens ?? 200,
        ...(deps.json !== undefined ? { json: deps.json } : {}),
      });
      if ('error' in res) {
        outcome = fallback(
          res.error === 'disabled' ? 'llm disabled' : res.error === 'no_key' ? 'no api key' : res.error,
        );
      } else {
        model = res.model;
        latencyMs = res.latencyMs;
        let valid: O | null = null;
        try {
          valid = deps.validate(res.raw, input);
        } catch {
          valid = null;
        }
        outcome = valid === null ? fallback('invalid output') : { result: valid, source: 'llm' };
      }
    }
  } catch {
    outcome = fallback('request failed');
  }

  try {
    await deps.record({
      task,
      inputHash: hashInput(input),
      output: outcome.result,
      source: outcome.source,
      model,
      latencyMs,
      reason: outcome.reason ?? null,
    });
  } catch (err) {
    deps.onRecordError?.((err as { name?: string } | null)?.name ?? 'Error');
  }
  return outcome;
}

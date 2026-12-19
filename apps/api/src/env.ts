import { z } from 'zod';
import { DEFAULT_MODEL } from './ai/llm';

const envSchema = z.object({
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  /** Bind address. Docker sets 0.0.0.0; local runs stay on loopback. */
  API_HOST: z.string().min(1).default('127.0.0.1'),
  /** Optional: the API still answers health and AI fallbacks without a database. */
  DATABASE_URL: z
    .string()
    .regex(/^postgres(ql)?:\/\//, 'must start with postgres:// or postgresql://')
    .optional(),
  CONTENT_POLICY: z.enum(['demo', 'reviewed_only']).default('demo'),
  LLM_ENABLED: z.stringbool().default(false),
  LLM_PROVIDER: z.string().min(1).default('nebius'),
  LLM_TIMEOUT_MS: z.coerce.number().int().positive().default(3000),
  NEBIUS_API_KEY: z.string().default(''),
  NEBIUS_BASE_URL: z.url().default('https://api.tokenfactory.nebius.com/v1'),
  NEBIUS_MODEL: z.string().min(1).default(DEFAULT_MODEL),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});

export type Env = z.infer<typeof envSchema>;

export class EnvError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EnvError';
  }
}

/**
 * Validates the environment and fails fast with a readable message.
 * The message lists variable names and reasons only, never values, so secrets cannot leak.
 * Empty values (for example `NEBIUS_API_KEY=` in .env) count as unset.
 */
export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  const cleaned: Record<string, string> = {};
  for (const key of Object.keys(envSchema.shape)) {
    const value = source[key];
    if (value !== undefined && value.trim() !== '') cleaned[key] = value.trim();
  }
  const parsed = envSchema.safeParse(cleaned);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  ${i.path.map(String).join('.')}: ${i.message}`);
    throw new EnvError(`Invalid environment:\n${lines.join('\n')}`);
  }
  return parsed.data;
}

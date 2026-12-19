import type { z } from 'zod';
import { validationError } from './errors';

/** Parses a request body with a Zod schema. Throws a 400 VALIDATION_ERROR on failure. */
export function parseBody<S extends z.ZodType>(schema: S, body: unknown): z.output<S> {
  const result = schema.safeParse(body);
  if (!result.success) throw validationError(result.error);
  return result.data;
}

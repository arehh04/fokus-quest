import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { z } from 'zod';

/** The single error shape returned by every endpoint. */
export interface ErrorBody {
  error: { code: string; message: string; details?: unknown };
}

export function errorBody(code: string, message: string, details?: unknown): ErrorBody {
  return { error: details === undefined ? { code, message } : { code, message, details } };
}

export class ApiError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function validationError(error: z.ZodError, message = 'Invalid request'): ApiError {
  const details = error.issues.map((i) => ({ path: i.path.map(String).join('.'), message: i.message }));
  return new ApiError(400, 'VALIDATION_ERROR', message, details);
}

const CODE_BY_STATUS: Record<number, string> = {
  400: 'BAD_REQUEST',
  404: 'NOT_FOUND',
  413: 'PAYLOAD_TOO_LARGE',
  415: 'UNSUPPORTED_MEDIA_TYPE',
  429: 'RATE_LIMITED',
};

function handleError(error: Error, request: FastifyRequest, reply: FastifyReply): void {
  if (error instanceof ApiError) {
    void reply.code(error.statusCode).send(errorBody(error.code, error.message, error.details));
    return;
  }
  const status = (error as Partial<FastifyError>).statusCode;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    void reply.code(status).send(errorBody(CODE_BY_STATUS[status] ?? 'BAD_REQUEST', error.message));
    return;
  }
  request.log.error({ err: error }, 'unhandled error');
  void reply.code(500).send(errorBody('INTERNAL_ERROR', 'Internal server error'));
}

export function installErrorHandlers(app: FastifyInstance): void {
  app.setErrorHandler(handleError);
  app.setNotFoundHandler((_request, reply) => {
    void reply.code(404).send(errorBody('NOT_FOUND', 'Not found'));
  });
}

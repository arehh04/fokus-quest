import type { FastifyInstance } from 'fastify';
import { createPlayerBodySchema, playerParamsSchema } from '../contracts';
import type { Db } from '../db';
import { ApiError } from '../errors';
import { createPlayer, deletePlayer, playerExists } from '../repo/players';
import { loadProgress } from '../repo/progress';
import { parseBody } from '../validate';

export function playerRoutes(app: FastifyInstance, db: Db): void {
  app.post('/api/v1/players', async (request, reply) => {
    parseBody(createPlayerBodySchema, request.body);
    const playerId = await createPlayer(db);
    return reply.code(201).send({ playerId });
  });

  app.delete('/api/v1/players/:id', async (request, reply) => {
    const { id } = parseBody(playerParamsSchema, request.params);
    if (!(await deletePlayer(db, id))) throw new ApiError(404, 'NOT_FOUND', 'Player not found');
    return reply.code(204).send();
  });

  app.get('/api/v1/players/:id/progress', async (request) => {
    const { id } = parseBody(playerParamsSchema, request.params);
    if (!(await playerExists(db, id))) throw new ApiError(404, 'NOT_FOUND', 'Player not found');
    return loadProgress(db, id);
  });
}

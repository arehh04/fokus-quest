import { z } from 'zod';

/** Request and response contracts for the players, catalog and progress routes. */

export const uuidSchema = z.string().uuid();
export const playerParamsSchema = z.object({ id: uuidSchema }).strict();
export const createPlayerBodySchema = z.object({}).strict();
export const catalogQuerySchema = z.object({ since: z.coerce.number().int().nonnegative().optional() }).strict();

export const createPlayerResponseSchema = z.object({ playerId: uuidSchema }).strict();

const activity = z.enum(['quick_tap', 'match_pair', 'sort', 'match_board']);
const reviewStatus = z.enum(['pending_review', 'reviewed', 'rejected']);

export const catalogResponseSchema = z
  .object({
    version: z.number().int().nonnegative(),
    journeys: z.array(
      z.object({ id: z.string(), name: z.string(), subtitle: z.string(), sortOrder: z.number().int() }).strict(),
    ),
    worlds: z.array(
      z
        .object({
          id: z.string(),
          journeyId: z.string(),
          name: z.string(),
          topics: z.string(),
          availability: z.enum(['playable', 'preview', 'hidden']),
          revealedByLevelId: z.string().nullable(),
          icon: z.string(),
          palette: z.record(z.string(), z.unknown()),
          mapX: z.number().nullable(),
          mapY: z.number().nullable(),
        })
        .strict(),
    ),
    levels: z.array(
      z
        .object({
          id: z.string(),
          worldId: z.string(),
          sortOrder: z.number().int(),
          title: z.string(),
          objectiveText: z.string(),
          activityType: activity,
          minItems: z.number().int(),
          maxItems: z.number().int(),
          noReviewStar: z.boolean(),
          objectiveRule: z.record(z.string(), z.unknown()),
          discoverItemIds: z.array(z.string()),
          playItemIds: z.array(z.string()),
        })
        .strict(),
    ),
    items: z.array(
      z
        .object({
          id: z.string(),
          title: z.string(),
          prompt: z.string(),
          meaning: z.string(),
          hint: z.string().nullable(),
          groupKey: z.string().nullable(),
          reviewStatus,
          sourceId: z.string(),
        })
        .strict(),
    ),
    sources: z.array(
      z
        .object({
          id: z.string(),
          label: z.string(),
          citation: z.string().nullable(),
          verification: z.enum(['unverified', 'verified']),
        })
        .strict(),
    ),
  })
  .strict();

export const progressSnapshotSchema = z
  .object({
    playerId: uuidSchema,
    asOfSeq: z.number().int().nonnegative(),
    xpTotal: z.number().int().nonnegative(),
    levels: z.array(
      z
        .object({
          levelId: z.string(),
          unlocked: z.boolean(),
          bestStars: z.number().int().min(0).max(3),
          completions: z.number().int().nonnegative(),
        })
        .strict(),
    ),
    worlds: z.array(
      z
        .object({
          worldId: z.string(),
          state: z.enum(['playable', 'preview', 'hidden']),
          pendingReveal: z.boolean(),
        })
        .strict(),
    ),
  })
  .strict();

export type CatalogResponse = z.infer<typeof catalogResponseSchema>;
export type ProgressSnapshot = z.infer<typeof progressSnapshotSchema>;

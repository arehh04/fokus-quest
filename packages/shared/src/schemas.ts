import { z } from 'zod';
import { objectiveRuleSchema } from './rules/objectives';

export const activityTypeSchema = z.enum(['quick-tap', 'match-pair', 'sort', 'match-board']);
export const groupIdSchema = z.enum(['rukun-islam', 'rukun-iman']);

export const sourceMetaSchema = z
  .object({
    label: z.string().min(1),
    verification: z.literal('unverified'),
    note: z.string(),
  })
  .strict();

export const conceptSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(1),
    prompt: z.string().min(1),
    meaning: z.string().min(1),
    text: z.string().min(1),
    hint: z.string(),
    group: groupIdSchema.optional(),
    source: sourceMetaSchema,
    reviewStatus: z.literal('pending-review'),
  })
  .strict();

export const groupSchema = z
  .object({
    id: groupIdSchema,
    label: z.string().min(1),
  })
  .strict();

/** True when the layout holds four swappable cells (playable, not cloud) in a straight line. */
export function hasFourCellWindow(layout: string[]): boolean {
  const open = (r: number, c: number) => layout[r]?.[c] === '#';
  for (let r = 0; r < layout.length; r++) {
    for (let c = 0; c < (layout[r]?.length ?? 0); c++) {
      if ([0, 1, 2, 3].every((k) => open(r, c + k))) return true;
      if ([0, 1, 2, 3].every((k) => open(r + k, c))) return true;
    }
  }
  return false;
}

export const boardConfigSchema = z
  .object({
    layout: z
      .array(z.string().regex(/^[#.c]{5,7}$/))
      .min(5)
      .max(9),
    maxConceptKinds: z.union([z.literal(2), z.literal(3)]),
    fillerKinds: z.literal(2),
    specials: z.boolean(),
    seed: z.number().int().min(0).max(2 ** 31 - 1),
  })
  .strict()
  .refine((b) => b.layout.every((row) => row.length === b.layout[0]!.length), {
    message: 'layout rows must have the same length',
  })
  .refine((b) => hasFourCellWindow(b.layout), {
    message: 'layout needs a straight run of four swappable cells',
  });

export const levelSchema = z
  .object({
    id: z.string().min(1),
    worldId: z.string().min(1),
    order: z.number().int().positive(),
    title: z.string().min(1),
    objective: z.string().min(1),
    discoverTitle: z.string().min(1),
    discoverStyle: z.enum(['cards', 'recap']),
    discoverConceptIds: z.array(z.string().min(1)).min(1),
    playType: activityTypeSchema,
    playConceptIds: z.array(z.string().min(1)).min(1),
    groups: z.array(groupSchema).optional(),
    objectiveRule: objectiveRuleSchema.optional(),
    objectiveProvisional: z.boolean().optional(),
    noReviewStar: z.boolean().optional(),
    minItems: z.number().int().positive().optional(),
    maxItems: z.number().int().positive().optional(),
    board: boardConfigSchema.optional(),
  })
  .strict();

export const journeyIdSchema = z.enum(['A', 'B']);
export const journeySchema = z
  .object({
    id: journeyIdSchema,
    name: z.string().min(1),
    subtitle: z.string().min(1),
  })
  .strict();

export const worldSchema = z
  .object({
    id: z.string().min(1),
    journey: journeyIdSchema,
    name: z.string().min(1),
    topics: z.string().min(1),
    initial: z.enum(['playable', 'preview', 'clouded']),
    revealedBy: z.string().min(1).optional(),
    icon: z.enum([
      'village',
      'garden',
      'valley',
      'lantern',
      'journey',
      'kingdom',
      'island',
      'forest',
      'mountain',
      'bloom',
      'path',
    ]),
    palette: z
      .object({
        sky: z.string().min(1),
        ground: z.string().min(1),
        accent: z.string().min(1),
        ink: z.string().min(1),
      })
      .strict(),
    x: z.number().min(0).max(100),
    y: z.number().min(0).max(100),
  })
  .strict();

export const contentPackSchema = z
  .object({
    version: z.number().int().positive(),
    journeys: z.array(journeySchema),
    worlds: z.array(worldSchema),
    concepts: z.array(conceptSchema),
    levels: z.array(levelSchema),
  })
  .strict();

export const settingsSchema = z
  .object({
    reducedMotion: z.boolean().nullable(),
    sound: z.boolean(),
    avatar: z.number().int().min(0).max(3),
  })
  .strict();

export const progressSchema = z
  .object({
    version: z.literal(1),
    xp: z.number().int().nonnegative(),
    stars: z.record(z.string(), z.number().int().min(0).max(3)),
    completed: z.array(z.string()),
    revealed: z.array(z.string()),
    pendingReveal: z.string().nullable(),
    settings: settingsSchema,
  })
  .strict();

const eventBase = {
  eventId: z.string().uuid(),
  seq: z.number().int().nonnegative(),
  clientAt: z.string().datetime({ offset: true }),
  sessionId: z.string().uuid(),
};

const event = <T extends string, S extends z.ZodTypeAny>(type: T, payload: S) =>
  z.object({ ...eventBase, type: z.literal(type), payload }).strict();

const emptyPayload = z.object({}).strict();
const attemptId = z.string().uuid();

export const gameEventSchema = z.discriminatedUnion('type', [
  event('session_started', emptyPayload),
  event('session_ended', emptyPayload),
  event(
    'attempt_started',
    z.object({ attemptId, levelId: z.string().min(1), catalogVersion: z.number().int().positive() }).strict(),
  ),
  event(
    'answer',
    z
      .object({
        attemptId,
        itemId: z.string().min(1),
        stage: z.enum(['play', 'review']),
        activityType: activityTypeSchema,
        chosenItemId: z.string().min(1).optional(),
        chosenGroupKey: z.string().min(1).optional(),
        responseMs: z.number().int().nonnegative(),
      })
      .strict(),
  ),
  event(
    'adaptation',
    z
      .object({
        attemptId,
        kind: z.enum(['simplify-choices', 'offer-hint', 'switch-activity', 'offer-break', 'gentle-nudge']),
        signal: z.record(z.string(), z.unknown()),
        reasonKey: z.string().min(1),
      })
      .strict(),
  ),
  event(
    'break_started',
    z.object({ attemptId: attemptId.optional(), trigger: z.enum(['player', 'offered']) }).strict(),
  ),
  event('break_ended', emptyPayload),
  event('attempt_completed', z.object({ attemptId }).strict()),
  event('reveal_seen', z.object({ worldId: z.string().min(1) }).strict()),
  event('settings_changed', z.object({ settings: settingsSchema.partial() }).strict()),
]);

export const gameEventBatchSchema = z.array(gameEventSchema).max(200);

export type ContentPack = z.infer<typeof contentPackSchema>;
export type GameEvent = z.infer<typeof gameEventSchema>;

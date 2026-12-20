import {
  completeLevel,
  defaultProgress,
  evaluateObjective,
  findConcept,
  ALL_LEVELS,
  WORLDS,
  type ActivityType,
  type AttemptEvidence,
  type ItemEvidence,
  type LevelDef,
  type ObjectiveRule,
} from '@fokus-quest/shared';

/**
 * Pure server-side grading and reward computation for one level attempt (Req 11.1, 10.3, 10.4, 10.5).
 * The server decides correctness, objective, stars and XP from raw answers. Any client reward
 * or `correct` field is ignored because only the fields below are read. Response time is never read.
 */
export interface AnswerPayload {
  itemId: string;
  stage: 'play' | 'review';
  activityType: ActivityType;
  chosenItemId?: string;
  chosenGroupKey?: string;
  /** Present on the wire, deliberately unused. */
  responseMs?: number;
}

export interface AttemptInput {
  level: LevelDef;
  /** Answer payloads for this attempt in seq order. */
  answers: AnswerPayload[];
  priorBestStars: number;
  alreadyCompleted: boolean;
  sessionLevelsCompletedBefore: number;
}

export interface ItemStatDelta {
  itemId: string;
  /** Always 1: the item was played once in this attempt. */
  attempts: number;
  /** 1 when the first play-stage answer was correct. */
  firstTryCorrect: number;
  lastCorrect: boolean;
}

export interface AttemptOutcome {
  starsEarned: number;
  bestStars: number;
  xpGained: number;
  /** Part of xpGained that is the session streak bonus. Zero for replays. */
  streakBonus: number;
  firstCompletion: boolean;
  objectiveMet: boolean;
  objectiveReasons: string[];
  neededReview: boolean;
  firstTryCorrect: number;
  totalItems: number;
  itemStats: ItemStatDelta[];
  unlockedNextLevelId: string | null;
  revealWorldId: string | null;
}

const normaliseGroup = (g: string | undefined): string | undefined => g?.replace(/_/g, '-');

/**
 * Server-side grading. Quick Tap, Match the Pair and Match Board compare ids. Sort compares the item's group.
 * Match Board grading reads only `chosenItemId`: the server does not replay the board.
 */
export function gradeAnswer(a: AnswerPayload): boolean {
  if (a.activityType === 'sort') {
    const expected = normaliseGroup(findConcept(a.itemId)?.group);
    const chosen = normaliseGroup(a.chosenGroupKey);
    return expected !== undefined && chosen !== undefined && chosen === expected;
  }
  if (a.activityType === 'match-board') return a.chosenItemId !== undefined && a.chosenItemId === a.itemId;
  return a.chosenItemId !== undefined && a.chosenItemId === a.itemId;
}

const DEFAULT_RULE: ObjectiveRule = { type: 'all_items_eventually_correct' };

/**
 * Evidence covers items the player answered in the play stage that belong to the level.
 * A round may use fewer items than the level has (Quest Director), so unanswered items are not counted.
 */
export function buildEvidence(level: LevelDef, answers: AnswerPayload[]): AttemptEvidence {
  const allowed = new Set(level.playConceptIds);
  const byItem = new Map<string, { play: boolean[]; review: boolean[] }>();
  for (const a of answers) {
    if (!allowed.has(a.itemId)) continue;
    let e = byItem.get(a.itemId);
    if (!e) byItem.set(a.itemId, (e = { play: [], review: [] }));
    (a.stage === 'play' ? e.play : e.review).push(gradeAnswer(a));
  }
  const items: ItemEvidence[] = [];
  for (const [itemId, e] of byItem) {
    if (e.play.length === 0) continue;
    items.push({
      itemId,
      firstTryCorrect: e.play[0] === true,
      eventuallyCorrect: e.play.some(Boolean) || e.review.some(Boolean),
      triesInPlay: e.play.length,
      triesInReview: e.review.length,
    });
  }
  return { items };
}

export function computeAttemptOutcome(input: AttemptInput): AttemptOutcome {
  const { level, answers } = input;
  const evidence = buildEvidence(level, answers);
  const objective = evaluateObjective(level.objectiveRule ?? DEFAULT_RULE, evidence);
  const firstTryCorrect = evidence.items.filter((i) => i.firstTryCorrect).length;
  const neededReview = evidence.items.some((i) => !i.firstTryCorrect);

  // Reuse the shared reward rules so the server cannot drift from the client.
  const base = defaultProgress();
  const outcome = completeLevel(
    {
      ...base,
      stars: input.priorBestStars > 0 ? { [level.id]: input.priorBestStars } : {},
      completed: input.alreadyCompleted ? [level.id] : [],
    },
    level,
    { firstTryCorrect, total: evidence.items.length, objectiveMet: objective.met, neededReview },
    input.sessionLevelsCompletedBefore,
    ALL_LEVELS,
    WORLDS,
  );

  const itemStats: ItemStatDelta[] = [];
  for (const item of evidence.items) {
    const last = lastCorrectFor(item.itemId, answers);
    itemStats.push({
      itemId: item.itemId,
      attempts: 1,
      firstTryCorrect: item.firstTryCorrect ? 1 : 0,
      lastCorrect: last,
    });
  }

  return {
    starsEarned: outcome.starsEarned,
    bestStars: outcome.progress.stars[level.id] ?? outcome.starsEarned,
    xpGained: outcome.xpGained,
    streakBonus: outcome.streakBonus,
    firstCompletion: outcome.firstCompletion,
    objectiveMet: objective.met,
    objectiveReasons: objective.reasons,
    neededReview,
    firstTryCorrect,
    totalItems: evidence.items.length,
    itemStats,
    unlockedNextLevelId: outcome.unlockedLevelId,
    revealWorldId: outcome.revealWorldId,
  };
}

function lastCorrectFor(itemId: string, answers: AnswerPayload[]): boolean {
  for (let i = answers.length - 1; i >= 0; i--) {
    const a = answers[i]!;
    if (a.itemId === itemId) return gradeAnswer(a);
  }
  return false;
}

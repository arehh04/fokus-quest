import type { LevelDef } from './types';
import { chooseLine, companionCatalog, type CompanionLine } from './agents/companion';
import {
  constraintsFromState,
  decide,
  evaluate,
  startLevel,
  type Adaptation,
  type FocusConstraints,
  type FocusState,
} from './agents/focusAgent';
import {
  directorInputFor,
  planDeterministic,
  validatePlan,
  type DirectorInput,
  type ItemStats,
  type QuestPlan,
} from './agents/questDirector';
import { evaluateObjective, type AttemptEvidence, type ItemEvidence, type ObjectiveResult } from './rules/objectives';

/**
 * Level orchestrator as a pure reducer. It coordinates the Content, Focus, Coach/Companion and
 * Quest Director agents through their contracts and holds no decision rules of its own.
 *
 * Round plans (Quest Director). The plan of the current round (items, activity type, option count) is
 * frozen while a round is in progress (Requirement 4.5, Property 16). A plan from the AI only waits in
 * `pendingPlan`. Plans are set at round boundaries: START_PLAY (Discover to Play) and
 * START_REVIEW_OR_PROGRESS (Understand to Review).
 *
 * Focus constraints are a different thing. Fewer options and hints come from the Focus Agent, are not a
 * Quest_Plan change, and apply to the current question at once, as before. They do not contradict
 * Requirement 4.5, which covers Quest_Plan changes only. The Focus limits for the next round
 * (`maxItemsNextRound`, `nextActivityType`) are fed to the Director and take effect at the next boundary.
 */

export type Stage = 'discover' | 'play' | 'understand' | 'review' | 'progress';
export type CoachKind = 'nudge' | 'simplified' | 'break' | 'resume' | 'review' | 'levelComplete';
export type BreakView = 'offer' | 'rest' | null;

export interface LevelState {
  level: LevelDef;
  stage: Stage;
  discoverIndex: number;
  /** Plan of the current round. Frozen while the round is in progress. */
  plan: QuestPlan;
  /** The Director input that produced `plan`. AI plans are validated against it. */
  directorInput: DirectorInput;
  /** A valid AI plan that arrived mid-round, waiting for the next round boundary. */
  pendingPlan: { plan: QuestPlan; stage: 'play' | 'review' } | null;
  stats: ItemStats;
  evidence: Record<string, ItemEvidence>;
  /** First answer per item in Play. */
  firstTry: Record<string, boolean>;
  consecutiveIncorrect: number;
  responseTimes: number[];
  /** Number of answers so far. Seeds companion line choice. */
  counter: number;
  questionStartAt: number;
  lastInteractionAt: number;
  focus: FocusState;
  constraints: FocusConstraints;
  /** Fewer options are shown. Set by the Focus Agent or after a break. */
  simplified: boolean;
  nudge: boolean;
  breakView: BreakView;
  restingLonger: boolean;
  coach: { line: CompanionLine; kind: CoachKind } | null;
  /** Increases every time `coach` is replaced. */
  coachSeq: number;
  /** Adaptations applied so far, for the session log. Append only. */
  adaptations: Adaptation[];
}

export type LevelAction =
  | { type: 'NEXT_DISCOVER'; now: number }
  | { type: 'START_PLAY'; now: number }
  | { type: 'ANSWER'; itemId: string; correct: boolean; at: number }
  | { type: 'IDLE_TICK'; now: number }
  | { type: 'TOUCH'; now: number }
  | { type: 'FINISH_ACTIVITY' }
  | { type: 'START_REVIEW_OR_PROGRESS'; now: number }
  | { type: 'PLAN_ARRIVED'; plan: unknown; input?: DirectorInput }
  | { type: 'OPEN_BREAK'; now: number }
  | { type: 'KEEP_PLAYING'; now: number }
  | { type: 'KEEP_RESTING' }
  | { type: 'RESUME'; now: number };

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function blankEvidence(itemId: string): ItemEvidence {
  return { itemId, firstTryCorrect: false, eventuallyCorrect: false, triesInPlay: 0, triesInReview: 0 };
}

export function missedItems(state: LevelState): string[] {
  return state.level.playConceptIds.filter((id) => state.firstTry[id] === false);
}

export function firstTryCorrectCount(state: LevelState): number {
  return Object.values(state.firstTry).filter(Boolean).length;
}

export function currentOptionCount(state: LevelState): 2 | 3 {
  return state.simplified || state.plan.optionCount === 2 ? 2 : 3;
}

export function companionLine(state: LevelState): CompanionLine | null {
  return state.coach?.line ?? null;
}

/** Review uses match-the-pair only when the frozen review plan says so and there are two or more items. */
export function reviewUsesMatch(state: LevelState): boolean {
  return state.plan.activityType === 'match-pair' && state.plan.itemIds.length >= 2;
}

export function objectiveResult(state: LevelState, level: LevelDef = state.level): ObjectiveResult {
  const evidence: AttemptEvidence = {
    items: level.playConceptIds.map((id) => state.evidence[id] ?? blankEvidence(id)),
  };
  return evaluateObjective(level.objectiveRule ?? { type: 'all_items_eventually_correct' }, evidence);
}

export function playInput(state: LevelState): DirectorInput {
  return directorInputFor(state.level.id, 'play', state.stats, state.constraints, 'demo');
}

/**
 * Director input for Review. Review revisits only the items missed in Play, so the pool is the missed
 * items and the minimum length is 1. The level's minimum item count applies to Play rounds only.
 * Focus limits for the next round (`maxItemsNextRound`) still cap the length.
 */
export function reviewInput(state: LevelState): DirectorInput {
  const base = directorInputFor(state.level.id, 'review', {}, state.constraints, 'demo');
  const missed = new Set(missedItems(state));
  const items = base.items
    .filter((i) => missed.has(i.itemId))
    .map((i) => ({
      itemId: i.itemId,
      firstTryRate: 0,
      attempts: state.evidence[i.itemId]?.triesInPlay ?? 0,
      lastCorrect: false,
    }));
  return { ...base, stage: 'review', items, minItems: Math.min(1, items.length), maxItems: Math.max(1, items.length) };
}

function coachLineFor(kind: CoachKind, counter: number): CompanionLine {
  switch (kind) {
    case 'nudge':
      return chooseLine({ event: 'adapted', facts: { adaptation: 'gentle-nudge' }, locale: 'en' }, companionCatalog, counter);
    case 'simplified':
      return chooseLine({ event: 'adapted', facts: { adaptation: 'simplify-choices' }, locale: 'en' }, companionCatalog, counter);
    case 'break':
      return chooseLine({ event: 'break_offer', facts: {}, locale: 'en' }, companionCatalog, counter);
    case 'resume':
      return chooseLine({ event: 'resume', facts: {}, locale: 'en' }, companionCatalog, counter);
    case 'review':
      return chooseLine({ event: 'review_start', facts: {}, locale: 'en' }, companionCatalog, counter);
    case 'levelComplete':
      return chooseLine({ event: 'level_complete', facts: {}, locale: 'en' }, companionCatalog, counter);
  }
}

function withCoach(state: LevelState, kind: CoachKind): LevelState {
  return { ...state, coach: { line: coachLineFor(kind, state.counter), kind }, coachSeq: state.coachSeq + 1 };
}

/** Uses the waiting AI plan if it is for this stage and still valid for the boundary input. */
function planAtBoundary(state: LevelState, input: DirectorInput): QuestPlan {
  const p = state.pendingPlan;
  if (p && p.stage === input.stage) {
    const valid = validatePlan(p.plan, input);
    if (valid) return valid;
  }
  return planDeterministic(input);
}

/* ------------------------------------------------------------------ */
/* Init                                                                */
/* ------------------------------------------------------------------ */

export function initLevel(level: LevelDef, focusState: FocusState, stats: ItemStats = {}, now = 0): LevelState {
  const focus = startLevel(focusState, level.id);
  const constraints = constraintsFromState(focus);
  const input = directorInputFor(level.id, 'play', stats, constraints, 'demo');
  return {
    level,
    stage: 'discover',
    discoverIndex: 0,
    plan: planDeterministic(input),
    directorInput: input,
    pendingPlan: null,
    stats,
    evidence: {},
    firstTry: {},
    consecutiveIncorrect: 0,
    responseTimes: [],
    counter: 0,
    questionStartAt: now,
    lastInteractionAt: now,
    focus,
    constraints,
    simplified: false,
    nudge: false,
    breakView: null,
    restingLonger: false,
    coach: null,
    coachSeq: 0,
    adaptations: [],
  };
}

/* ------------------------------------------------------------------ */
/* Focus                                                               */
/* ------------------------------------------------------------------ */

function applyFocus(state: LevelState, now: number): LevelState {
  const signals = {
    responseTimesMs: state.responseTimes,
    consecutiveIncorrect: state.consecutiveIncorrect,
    msSinceLastInteraction: now - state.lastInteractionAt,
    currentActivity: state.stage === 'review' ? state.plan.activityType : state.level.playType,
  };
  const res = decide(signals, state.focus);

  // The gentle nudge is handled here: it may show again after the child interacts, and it is not
  // counted against the per-level adaptation cap.
  const nudgeFromDecide = res.adaptations.filter((a) => a.kind === 'gentle-nudge').length;
  const applied = res.adaptations.filter((a) => a.kind !== 'gentle-nudge');
  const focus: FocusState = {
    ...res.nextState,
    appliedKinds: res.nextState.appliedKinds.filter((k) => k !== 'gentle-nudge'),
    adaptationsThisLevel: res.nextState.adaptationsThisLevel - nudgeFromDecide,
    sessionAdaptations: res.nextState.sessionAdaptations - nudgeFromDecide,
  };

  // Next-round limits stay once set. `decide` recomputes them from the latest signals only.
  const constraints: FocusConstraints = { ...res.constraints };
  if (constraints.maxItemsNextRound === undefined && state.constraints.maxItemsNextRound !== undefined) {
    constraints.maxItemsNextRound = state.constraints.maxItemsNextRound;
  }
  if (constraints.nextActivityType === undefined && state.constraints.nextActivityType !== undefined) {
    constraints.nextActivityType = state.constraints.nextActivityType;
  }

  const nudgeAdaptation = state.nudge ? undefined : evaluate(signals).find((a) => a.kind === 'gentle-nudge');
  const constraintsChanged = JSON.stringify(constraints) !== JSON.stringify(state.constraints);
  if (applied.length === 0 && !nudgeAdaptation && !constraintsChanged) return state;

  let next: LevelState = { ...state, focus, constraints };
  if (nudgeAdaptation) {
    next = withCoach(
      { ...next, nudge: true, adaptations: [...next.adaptations, nudgeAdaptation] },
      'nudge',
    );
  }
  for (const a of applied) {
    next = { ...next, adaptations: [...next.adaptations, a] };
    if (a.kind === 'simplify-choices') next = withCoach({ ...next, simplified: true }, 'simplified');
    else if (a.kind === 'offer-break' && next.breakView === null) next = { ...next, breakView: 'offer' };
  }
  return next;
}

/* ------------------------------------------------------------------ */
/* Reducer                                                             */
/* ------------------------------------------------------------------ */

function startPlay(state: LevelState, now: number): LevelState {
  if (state.stage !== 'discover') return state;
  const input = playInput(state);
  return {
    ...state,
    stage: 'play',
    plan: planAtBoundary(state, input),
    directorInput: input,
    pendingPlan: null,
    questionStartAt: now,
    lastInteractionAt: now,
  };
}

export function levelReducer(state: LevelState, action: LevelAction): LevelState {
  switch (action.type) {
    case 'NEXT_DISCOVER': {
      if (state.stage !== 'discover') return state;
      const total = state.level.discoverConceptIds.length;
      if (state.level.discoverStyle === 'cards' && state.discoverIndex < total - 1) {
        return { ...state, discoverIndex: state.discoverIndex + 1 };
      }
      return startPlay(state, action.now);
    }

    case 'START_PLAY':
      return startPlay(state, action.now);

    case 'ANSWER': {
      if (state.stage !== 'play' && state.stage !== 'review') return state;
      const { itemId, correct, at } = action;
      const ev: ItemEvidence = { ...(state.evidence[itemId] ?? blankEvidence(itemId)) };
      if (state.stage === 'review') ev.triesInReview += 1;
      else {
        if (ev.triesInPlay === 0) ev.firstTryCorrect = correct;
        ev.triesInPlay += 1;
      }
      if (correct) ev.eventuallyCorrect = true;

      const firstTry =
        state.stage === 'play' && !(itemId in state.firstTry) ? { ...state.firstTry, [itemId]: correct } : state.firstTry;

      const next: LevelState = {
        ...state,
        counter: state.counter + 1,
        evidence: { ...state.evidence, [itemId]: ev },
        firstTry,
        consecutiveIncorrect: correct ? 0 : state.consecutiveIncorrect + 1,
        responseTimes: correct ? [...state.responseTimes, at - state.questionStartAt] : state.responseTimes,
        questionStartAt: correct ? at : state.questionStartAt,
        lastInteractionAt: at,
      };
      return applyFocus(next, at);
    }

    case 'IDLE_TICK': {
      if ((state.stage !== 'play' && state.stage !== 'review') || state.breakView !== null) return state;
      return applyFocus(state, action.now);
    }

    case 'TOUCH':
      return { ...state, lastInteractionAt: action.now, nudge: false };

    case 'FINISH_ACTIVITY': {
      if (state.stage === 'play') return { ...state, stage: 'understand' };
      if (state.stage === 'review') return withCoach({ ...state, stage: 'progress' }, 'levelComplete');
      return state;
    }

    case 'START_REVIEW_OR_PROGRESS': {
      if (state.stage !== 'understand') return state;
      if (missedItems(state).length === 0) {
        return withCoach({ ...state, stage: 'progress', pendingPlan: null }, 'levelComplete');
      }
      const input = reviewInput(state);
      return withCoach(
        {
          ...state,
          stage: 'review',
          plan: planAtBoundary(state, input),
          directorInput: input,
          pendingPlan: null,
          consecutiveIncorrect: 0,
          questionStartAt: action.now,
          lastInteractionAt: action.now,
        },
        'review',
      );
    }

    case 'PLAN_ARRIVED': {
      const input = action.input ?? state.directorInput;
      const valid = validatePlan(action.plan, input);
      if (!valid) return state;
      return { ...state, pendingPlan: { plan: valid, stage: input.stage } };
    }

    case 'OPEN_BREAK':
      return withCoach({ ...state, breakView: 'rest', restingLonger: false }, 'break');

    case 'KEEP_PLAYING':
      return { ...state, breakView: null, lastInteractionAt: action.now, questionStartAt: action.now };

    case 'KEEP_RESTING':
      return { ...state, restingLonger: true };

    case 'RESUME':
      return withCoach(
        {
          ...state,
          breakView: null,
          simplified: true,
          lastInteractionAt: action.now,
          questionStartAt: action.now,
          consecutiveIncorrect: 0,
        },
        'resume',
      );

    default:
      return state;
  }
}

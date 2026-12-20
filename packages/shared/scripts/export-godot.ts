/**
 * Writes the Godot game's generated data:
 *   game/data/content_pack.json      content for the game, validated here
 *   game/tests/vectors/*.json        golden vectors that the GDScript ports must reproduce
 * Run: npm run export:godot -w @fokus-quest/shared. The output is deterministic, so a second run changes nothing.
 * packages/shared/src/godotExport.test.ts fails when the committed files are stale.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { CATALOG_VERSION } from '../../../db/seed/rows';
import { BANNED_PREFIXES } from '../src/agents/safetyWords';
import {
  allowedActivities,
  allowedItems,
  orderedOptions,
  conceptById,
  stableHash,
} from '../src/agents/contentAgent';
import { chooseLine, companionCatalog, COMPANION_EVENTS, ADAPTATION_KINDS } from '../src/agents/companion';
import {
  constraintsFromState,
  decide,
  evaluate,
  initialFocusState,
  startLevel,
  type FocusSignals,
  type FocusState,
} from '../src/agents/focusAgent';
import {
  countBounds,
  directorInputFor,
  planDeterministic,
  validatePlan,
  type DirectorInput,
  type ItemStats,
} from '../src/agents/questDirector';
import { ALL_LEVELS, CONCEPTS, LEVELS } from '../src/data/content';
import { JOURNEYS, WORLDS } from '../src/data/worlds';
import { initLevel, levelReducer, objectiveResult, type LevelAction, type LevelState } from '../src/levelMachine';
import { completeLevel, defaultProgress, isLevelUnlocked, starsFor, worldDisplay } from '../src/progress';
import { evaluateObjective, type AttemptEvidence, type ItemEvidence, type ObjectiveRule } from '../src/rules/objectives';
import { contentPackSchema } from '../src/schemas';
import {
  backoffDelayMs,
  canonicalJson,
  legacyPayloadSchema,
  mergeServerSnapshot,
  sanitizeLegacyProgress,
  sha256Hex,
  syncStatus,
  type ServerSnapshot,
  type SyncSnapshot,
} from '../src/sync';
import type { LevelDef, Progress } from '../src/types';
import { journeyTotals, nextQuest, worldInfo } from '../src/worldState';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
export const PACK_PATH = 'game/data/content_pack.json';
export const VECTOR_DIR = 'game/tests/vectors';

const companionSchema = z.object({ version: z.number().int().positive(), locale: z.literal('en') }).loose();
const bannedPrefixesSchema = z.array(z.string().min(1)).min(1);

const text = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

/** Every file the exporter writes, as relative path to file text. */
export async function buildExports(): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  out[PACK_PATH] = text(buildPack());
  const vectors = await buildVectors();
  for (const [name, value] of Object.entries(vectors)) out[`${VECTOR_DIR}/${name}.json`] = text(value);
  return out;
}

function buildPack() {
  const core = contentPackSchema.parse({
    version: CATALOG_VERSION,
    journeys: JOURNEYS,
    worlds: WORLDS,
    concepts: CONCEPTS,
    levels: ALL_LEVELS,
  });
  companionSchema.parse(companionCatalog);
  const bannedPrefixes = bannedPrefixesSchema.parse([...BANNED_PREFIXES]);
  return { ...core, companion: companionCatalog, bannedPrefixes };
}

/* ------------------------------------------------------------------ */
/* Vectors                                                             */
/* ------------------------------------------------------------------ */

interface Case<I, O> {
  name: string;
  input: I;
  expected: O;
}

const prog = (over: Partial<Progress> = {}): Progress => ({ ...defaultProgress(), ...over });
const ids = (...n: number[]) => n.map((i) => `faith-village-${i}`);
const levelOf = (id: string): LevelDef => ALL_LEVELS.find((l) => l.id === id)!;

function hashVectors() {
  const samples = [
    '',
    'a',
    'solat',
    'syahadah',
    'solatzakat',
    'zakatsolat',
    'faith-village-6',
    'hwgeaqad', // wraps to -2147483648, so Math.abs gives 2147483648
    ...CONCEPTS.map((c) => c.id),
  ];
  const pairs = CONCEPTS.flatMap((a) => CONCEPTS.filter((b) => b.id !== a.id).map((b) => a.id + b.id));
  return [...new Set([...samples, ...pairs])].map((s) => ({ text: s, hash: stableHash(s) }));
}

function ev(itemId: string, f: boolean, e: boolean, p: number, r = 0): ItemEvidence {
  return { itemId, firstTryCorrect: f, eventuallyCorrect: e, triesInPlay: p, triesInReview: r };
}

function objectiveVectors(): Case<{ rule: ObjectiveRule; evidence: AttemptEvidence }, unknown>[] {
  const eventually: ObjectiveRule = { type: 'all_items_eventually_correct' };
  const ratio = (min: number): ObjectiveRule => ({ type: 'all_of', rules: [eventually, { type: 'min_first_try_ratio', min }] });
  const tries = (max: number): ObjectiveRule => ({ type: 'all_of', rules: [eventually, { type: 'max_tries_per_item', max }] });
  const three = (a: ItemEvidence[]): AttemptEvidence => ({ items: a });
  const rows: [string, ObjectiveRule, AttemptEvidence][] = [
    ['eventually, none', eventually, three([])],
    ['eventually, all', eventually, three([ev('solat', true, true, 1), ev('zakat', false, true, 2)])],
    ['eventually, one missing', eventually, three([ev('solat', true, true, 1), ev('zakat', false, false, 2)])],
    ['ratio 0.5 met', ratio(0.5), three([ev('a', true, true, 1), ev('b', false, true, 2)])],
    ['ratio 0.6 not met (reason has two decimals)', ratio(0.6), three([ev('a', true, true, 1), ev('b', false, true, 2)])],
    ['ratio 4/6 exactly', ratio(4 / 6), three([1, 2, 3, 4].map((i) => ev(`i${i}`, true, true, 1)).concat([ev('i5', false, true, 2), ev('i6', false, true, 2)]))],
    ['ratio none', ratio(0.5), three([])],
    ['max tries 3 met with 3 tries', tries(3), three([ev('a', false, true, 3)])],
    ['max tries 2 not met with 3 tries', tries(2), three([ev('a', false, true, 3), ev('b', true, true, 1)])],
    ['max tries, eventually correct in review only', tries(2), three([ev('a', false, true, 1, 1)])],
  ];
  return rows.map(([name, rule, evidence]) => ({ name, input: { rule, evidence }, expected: evaluateObjective(rule, evidence) }));
}

function rewardVectors() {
  const stars = [
    { objectiveMet: true, neededReview: false, noReviewStar: true },
    { objectiveMet: true, neededReview: true, noReviewStar: true },
    { objectiveMet: true, neededReview: false, noReviewStar: false },
    { objectiveMet: false, neededReview: false, noReviewStar: true },
    { objectiveMet: false, neededReview: true, noReviewStar: false },
  ].map((c) => ({
    name: `stars ${JSON.stringify(c)}`,
    input: c,
    expected: starsFor({ firstTryCorrect: 0, total: 0, objectiveMet: c.objectiveMet, neededReview: c.neededReview }, { noReviewStar: c.noReviewStar }),
  }));

  const complete = (
    name: string,
    p: Progress,
    levelId: string,
    result: { firstTryCorrect: number; total: number; objectiveMet: boolean; neededReview: boolean },
    sessionDone: number,
  ) => ({
    name,
    input: { progress: p, levelId, result, sessionLevelsDoneBefore: sessionDone },
    expected: completeLevel(p, levelOf(levelId), result, sessionDone, ALL_LEVELS, WORLDS),
  });
  const done = { firstTryCorrect: 5, total: 5, objectiveMet: true, neededReview: false };
  const some = { firstTryCorrect: 3, total: 5, objectiveMet: true, neededReview: true };
  const poor = { firstTryCorrect: 1, total: 5, objectiveMet: false, neededReview: true };
  return {
    stars,
    completeLevel: [
      complete('first level 1, perfect', prog(), 'faith-village-1', done, 0),
      complete('first level 1 reveals a world', prog(), 'faith-village-1', some, 2),
      complete('streak bonus capped at 15', prog({ completed: ids(1, 2, 3) }), 'faith-village-4', done, 5),
      complete('replay gives 5 XP and keeps best stars', prog({ xp: 40, stars: { 'faith-village-1': 3 }, completed: ids(1) }), 'faith-village-1', poor, 1),
      complete('level 6 board, perfect (no third star)', prog({ completed: ids(1, 2, 3, 4, 5) }), 'faith-village-6', done, 1),
      complete('level 8 board, three stars', prog({ completed: ids(1, 2, 3, 4, 5, 6, 7) }), 'faith-village-8', done, 0),
      complete('level 10 unlocks nothing after it', prog({ completed: ids(1, 2, 3, 4, 5, 6, 7, 8, 9) }), 'faith-village-10', some, 3),
    ],
  };
}

function worldVectors() {
  const progresses: [string, Progress][] = [
    ['fresh', prog()],
    ['level 1 done', prog({ completed: ids(1), stars: { 'faith-village-1': 2 } })],
    ['levels 1-5 done', prog({ completed: ids(1, 2, 3, 4, 5), stars: Object.fromEntries(ids(1, 2, 3, 4, 5).map((i) => [i, 2])) })],
    ['levels 1-6 done', prog({ completed: ids(1, 2, 3, 4, 5, 6), stars: Object.fromEntries(ids(1, 2, 3, 4, 5, 6).map((i) => [i, 3])) })],
    ['all ten done', prog({ completed: ids(1, 2, 3, 4, 5, 6, 7, 8, 9, 10), stars: Object.fromEntries(ids(1, 2, 3, 4, 5, 6, 7, 8, 9, 10).map((i) => [i, 3])) })],
    ['world revealed and pending', prog({ completed: ids(1), revealed: [WORLDS.find((w) => w.revealedBy)?.id ?? ''].filter(Boolean), pendingReveal: WORLDS.find((w) => w.revealedBy)?.id ?? null })],
  ];
  const rows = progresses.map(([name, p]) => ({
    name,
    input: { progress: p },
    expected: {
      display: Object.fromEntries(WORLDS.map((w) => [w.id, worldDisplay(w, p)])),
      info: Object.fromEntries(
        WORLDS.map((w) => {
          const i = worldInfo(w, p, ALL_LEVELS);
          return [w.id, { state: i.state, levelIds: i.levels.map((l) => l.id), done: i.done, stars: i.stars }];
        }),
      ),
      nextQuest: { A: nextQuest(p, 'A', ALL_LEVELS)?.id ?? null, B: nextQuest(p, 'B', ALL_LEVELS)?.id ?? null },
      totals: { all: journeyTotals(p, undefined, ALL_LEVELS), A: journeyTotals(p, 'A', ALL_LEVELS), B: journeyTotals(p, 'B', ALL_LEVELS) },
      unlocked: Object.fromEntries(ALL_LEVELS.map((l) => [l.id, isLevelUnlocked(p, l, ALL_LEVELS)])),
    },
  }));
  return rows;
}

function focusVectors() {
  const sig = (over: Partial<FocusSignals>): FocusSignals => ({
    responseTimesMs: [],
    consecutiveIncorrect: 0,
    msSinceLastInteraction: 0,
    currentActivity: 'quick-tap',
    ...over,
  });
  const evaluateCases = [
    ['calm', sig({})],
    ['two wrong', sig({ consecutiveIncorrect: 2 })],
    ['three wrong quick-tap', sig({ consecutiveIncorrect: 3 })],
    ['three wrong match-pair', sig({ consecutiveIncorrect: 3, currentActivity: 'match-pair' })],
    ['three wrong match-board switches to quick-tap', sig({ consecutiveIncorrect: 3, currentActivity: 'match-board' })],
    ['slow average on quick-tap', sig({ responseTimesMs: [13000, 14000, 12000] })],
    ['slow average ignored on match-board', sig({ responseTimesMs: [13000, 14000, 12000], currentActivity: 'match-board' })],
    ['idle nudge', sig({ msSinceLastInteraction: 20000 })],
    ['idle break', sig({ msSinceLastInteraction: 45000 })],
  ] as const;
  const fresh = startLevel(initialFocusState(), 'faith-village-1');
  const struggling: FocusState = { ...fresh, appliedKinds: ['simplify-choices'] };
  const decideCases: [string, FocusSignals, FocusState][] = [
    ['fresh, calm', sig({}), fresh],
    ['fresh, three wrong', sig({ consecutiveIncorrect: 3 }), fresh],
    ['already simplified, three wrong', sig({ consecutiveIncorrect: 3 }), struggling],
    ['board, three wrong', sig({ consecutiveIncorrect: 3, currentActivity: 'match-board' }), fresh],
    ['cap reached', sig({ consecutiveIncorrect: 3 }), { ...fresh, adaptationsThisLevel: 4 }],
  ];
  const states: [string, FocusState][] = [
    ['initial', initialFocusState()],
    ['fresh', fresh],
    ['simplified', struggling],
    ['struggling carry-over', startLevel({ ...fresh, appliedKinds: ['simplify-choices'], levelId: 'faith-village-1' }, 'faith-village-2')],
    ['hint and break', { ...fresh, appliedKinds: ['offer-hint', 'offer-break'] }],
  ];
  return {
    evaluate: evaluateCases.map(([name, input]) => ({ name, input, expected: evaluate(input) })),
    decide: decideCases.map(([name, signals, state]) => ({ name, input: { signals, state }, expected: decide(signals, state) })),
    startLevel: states.map(([name, state]) => ({ name, input: { state, levelId: 'faith-village-6' }, expected: startLevel(state, 'faith-village-6') })),
    constraintsFromState: states.map(([name, state]) => ({ name, input: { state }, expected: constraintsFromState(state) })),
  };
}

function directorVectors() {
  const noStats: ItemStats = {};
  const stats: ItemStats = {
    syahadah: { firstTryRate: 0, attempts: 2, lastCorrect: false },
    solat: { firstTryRate: 1, attempts: 1, lastCorrect: true },
    zakat: { firstTryRate: 0.5, attempts: 2, lastCorrect: true },
  };
  const calm = { maxOptions: 3 as const, hintsEnabled: false, breakOffered: false };
  const struggling = { ...calm, maxOptions: 2 as const, maxItemsNextRound: 4, nextActivityType: 'quick-tap' as const };
  const inputs: [string, DirectorInput][] = [];
  for (const l of ALL_LEVELS) {
    inputs.push([`${l.id} play, no stats`, directorInputFor(l.id, 'play', noStats, calm, 'demo')]);
  }
  inputs.push(['level 1 play, stats', directorInputFor('faith-village-1', 'play', stats, calm, 'demo')]);
  inputs.push(['level 1 review, stats', directorInputFor('faith-village-1', 'review', stats, calm, 'demo')]);
  inputs.push(['level 6 play, struggling', directorInputFor('faith-village-6', 'play', stats, struggling, 'demo')]);
  inputs.push(['level 2 play, struggling', directorInputFor('faith-village-2', 'play', stats, { ...struggling, nextActivityType: 'match-pair' }, 'demo')]);

  const l6 = directorInputFor('faith-village-6', 'play', noStats, calm, 'demo');
  const l1 = directorInputFor('faith-village-1', 'play', noStats, calm, 'demo');
  const plan = (activityType: string, itemIds: string[], optionCount = 3) => ({ activityType, itemIds, optionCount, reasonKey: 'all_items' });
  const validateCases: [string, unknown, DirectorInput][] = [
    ['board plan on board level', plan('match-board', ['syahadah', 'solat', 'zakat']), l6],
    ['board plan on legacy level', plan('match-board', ['syahadah', 'solat', 'zakat']), l1],
    ['quick-tap on board level', plan('quick-tap', ['syahadah', 'solat', 'zakat', 'puasa']), l6],
    ['three of five items', plan('quick-tap', ['solat', 'zakat', 'haji']), l1],
    ['two items below minimum', plan('quick-tap', ['solat', 'zakat']), l1],
    ['unknown item', plan('quick-tap', ['solat', 'zakat', 'nope']), l1],
    ['duplicate item', plan('quick-tap', ['solat', 'solat', 'zakat']), l1],
    ['extra field', { ...plan('quick-tap', ['solat', 'zakat', 'haji']), extra: 1 }, l1],
    ['sort on level without groups', plan('sort', ['solat', 'zakat', 'haji']), l1],
    ['source is replaced', { ...plan('match-pair', ['solat', 'zakat', 'haji']), source: 'deterministic' }, l1],
  ];
  return {
    directorInputFor: inputs.map(([name, input]) => ({ name, input: { levelId: input.levelId, stage: input.stage }, expected: input })),
    planDeterministic: inputs.map(([name, input]) => ({ name, input, expected: planDeterministic(input) })),
    countBounds: inputs.map(([name, input]) => ({ name, input, expected: countBounds(input) })),
    validatePlan: validateCases.map(([name, candidate, input]) => ({ name, input: { candidate, director: input }, expected: validatePlan(candidate, input) })),
  };
}

function companionVectors() {
  const rows: Case<unknown, unknown>[] = [];
  for (const event of COMPANION_EVENTS.filter((e) => e !== 'adapted')) {
    for (const seed of [0, 1, 2, 5, 17]) {
      const input = { event, facts: {}, locale: 'en' as const };
      rows.push({ name: `${event} seed ${seed}`, input: { input, seed }, expected: chooseLine(input, companionCatalog, seed) });
    }
  }
  for (const adaptation of ADAPTATION_KINDS) {
    for (const seed of [0, 3]) {
      const input = { event: 'adapted' as const, facts: { adaptation }, locale: 'en' as const };
      rows.push({ name: `adapted ${adaptation} seed ${seed}`, input: { input, seed }, expected: chooseLine(input, companionCatalog, seed) });
    }
  }
  const odd = { event: 'adapted' as const, facts: {}, locale: 'en' as const };
  rows.push({ name: 'adapted without kind', input: { input: odd, seed: 1 }, expected: chooseLine(odd, companionCatalog, 1) });
  rows.push({ name: 'negative seed', input: { input: { event: 'correct', facts: {}, locale: 'en' }, seed: -3 }, expected: chooseLine({ event: 'correct', facts: {}, locale: 'en' }, companionCatalog, -3) });
  return rows;
}

function policyVectors() {
  const rows = ALL_LEVELS.map((l) => ({
    name: l.id,
    input: { levelId: l.id },
    expected: {
      allowedActivities: allowedActivities(l.id),
      play: allowedItems(l.id, 'demo', 'play').map((c) => c.id),
      discover: allowedItems(l.id, 'demo', 'discover').map((c) => c.id),
      reviewedOnly: allowedItems(l.id, 'reviewed_only', 'play').map((c) => c.id),
    },
  }));
  rows.push({
    name: 'unknown level',
    input: { levelId: 'nope' },
    expected: { allowedActivities: allowedActivities('nope'), play: [], discover: [], reviewedOnly: [] },
  });
  const options = ['faith-village-1', 'faith-village-3', 'faith-village-5'].flatMap((id) => {
    const pool = allowedItems(id, 'demo', 'play');
    return pool.flatMap((t) =>
      [2, 3].map((n) => ({
        name: `${id} ${t.id} n=${n}`,
        input: { levelId: id, targetId: t.id, optionCount: n },
        expected: orderedOptions(conceptById(t.id), pool, n).map((c) => c.id),
      })),
    );
  });
  return { policy: rows, options };
}

interface Snap {
  stage: string;
  discoverIndex: number;
  plan: unknown;
  evidence: unknown;
  firstTry: unknown;
  consecutiveIncorrect: number;
  responseTimes: number[];
  counter: number;
  simplified: boolean;
  nudge: boolean;
  breakView: string | null;
  restingLonger: boolean;
  coachKey: string | null;
  coachKind: string | null;
  coachSeq: number;
  pendingPlan: unknown;
  adaptations: string[];
  constraints: unknown;
  focus: unknown;
  objective: unknown;
  /** Objective over answered Play items only: the rule the server applies (architecture 5, trap 7). */
  serverObjective: unknown;
}

function snapshot(s: LevelState): Snap {
  const answered: ItemEvidence[] = Object.values(s.evidence).filter((e) => e.triesInPlay > 0);
  const rule = s.level.objectiveRule ?? { type: 'all_items_eventually_correct' as const };
  return {
    stage: s.stage,
    discoverIndex: s.discoverIndex,
    plan: s.plan,
    evidence: Object.fromEntries(Object.entries(s.evidence).sort(([a], [b]) => (a < b ? -1 : 1))),
    firstTry: s.firstTry,
    consecutiveIncorrect: s.consecutiveIncorrect,
    responseTimes: s.responseTimes,
    counter: s.counter,
    simplified: s.simplified,
    nudge: s.nudge,
    breakView: s.breakView,
    restingLonger: s.restingLonger,
    coachKey: s.coach?.line.key ?? null,
    coachKind: s.coach?.kind ?? null,
    coachSeq: s.coachSeq,
    pendingPlan: s.pendingPlan,
    adaptations: s.adaptations.map((a) => a.kind),
    constraints: s.constraints,
    focus: s.focus,
    objective: objectiveResult(s),
    serverObjective: evaluateObjective(rule, { items: answered }),
  };
}

type Step = (s: LevelState) => LevelAction | null;

function script(name: string, levelId: string, steps: Step[], stats: ItemStats = {}) {
  let state = initLevel(levelOf(levelId), initialFocusState(), stats, 0);
  const initial = snapshot(state);
  const actions: { action: LevelAction; after: Snap }[] = [];
  for (const step of steps) {
    const action = step(state);
    if (!action) continue;
    state = levelReducer(state, action);
    actions.push({ action, after: snapshot(state) });
  }
  return { name, input: { levelId, stats, initial }, expected: actions };
}

function levelMachineVectors() {
  const t = (n: number) => n;
  const discoverAll = (levelId: string): Step[] => {
    const l = levelOf(levelId);
    const n = l.discoverStyle === 'cards' ? l.discoverConceptIds.length : 1;
    return Array.from({ length: n }, (_, i): Step => () => ({ type: 'NEXT_DISCOVER', now: t(1000 + i) }));
  };
  const answer = (correct: boolean, at: number, which = 0): Step => (s) => ({
    type: 'ANSWER',
    itemId: s.plan.itemIds[which % s.plan.itemIds.length]!,
    correct,
    at,
  });
  const answerItem = (itemId: string, correct: boolean, at: number): Step => () => ({ type: 'ANSWER', itemId, correct, at });
  const act = (a: LevelAction): Step => () => a;

  const l1Items = ['syahadah', 'solat', 'zakat', 'puasa', 'haji'];
  const perfect = (levelId: string, items: string[]): Step[] => [
    ...discoverAll(levelId),
    ...items.map((id, i) => answerItem(id, true, 3000 + 2000 * i)),
    act({ type: 'FINISH_ACTIVITY' }),
    act({ type: 'START_REVIEW_OR_PROGRESS', now: 30000 }),
  ];

  const struggle: Step[] = [
    ...discoverAll('faith-village-1'),
    answerItem('syahadah', false, 3000),
    answerItem('syahadah', false, 4000),
    answerItem('syahadah', false, 5000),
    answerItem('syahadah', true, 6000),
    answerItem('solat', true, 8000),
    answerItem('zakat', true, 9000),
    answerItem('puasa', true, 10000),
    answerItem('haji', true, 11000),
    act({ type: 'FINISH_ACTIVITY' }),
    act({ type: 'START_REVIEW_OR_PROGRESS', now: 12000 }),
    answerItem('syahadah', true, 14000),
    act({ type: 'FINISH_ACTIVITY' }),
  ];

  const iman = ['allah', 'malaikat', 'kitab', 'rasul', 'akhirat', 'qada'];
  const boardWrong: Step[] = [
    ...discoverAll('faith-village-6'),
    answerItem('syahadah', false, 5000),
    answerItem('syahadah', false, 70000),
    answerItem('syahadah', false, 150000),
    answerItem('syahadah', true, 160000),
    ...l1Items.slice(1).map((id, i) => answerItem(id, true, 200000 + 90000 * i)),
    act({ type: 'FINISH_ACTIVITY' }),
    act({ type: 'START_REVIEW_OR_PROGRESS', now: 600000 }),
  ];

  const boardSlow: Step[] = [
    ...discoverAll('faith-village-6'),
    ...l1Items.slice(0, 4).map((id, i) => answerItem(id, true, 40000 * (i + 1))),
  ];

  const threeOfFive: Step[] = [
    act({
      type: 'PLAN_ARRIVED',
      plan: { activityType: 'match-board', itemIds: ['solat', 'zakat', 'haji'], optionCount: 3, reasonKey: 'all_items' },
    }),
    ...discoverAll('faith-village-6'),
    answerItem('solat', true, 3000),
    answerItem('zakat', false, 4000),
    answerItem('zakat', true, 5000),
    answerItem('haji', true, 6000),
    act({ type: 'FINISH_ACTIVITY' }),
    act({ type: 'START_REVIEW_OR_PROGRESS', now: 7000 }),
  ];

  const tries: Step[] = [
    ...discoverAll('faith-village-8'),
    answerItem('solat', false, 3000),
    answerItem('solat', false, 4000),
    answerItem('solat', true, 5000),
    answerItem('syahadah', true, 6000),
    answerItem('zakat', true, 7000),
    act({ type: 'FINISH_ACTIVITY' }),
  ];

  const breaks: Step[] = [
    ...discoverAll('faith-village-2'),
    act({ type: 'IDLE_TICK', now: 21000 }),
    act({ type: 'TOUCH', now: 22000 }),
    act({ type: 'IDLE_TICK', now: 70000 }),
    act({ type: 'OPEN_BREAK', now: 71000 }),
    act({ type: 'KEEP_RESTING' }),
    act({ type: 'RESUME', now: 80000 }),
    answer(true, 83000),
    act({ type: 'KEEP_PLAYING', now: 84000 }),
  ];

  const latePlan: Step[] = [
    ...discoverAll('faith-village-1'),
    answer(true, 3000),
    act({
      type: 'PLAN_ARRIVED',
      plan: { activityType: 'match-pair', itemIds: ['solat', 'zakat', 'haji'], optionCount: 2, reasonKey: 'switch_for_variety' },
    }),
    act({ type: 'PLAN_ARRIVED', plan: { activityType: 'quick-tap', itemIds: ['nope'], optionCount: 3, reasonKey: 'all_items' } }),
    act({ type: 'START_PLAY', now: 4000 }),
  ];

  return [
    script('level 1 perfect', 'faith-village-1', perfect('faith-village-1', l1Items)),
    script('level 1 struggle, simplify, hint, switch, break and review', 'faith-village-1', struggle),
    script('level 3 perfect (cards, six items)', 'faith-village-3', perfect('faith-village-3', iman)),
    script('level 6 board, wrong tries, slow answers, no slow-average hint', 'faith-village-6', boardWrong),
    script('level 6 board, four slow correct answers give no hint', 'faith-village-6', boardSlow),
    script('level 6 board, plan of 3 of 5 items (server rule)', 'faith-village-6', threeOfFive),
    script('level 8 board, max tries 3 (2 wrong + 1 correct is 3 tries)', 'faith-village-8', tries),
    script('idle, nudge, break, resume', 'faith-village-2', breaks),
    script('late and invalid AI plans', 'faith-village-1', latePlan),
  ];
}

function syncVectors() {
  const snap = (over: Partial<ServerSnapshot>): ServerSnapshot => ({ playerId: 'p', asOfSeq: 1, xpTotal: 0, levels: [], worlds: [], ...over });
  const lv = (levelId: string, bestStars: number, completions: number) => ({ levelId, unlocked: true, bestStars, completions });
  const world = (worldId: string, state: 'playable' | 'preview' | 'hidden') => ({ worldId, state, pendingReveal: false });
  const clouded = WORLDS.find((w) => w.initial === 'clouded')!;
  const merges: [string, Progress, ServerSnapshot][] = [
    ['empty snapshot', prog(), snap({})],
    ['xp and stars take the maximum', prog({ xp: 30, stars: { 'faith-village-1': 3 } }), snap({ xpTotal: 50, levels: [lv('faith-village-1', 2, 1), lv('faith-village-2', 2, 1)] })],
    ['levels 6 to 10 kept with ALL_LEVELS', prog({ completed: ids(1, 2, 3, 4, 5) }), snap({ xpTotal: 300, levels: ALL_LEVELS.map((l) => lv(l.id, 2, 1)) })],
    ['unknown level dropped', prog(), snap({ levels: [lv('faith-village-99', 3, 1), lv('faith-village-1', 1, 1)] })],
    ['world revealed by snapshot', prog(), snap({ worlds: [world(clouded.id, 'preview')] })],
    ['hidden world not revealed', prog(), snap({ worlds: [world(clouded.id, 'hidden')] })],
    ['stars capped at 3', prog(), snap({ levels: [lv('faith-village-1', 9, 1)] })],
  ];
  const statuses: SyncSnapshot[] = [
    { queued: 0, rejected: 0, syncing: false, lastSyncOk: null },
    { queued: 0, rejected: 0, syncing: false, lastSyncOk: true },
    { queued: 2, rejected: 0, syncing: false, lastSyncOk: true },
    { queued: 0, rejected: 1, syncing: false, lastSyncOk: true },
    { queued: 0, rejected: 0, syncing: true, lastSyncOk: true },
    { queued: 0, rejected: 1, syncing: true, lastSyncOk: false },
    { queued: 0, rejected: 0, syncing: false, lastSyncOk: false },
  ];
  return {
    backoff: [0, 1, 2, 3, 4, 5, 8, 9, 10, 20, 21, 40, 1000].map((n) => ({ name: `failures ${n}`, input: { failures: n }, expected: backoffDelayMs(n) })),
    status: statuses.map((s) => ({ name: JSON.stringify(s), input: s, expected: syncStatus(s) })),
    merge: merges.map(([name, local, snapshotIn]) => ({ name, input: { local, snapshot: snapshotIn }, expected: mergeServerSnapshot(local, snapshotIn, ALL_LEVELS) })),
  };
}

async function legacyVectors() {
  const valid = { version: 1, xp: 120, stars: { 'faith-village-2': 2, 'faith-village-1': 3 }, completed: ['faith-village-2', 'faith-village-1'], revealed: [WORLDS.find((w) => w.revealedBy)?.id].filter(Boolean) };
  const raws: [string, unknown][] = [
    ['valid', valid],
    ['not an object', 'text'],
    ['null', null],
    ['wrong version', { ...valid, version: 2 }],
    ['unknown ids dropped', { ...valid, stars: { ...valid.stars, 'faith-village-6': 3, nope: 1 }, completed: [...valid.completed, 'faith-village-6'] }],
    ['bad numbers', { version: 1, xp: -1, stars: { 'faith-village-1': 4, 'faith-village-2': 1.5 }, completed: ['faith-village-1', 'faith-village-1', 7], revealed: [] }],
    ['xp over limit', { version: 1, xp: 2_000_000, stars: {}, completed: [], revealed: [] }],
    ['stars is an array', { version: 1, xp: 5, stars: ['x'], completed: [], revealed: [] }],
  ];
  const sanitize = [];
  for (const [name, raw] of raws) {
    const out = sanitizeLegacyProgress(raw);
    legacyPayloadSchema.parse(out);
    const canonical = canonicalJson(out);
    sanitize.push({ name, input: raw, expected: { payload: out, canonical, hash: await sha256Hex(canonical) } });
  }
  const canon: [string, unknown][] = [
    ['sorted keys', { b: 1, a: [3, { d: 1, c: 2 }] }],
    ['escapes', { s: 'quote " back \\ newline \n tab \t' }],
    ['unicode', { s: 'caf\u00e9 \u2603' }],
    ['numbers', { a: 0, b: -5, c: 1.5, d: 1e21 }],
    ['nested empty', { a: [], b: {}, c: null, d: true }],
  ];
  const canonical = [];
  for (const [name, value] of canon) {
    const textValue = canonicalJson(value);
    canonical.push({ name, input: value, expected: { canonical: textValue, hash: await sha256Hex(textValue) } });
  }
  return { sanitize, canonical, levelIds: LEVELS.map((l) => l.id) };
}

async function buildVectors(): Promise<Record<string, unknown>> {
  return {
    hash: hashVectors(),
    objectives: objectiveVectors(),
    rewards: rewardVectors(),
    world: worldVectors(),
    focus: focusVectors(),
    director: directorVectors(),
    companion: companionVectors(),
    policy: policyVectors(),
    level_machine: levelMachineVectors(),
    sync: syncVectors(),
    legacy: await legacyVectors(),
  };
}

async function main(): Promise<void> {
  const files = await buildExports();
  for (const [rel, body] of Object.entries(files)) {
    const abs = join(ROOT, rel);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, body);
    console.log(`wrote ${rel}`);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

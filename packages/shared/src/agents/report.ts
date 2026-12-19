import { CONCEPTS } from '../data/content';
import type { GameEvent } from '../schemas';

export const REPORT_DISCLAIMER =
  'This report summarises gameplay activity and is not a clinical, psychological or educational assessment.';

export type AnswerEvent = Extract<GameEvent, { type: 'answer' }>;
export type ReportAdaptationKind = Extract<GameEvent, { type: 'adaptation' }>['payload']['kind'];

/**
 * Input contract for `buildFacts`. The API replay supplies it.
 * - `events`: the session's game events (answers, adaptations, breaks).
 * - `completedAttemptLevels`: level ids of attempts that completed in this session, one entry per completed attempt.
 *   The game event schema does not carry level ids on completion, so the replay supplies them.
 * - `endedAt`: when absent, the latest `clientAt` among events is used as the end.
 */
export interface SessionEvents {
  startedAt: string;
  endedAt?: string;
  events: GameEvent[];
  completedAttemptLevels: string[];
}

export interface ReportFacts {
  levelsCompleted: number;
  firstTryCorrect: number;
  answers: number;
  breaksTaken: number;
  minutes: number;
  /** Approved concept titles only. */
  practised: string[];
  /** Approved concept titles only. */
  revisitNext: string[];
  adaptations: ReportAdaptationKind[];
}

const TITLE_BY_ID = new Map(CONCEPTS.map((c) => [c.id, c.title]));

/**
 * Builds report facts from recorded events. The event schema has no `correct` flag, so the caller
 * injects `grade`, which returns whether an answer event was correct (the API re-grades it).
 * First try = the first play-stage answer for each (attemptId, itemId).
 */
export function buildFacts(session: SessionEvents, grade: (answer: AnswerEvent) => boolean): ReportFacts {
  const { events } = session;
  let answers = 0;
  let breaksTaken = 0;
  let firstTryCorrect = 0;
  const seenFirstTry = new Set<string>();
  const practised: string[] = [];
  const revisitNext: string[] = [];
  const adaptations: ReportAdaptationKind[] = [];
  let latest = Date.parse(session.startedAt);

  const addUnique = (list: string[], v: string) => {
    if (!list.includes(v)) list.push(v);
  };

  for (const e of events) {
    const t = Date.parse(e.clientAt);
    if (Number.isFinite(t) && (!Number.isFinite(latest) || t > latest)) latest = t;
    if (e.type === 'answer') {
      answers += 1;
      const title = TITLE_BY_ID.get(e.payload.itemId);
      if (title) addUnique(practised, title);
      if (e.payload.stage === 'play') {
        const key = `${e.payload.attemptId}|${e.payload.itemId}`;
        if (!seenFirstTry.has(key)) {
          seenFirstTry.add(key);
          if (grade(e)) firstTryCorrect += 1;
          else if (title) addUnique(revisitNext, title);
        }
      }
    } else if (e.type === 'break_started') {
      breaksTaken += 1;
    } else if (e.type === 'adaptation') {
      if (!adaptations.includes(e.payload.kind)) adaptations.push(e.payload.kind);
    }
  }

  const start = Date.parse(session.startedAt);
  const end = session.endedAt ? Date.parse(session.endedAt) : latest;
  const minutes = Number.isFinite(start) && Number.isFinite(end) ? Math.max(0, Math.round((end - start) / 60000)) : 0;

  return {
    levelsCompleted: new Set(session.completedAttemptLevels).size,
    firstTryCorrect,
    answers,
    breaksTaken,
    minutes,
    practised,
    revisitNext,
    adaptations,
  };
}

export const REPORT_BANNED_TERMS: readonly string[] = [
  'adhd',
  'diagnos',
  'disorder',
  'deficit',
  'symptom',
  'therap',
  'treat',
  'clinical',
  'psycholog',
  'medic',
  'intelligen',
  'smart',
  'gifted',
  'slow',
  'lazy',
  'behind',
  'weak',
  'poor',
  'struggl',
  'will improve',
  'improvement',
  'predict',
  'assess',
  'iq',
  'normal',
  'abnormal',
];

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function joinTitles(titles: string[]): string {
  const t = titles.slice(0, 2);
  return t.length === 2 ? `${t[0]} and ${t[1]}` : (t[0] ?? '');
}

/** Deterministic, factual introduction. At most two sentences and 220 characters. */
export function templateIntro(facts: ReportFacts): string {
  let first: string;
  if (facts.levelsCompleted === 0 && facts.answers === 0) {
    return "Today's session was a short one, so there is not much to show yet.";
  }
  const time = `in about ${plural(facts.minutes, 'minute', 'minutes')}`;
  if (facts.levelsCompleted > 0) {
    first = `Today the player finished ${plural(facts.levelsCompleted, 'level', 'levels')} and gave ${plural(facts.answers, 'answer', 'answers')} ${time}.`;
  } else {
    first = `Today the player gave ${plural(facts.answers, 'answer', 'answers')} ${time}.`;
  }
  if (facts.practised.length === 0) return first;
  return `${first} They practised ${joinTitles(facts.practised)}.`;
}

const ALLOWED_CAPS = new Set(['Today', 'This', 'The', 'Your', 'In', 'We', 'They', 'Pipit', 'Fokus', 'Quest']);
const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const URL_OR_EMAIL = /https?:|www\.|\S+@\S+|\b[a-z0-9-]+\.(com|org|net|io|my|dev|app)\b/i;
const MARKUP = /[<>{}[\]`*_#|\\~^]/;
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f]/;

function hasBannedTerm(text: string): boolean {
  const lower = text.toLowerCase();
  return REPORT_BANNED_TERMS.some((term) => {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
    return new RegExp(`(^|[^a-z])${escaped}`).test(lower);
  });
}

/** Returns the cleaned introduction, or null when it breaks any report rule. */
export function validateIntro(raw: unknown, facts: ReportFacts): string | null {
  if (typeof raw !== 'string') return null;
  const text = raw.trim();
  if (text.length === 0 || text.length > 220) return null;
  if (CONTROL.test(text) || ARABIC.test(text) || URL_OR_EMAIL.test(text) || MARKUP.test(text)) return null;
  if (text.includes('?')) return null;
  if (hasBannedTerm(text)) return null;

  const sentences = text.split(/(?<=[.!])\s+/).filter((s) => s.trim().length > 0);
  if (sentences.length === 0 || sentences.length > 2) return null;

  const allowedNumbers = new Set([
    facts.levelsCompleted,
    facts.firstTryCorrect,
    facts.answers,
    facts.breaksTaken,
    facts.minutes,
  ]);
  for (const m of text.match(/\d+/g) ?? []) {
    if (!allowedNumbers.has(Number(m))) return null;
  }

  const titleWords = new Set(
    [...facts.practised, ...facts.revisitNext].flatMap((t) => t.split(/\s+/)).filter((w) => w.length > 0),
  );
  for (const sentence of sentences) {
    const words = sentence.match(/[A-Za-z][A-Za-z'’-]*/g) ?? [];
    for (let i = 1; i < words.length; i += 1) {
      const w = words[i].replace(/['’]s$/, '');
      if (!/^[A-Z]/.test(w)) continue;
      if (ALLOWED_CAPS.has(w) || titleWords.has(w)) continue;
      return null;
    }
  }
  return text;
}

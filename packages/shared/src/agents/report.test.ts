import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../schemas';
import {
  REPORT_BANNED_TERMS,
  REPORT_DISCLAIMER,
  buildFacts,
  templateIntro,
  validateIntro,
  type AnswerEvent,
  type ReportFacts,
} from './report';

const SESSION = '00000000-0000-4000-8000-000000000001';
const ATTEMPT = '00000000-0000-4000-8000-0000000000a1';
let n = 0;
const base = (minute: number) => ({
  eventId: `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
  seq: n,
  clientAt: new Date(Date.UTC(2025, 0, 1, 10, minute)).toISOString(),
  sessionId: SESSION,
});
const answer = (itemId: string, stage: 'play' | 'review', minute: number): GameEvent => ({
  ...base(minute),
  type: 'answer',
  payload: { attemptId: ATTEMPT, itemId, stage, activityType: 'quick-tap', chosenItemId: itemId, responseMs: 900 },
});

const facts: ReportFacts = {
  levelsCompleted: 2,
  firstTryCorrect: 3,
  answers: 7,
  breaksTaken: 1,
  minutes: 5,
  practised: ['Solat', 'Beriman kepada Allah'],
  revisitNext: ['Zakat'],
  adaptations: ['offer-hint'],
};

describe('buildFacts', () => {
  it('derives facts from events and the injected grader', () => {
    const events: GameEvent[] = [
      answer('solat', 'play', 1),
      answer('zakat', 'play', 2),
      answer('zakat', 'play', 2), // not a first try
      answer('zakat', 'review', 3),
      answer('unknown-id', 'play', 3),
      { ...base(3), type: 'adaptation', payload: { attemptId: ATTEMPT, kind: 'offer-hint', signal: {}, reasonKey: 'x' } },
      { ...base(4), type: 'adaptation', payload: { attemptId: ATTEMPT, kind: 'offer-hint', signal: {}, reasonKey: 'x' } },
      { ...base(4), type: 'break_started', payload: { trigger: 'player' } },
    ];
    const grade = (a: AnswerEvent) => a.payload.itemId === 'solat';
    const result = buildFacts(
      {
        startedAt: new Date(Date.UTC(2025, 0, 1, 10, 0)).toISOString(),
        events,
        completedAttemptLevels: ['faith-village-1', 'faith-village-1', 'faith-village-2'],
      },
      grade,
    );
    expect(result).toEqual({
      levelsCompleted: 2,
      firstTryCorrect: 1,
      answers: 5,
      breaksTaken: 1,
      minutes: 4,
      practised: ['Solat', 'Zakat'],
      revisitNext: ['Zakat'],
      adaptations: ['offer-hint'],
    });
  });

  it('never returns negative minutes', () => {
    const r = buildFacts(
      { startedAt: '2025-01-01T10:10:00.000Z', endedAt: '2025-01-01T10:00:00.000Z', events: [], completedAttemptLevels: [] },
      () => true,
    );
    expect(r.minutes).toBe(0);
  });
});

describe('templateIntro', () => {
  it('is within limits and passes validateIntro', () => {
    for (const f of [
      facts,
      { ...facts, levelsCompleted: 1, minutes: 1, answers: 1, practised: [], revisitNext: [] },
      { ...facts, levelsCompleted: 0 },
      { ...facts, levelsCompleted: 0, answers: 0, practised: [], revisitNext: [] },
    ]) {
      const t = templateIntro(f);
      expect(t.length).toBeLessThanOrEqual(220);
      expect(validateIntro(t, f)).toBe(t);
    }
  });
});

describe('validateIntro', () => {
  it('accepts a plain valid intro', () => {
    expect(validateIntro('  Today the player finished 2 levels. They practised Solat.  ', facts)).toBe(
      'Today the player finished 2 levels. They practised Solat.',
    );
  });

  it.each([
    ['banned term', 'Today the player was lazy.'],
    ['banned phrase', 'Today the player will improve.'],
    ['unknown number', 'Today the player finished 9 levels.'],
    ['unknown capitalised name', 'Today the player met Zebra.'],
    ['question', 'Did the player enjoy it?'],
    ['arabic', 'Today the player saw \u0627\u0644\u0644\u0647.'],
    ['url', 'Today see www.example.com now.'],
    ['markup', 'Today the <b>player</b> finished 2 levels.'],
    ['three sentences', 'Today was fun. They played. They smiled.'],
    ['too long', `Today ${'the player played '.repeat(14)}.`],
  ])('rejects %s', (_name, text) => {
    expect(validateIntro(text, facts)).toBeNull();
  });

  it('rejects non-strings and empty text', () => {
    expect(validateIntro(42, facts)).toBeNull();
    expect(validateIntro('   ', facts)).toBeNull();
  });
});

describe('constants', () => {
  it('exports the disclaimer and banned list', () => {
    expect(REPORT_DISCLAIMER).toContain('not a clinical');
    expect(REPORT_BANNED_TERMS).toContain('adhd');
  });
});

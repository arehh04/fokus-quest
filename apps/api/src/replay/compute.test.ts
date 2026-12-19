import { LEVELS, type LevelDef } from '@fokus-quest/shared';
import { describe, expect, it } from 'vitest';
import { computeAttemptOutcome, gradeAnswer, type AnswerPayload } from './compute';

const level = (id: string): LevelDef => LEVELS.find((l) => l.id === id)!;
const FV1 = level('faith-village-1');
const FV2 = level('faith-village-2');
const FV5 = level('faith-village-5');

const tap = (itemId: string, chosen: string, stage: 'play' | 'review' = 'play', responseMs = 1000): AnswerPayload => ({
  itemId,
  stage,
  activityType: 'quick-tap',
  chosenItemId: chosen,
  responseMs,
});
const perfect = (l: LevelDef, responseMs = 1000) => l.playConceptIds.map((id) => tap(id, id, 'play', responseMs));
const base = { priorBestStars: 0, alreadyCompleted: false, sessionLevelsCompletedBefore: 0 };

describe('gradeAnswer', () => {
  it('grades quick-tap and match-pair by item id', () => {
    expect(gradeAnswer(tap('solat', 'solat'))).toBe(true);
    expect(gradeAnswer(tap('solat', 'zakat'))).toBe(false);
    expect(gradeAnswer({ itemId: 'solat', stage: 'play', activityType: 'match-pair', chosenItemId: 'solat' })).toBe(true);
    expect(gradeAnswer({ itemId: 'solat', stage: 'play', activityType: 'match-pair', chosenItemId: 'haji' })).toBe(false);
  });

  it('grades sort by the item group and accepts both key spellings', () => {
    const sort = (itemId: string, chosenGroupKey?: string): AnswerPayload => ({
      itemId,
      stage: 'play',
      activityType: 'sort',
      chosenGroupKey,
    });
    expect(gradeAnswer(sort('solat', 'rukun-islam'))).toBe(true);
    expect(gradeAnswer(sort('solat', 'rukun_islam'))).toBe(true);
    expect(gradeAnswer(sort('kitab', 'rukun_iman'))).toBe(true);
    expect(gradeAnswer(sort('kitab', 'rukun-islam'))).toBe(false);
    expect(gradeAnswer(sort('kitab'))).toBe(false);
  });
});

describe('computeAttemptOutcome', () => {
  it('FV-1 perfect play earns 2 stars and 45 XP', () => {
    const o = computeAttemptOutcome({ ...base, level: FV1, answers: perfect(FV1) });
    expect(o).toMatchObject({
      starsEarned: 2,
      bestStars: 2,
      xpGained: 45,
      objectiveMet: true,
      neededReview: false,
      firstTryCorrect: 5,
      totalItems: 5,
      firstCompletion: true,
      unlockedNextLevelId: 'faith-village-2',
    });
  });

  it('FV-2 perfect play earns 3 stars', () => {
    const o = computeAttemptOutcome({ ...base, level: FV2, answers: perfect(FV2) });
    expect(o.starsEarned).toBe(3);
  });

  it('FV-2 needing a retry and Review loses the no-review star but keeps the objective star', () => {
    const answers = [tap('syahadah', 'solat'), tap('syahadah', 'syahadah'), ...perfect(FV2).slice(1)];
    const o = computeAttemptOutcome({ ...base, level: FV2, answers });
    expect(o.neededReview).toBe(true);
    expect(o.objectiveMet).toBe(true);
    expect(o.starsEarned).toBe(2);
  });

  it('does not meet the objective when an item is never answered correctly', () => {
    const answers = perfect(FV1).map((a) => (a.itemId === 'haji' ? tap('haji', 'solat') : a));
    const o = computeAttemptOutcome({ ...base, level: FV1, answers });
    expect(o.objectiveMet).toBe(false);
    expect(o.starsEarned).toBe(1);
  });

  it('counts a review-stage correct answer as eventually correct', () => {
    const answers = [...perfect(FV1).slice(0, 4), tap('haji', 'solat'), tap('haji', 'haji', 'review')];
    const o = computeAttemptOutcome({ ...base, level: FV1, answers });
    expect(o).toMatchObject({ objectiveMet: true, neededReview: true, firstTryCorrect: 4, starsEarned: 2 });
  });

  it('keeps the best stars when a later attempt earns fewer', () => {
    const o = computeAttemptOutcome({
      ...base,
      level: FV2,
      answers: perfect(FV2).map((a) => tap(a.itemId, 'zakat')),
      priorBestStars: 3,
      alreadyCompleted: true,
    });
    expect(o.starsEarned).toBeLessThan(3);
    expect(o.bestStars).toBe(3);
  });

  it('awards 20 + 5 per first-try item + capped session bonus on first completion, and 5 on replay', () => {
    const first = computeAttemptOutcome({ ...base, level: FV1, answers: perfect(FV1), sessionLevelsCompletedBefore: 2 });
    expect(first.xpGained).toBe(20 + 25 + 10);
    expect(first.streakBonus).toBe(10);
    const capped = computeAttemptOutcome({ ...base, level: FV1, answers: perfect(FV1), sessionLevelsCompletedBefore: 9 });
    expect(capped.streakBonus).toBe(15);
    const replay = computeAttemptOutcome({
      ...base,
      level: FV1,
      answers: perfect(FV1),
      alreadyCompleted: true,
      sessionLevelsCompletedBefore: 2,
    });
    expect(replay).toMatchObject({ xpGained: 5, streakBonus: 0, firstCompletion: false, unlockedNextLevelId: null });
  });

  it('ignores response time', () => {
    const fast = computeAttemptOutcome({ ...base, level: FV1, answers: perfect(FV1, 1) });
    const slow = computeAttemptOutcome({ ...base, level: FV1, answers: perfect(FV1, 600000) });
    expect(slow).toEqual(fast);
  });

  it('ignores client-supplied reward and correctness fields', () => {
    const forged = perfect(FV1).map((a) => ({ ...a, correct: true, stars: 3, xp: 9999 }) as AnswerPayload);
    const wrong = FV1.playConceptIds.map((id) => ({ ...tap(id, 'zakat'), correct: true, stars: 3, xp: 9999 }) as AnswerPayload);
    expect(computeAttemptOutcome({ ...base, level: FV1, answers: forged })).toEqual(
      computeAttemptOutcome({ ...base, level: FV1, answers: perfect(FV1) }),
    );
    const o = computeAttemptOutcome({ ...base, level: FV1, answers: wrong });
    expect(o.firstTryCorrect).toBe(FV1.playConceptIds.includes('zakat') ? 1 : 0);
    expect(o.xpGained).toBeLessThan(45);
  });

  it('grades a sort level and reveals the world on first completion of FV-5', () => {
    const answers: AnswerPayload[] = FV5.playConceptIds.map((id) => ({
      itemId: id,
      stage: 'play',
      activityType: 'sort',
      chosenGroupKey: ['syahadah', 'solat', 'puasa'].includes(id) ? 'rukun_islam' : 'rukun-iman',
    }));
    const o = computeAttemptOutcome({ ...base, level: FV5, answers });
    expect(o.firstTryCorrect).toBe(6);
    expect(o.objectiveMet).toBe(true);
    expect(o.revealWorldId).toBe('prayer-garden');
    expect(o.itemStats).toHaveLength(6);
  });
});

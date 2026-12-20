import { describe, expect, it } from 'vitest';
import { ALL_LEVELS, CONCEPTS, LEVELS, MATCH_LEVELS } from './data/content';
import { BANNED_PREFIXES } from './agents/safetyWords';
import { initLevel, levelReducer } from './levelMachine';
import { evaluateObjective } from './rules/objectives';
import { journeyTotals, nextQuest, worldInfo } from './worldState';
import { WORLDS } from './data/worlds';
import { coachMessage } from './agents/coachAgent';
import { orderedOptions, selectReview, validateContentPack, levelsForWorld } from './agents/contentAgent';
import { evaluate, initialFocusState, THRESHOLDS } from './agents/focusAgent';
import { objectiveRuleSchema } from './rules/objectives';
import {
  STORAGE_KEY,
  completeLevel,
  defaultProgress,
  isLevelUnlocked,
  loadProgress,
  saveProgress,
  starsFor,
  worldDisplay,
} from './progress';

const fakeStorage = () => {
  const data: Record<string, string> = {};
  return {
    data,
    getItem: (k: string) => data[k] ?? null,
    setItem: (k: string, v: string) => void (data[k] = v),
    removeItem: (k: string) => void delete data[k],
  };
};

const L1 = LEVELS[0];
const L5 = LEVELS[4];
const good = { firstTryCorrect: 5, total: 5, objectiveMet: true, neededReview: false };

describe('content pack integrity', () => {
  it('has source metadata and a pending-review status on every card, and no Arabic script', () => {
    expect(validateContentPack(CONCEPTS)).toEqual([]);
  });

  it('flags a card that lacks a source', () => {
    const bad = { ...CONCEPTS[0], source: { label: '', verification: 'unverified' as const, note: '' } };
    expect(validateContentPack([bad]).length).toBeGreaterThan(0);
  });

  it('flags Arabic script, which needs an approved source', () => {
    const bad = { ...CONCEPTS[0], text: 'test \u0627\u0644\u0644\u0647' };
    expect(validateContentPack([bad]).some((i) => i.includes('Arabic'))).toBe(true);
  });

  it('keeps Faith Village at five ordered levels', () => {
    expect(levelsForWorld('faith-village').map((l) => l.order)).toEqual([1, 2, 3, 4, 5]);
  });

  it('builds stable options that always include the answer', () => {
    const pool = CONCEPTS.slice(0, 5);
    const a = orderedOptions(pool[0], pool, 4).map((c) => c.id);
    const b = orderedOptions(pool[0], pool, 4).map((c) => c.id);
    expect(a).toEqual(b);
    expect(a).toContain(pool[0].id);
    expect(orderedOptions(pool[0], pool, 2)).toHaveLength(2);
  });

  it('selects only concepts answered wrongly on the first try for review', () => {
    expect(selectReview(L1, { syahadah: true, solat: false, zakat: false }).map((c) => c.id)).toEqual([
      'solat',
      'zakat',
    ]);
  });
});

describe('progression rules', () => {
  it('awards XP and stars, unlocks the next level, and never removes anything', () => {
    const out = completeLevel(defaultProgress(), L1, good, 0, LEVELS, WORLDS);
    expect(out.xpGained).toBe(45);
    expect(out.starsEarned).toBe(2); // level 1 has no no-Review star
    expect(out.unlockedLevelId).toBe('faith-village-2');
    expect(out.progress.completed).toContain('faith-village-1');

    const replay = completeLevel(
      out.progress,
      L1,
      { ...good, firstTryCorrect: 0, neededReview: true },
      1,
      LEVELS,
      WORLDS,
    );
    expect(replay.progress.xp).toBeGreaterThanOrEqual(out.progress.xp);
    expect(replay.progress.stars['faith-village-1']).toBe(2);
    expect(replay.progress.completed).toEqual(out.progress.completed);
  });

  it('gives stars for finishing and meeting the objective, not for speed', () => {
    const L2 = LEVELS[1]; // noReviewStar enabled
    expect(starsFor({ ...good, neededReview: true }, L2)).toBe(2);
    expect(starsFor(good, L2)).toBe(3);
    expect(starsFor(good, L1)).toBe(2);
    expect(starsFor({ ...good, objectiveMet: false }, L2)).toBe(1);
  });

  it('gives the third star only when the objective is met, the level enables it and no Review was needed', () => {
    const out = completeLevel(defaultProgress(), LEVELS[1], good, 0, LEVELS, WORLDS);
    expect(out.starsEarned).toBe(3);
  });

  it('labels every Faith Village objective as provisional and parses its rule', () => {
    for (const l of LEVELS) {
      expect(l.objectiveProvisional).toBe(true);
      expect(objectiveRuleSchema.safeParse(l.objectiveRule).success).toBe(true);
      expect(l.minItems).toBeLessThanOrEqual(l.maxItems!);
    }
  });

  it('adds a capped session bonus', () => {
    const out = completeLevel(defaultProgress(), L1, good, 5, LEVELS, WORLDS);
    expect(out.streakBonus).toBe(15);
  });

  it('unlocks levels in order within a world', () => {
    const p = defaultProgress();
    expect(isLevelUnlocked(p, LEVELS[0], LEVELS)).toBe(true);
    expect(isLevelUnlocked(p, LEVELS[1], LEVELS)).toBe(false);
    const done = completeLevel(p, LEVELS[0], good, 0, LEVELS, WORLDS).progress;
    expect(isLevelUnlocked(done, LEVELS[1], LEVELS)).toBe(true);
  });

  it('reveals Prayer Garden only after the Faith Village milestone, and only once', () => {
    const early = completeLevel(defaultProgress(), L1, good, 0, LEVELS, WORLDS);
    expect(early.revealWorldId).toBeNull();
    const final = completeLevel(defaultProgress(), L5, good, 0, LEVELS, WORLDS);
    expect(final.revealWorldId).toBe('prayer-garden');
    expect(final.progress.pendingReveal).toBe('prayer-garden');
    const again = completeLevel(final.progress, L5, good, 1, LEVELS, WORLDS);
    expect(again.revealWorldId).toBeNull();
  });

  it('shows worlds as clouded, then preview once revealed, and keeps Faith Village playable', () => {
    const prayer = WORLDS.find((w) => w.id === 'prayer-garden')!;
    const letter = WORLDS.find((w) => w.id === 'letter-island')!;
    const faith = WORLDS.find((w) => w.id === 'faith-village')!;
    const p = defaultProgress();
    expect(worldDisplay(prayer, p)).toBe('clouded');
    expect(worldDisplay(letter, p)).toBe('preview');
    expect(worldDisplay(faith, p)).toBe('playable');
    const revealed = completeLevel(p, L5, good, 0, LEVELS, WORLDS).progress;
    expect(worldDisplay(prayer, revealed)).toBe('clouded');
    expect(worldDisplay(prayer, { ...revealed, pendingReveal: null })).toBe('preview');
  });

  it('has eleven worlds in two journeys', () => {
    expect(WORLDS).toHaveLength(11);
    expect(WORLDS.filter((w) => w.journey === 'A')).toHaveLength(6);
    expect(WORLDS.filter((w) => w.journey === 'B')).toHaveLength(5);
  });
});

describe('local persistence', () => {
  it('round-trips progress', () => {
    const s = fakeStorage();
    const out = completeLevel(defaultProgress(), L1, good, 0, LEVELS, WORLDS).progress;
    saveProgress(out, s);
    expect(loadProgress(s)).toEqual(out);
  });

  it('falls back to a fresh start for malformed or foreign data', () => {
    const s = fakeStorage();
    s.setItem(STORAGE_KEY, '{not json');
    expect(loadProgress(s)).toEqual(defaultProgress());
    s.setItem(STORAGE_KEY, JSON.stringify({ version: 99, xp: 5 }));
    expect(loadProgress(s)).toEqual(defaultProgress());
  });
});

describe('Focus Agent', () => {
  const base = {
    responseTimesMs: [] as number[],
    consecutiveIncorrect: 0,
    msSinceLastInteraction: 0,
    currentActivity: 'quick-tap' as const,
  };
  const kinds = (s: Partial<typeof base>) => evaluate({ ...base, ...s }).map((a) => a.kind);

  it('does nothing when play is going smoothly', () => {
    expect(kinds({})).toEqual([]);
  });

  it('simplifies choices and offers hints after two answers in a row needed another try', () => {
    expect(kinds({ consecutiveIncorrect: THRESHOLDS.simplifyAfterIncorrect })).toEqual([
      'simplify-choices',
      'offer-hint',
    ]);
  });

  it('switches activity and offers a break after three', () => {
    const k = kinds({ consecutiveIncorrect: 3 });
    expect(k).toContain('switch-activity');
    expect(k).toContain('offer-break');
  });

  it('offers hints when recent answers were slow', () => {
    expect(kinds({ responseTimesMs: [13000, 14000, 15000] })).toEqual(['offer-hint']);
  });

  it('nudges gently, then offers a break, when idle', () => {
    expect(kinds({ msSinceLastInteraction: THRESHOLDS.nudgeIdleMs })).toEqual(['gentle-nudge']);
    expect(kinds({ msSinceLastInteraction: THRESHOLDS.breakIdleMs })).toEqual(['offer-break']);
  });

  it('never uses diagnostic or judging language', () => {
    const all = evaluate({
      responseTimesMs: [20000, 20000, 20000],
      consecutiveIncorrect: 4,
      msSinceLastInteraction: 60000,
      currentActivity: 'match-pair',
    });
    const text = all
      .map((a) => a.reason)
      .join(' ')
      .toLowerCase();
    for (const bad of ['adhd', 'distract', 'attention', 'disorder', 'diagnos', 'fail', 'wrong']) {
      expect(text).not.toContain(bad);
    }
  });
});

describe('Coach Agent', () => {
  it('is deterministic and positive', () => {
    expect(coachMessage('tryAgain', 3)).toBe(coachMessage('tryAgain', 3));
    for (const e of [
      'correct',
      'tryAgain',
      'levelComplete',
      'nudge',
      'simplified',
      'break',
      'resume',
      'review',
    ] as const) {
      for (let i = 0; i < 4; i++)
        expect(coachMessage(e, i).toLowerCase()).not.toMatch(/wrong|fail|bad|stupid|lazy|adhd/);
    }
  });
});

describe('level lists and world state with board levels', () => {
  const doneIds = (n: number) => LEVELS.concat(MATCH_LEVELS).slice(0, n).map((l) => l.id);
  const prog = (n: number) => ({ ...defaultProgress(), completed: doneIds(n) });
  const village = WORLDS.find((w) => w.id === 'faith-village')!;

  it('has five legacy levels and ten in ALL_LEVELS, orders linear', () => {
    expect(LEVELS).toHaveLength(5);
    expect(ALL_LEVELS).toHaveLength(10);
    expect(ALL_LEVELS.map((l) => l.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    for (const l of MATCH_LEVELS) {
      expect(l.worldId).toBe('faith-village');
      expect(l.board).toBeDefined();
      expect(l.playConceptIds.every((id) => CONCEPTS.some((c) => c.id === id))).toBe(true);
    }
    expect(validateContentPack(CONCEPTS)).toEqual([]);
  });

  it('keeps default worldInfo, nextQuest and journeyTotals on the five legacy levels', () => {
    expect(worldInfo(village, prog(5)).state).toBe('completed');
    expect(worldInfo(village, prog(5)).levels).toHaveLength(5);
    expect(nextQuest(prog(5), 'A')).toBeUndefined();
    expect(journeyTotals(prog(5), 'A').total).toBe(5);
  });

  it('sees all ten levels when given ALL_LEVELS', () => {
    expect(worldInfo(village, prog(5), ALL_LEVELS)).toMatchObject({ state: 'in-progress', done: 5 });
    expect(journeyTotals(prog(5), 'A', ALL_LEVELS)).toMatchObject({ total: 10, maxStars: 30 });
    expect(nextQuest(prog(5), 'A', ALL_LEVELS)?.id).toBe('faith-village-6');
  });

  it('levels 1 to 6 done gives faith-village-7 with ALL_LEVELS', () => {
    expect(nextQuest(prog(6), 'A', ALL_LEVELS)?.id).toBe('faith-village-7');
    expect(nextQuest(prog(10), 'A', ALL_LEVELS)).toBeUndefined();
  });

  it('counts tries as every Play answer: 2 incorrect + 1 correct is triesInPlay 3 (AC-2)', () => {
    const level = ALL_LEVELS.find((l) => l.id === 'faith-village-8')!;
    let s = initLevel(level, initialFocusState(), {}, 0);
    s = levelReducer(s, { type: 'START_PLAY', now: 0 });
    s = levelReducer(s, { type: 'ANSWER', itemId: 'solat', correct: false, at: 1000 });
    s = levelReducer(s, { type: 'ANSWER', itemId: 'solat', correct: false, at: 2000 });
    s = levelReducer(s, { type: 'ANSWER', itemId: 'solat', correct: true, at: 3000 });
    expect(s.evidence.solat?.triesInPlay).toBe(3);
    const ev = { items: [s.evidence.solat!] };
    expect(evaluateObjective({ type: 'max_tries_per_item', max: 3 }, ev).met).toBe(true);
    expect(evaluateObjective({ type: 'max_tries_per_item', max: 2 }, ev).met).toBe(false);
  });

  it('exports the banned prefixes that the API filter uses', () => {
    expect(BANNED_PREFIXES).toContain('faith');
    expect(BANNED_PREFIXES).toContain('slow');
    expect(new Set(BANNED_PREFIXES).size).toBe(BANNED_PREFIXES.length);
  });
});

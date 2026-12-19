import { describe, expect, it } from 'vitest';
import {
  ADAPTATION_KINDS,
  COMPANION_EVENTS,
  chooseLine,
  companionCatalog,
  validateCatalog,
  type CompanionCatalog,
  type CompanionEvent,
} from './companion';
import { coachMessage } from './coachAgent';

const input = (event: CompanionEvent, facts = {}) => ({ event, facts, locale: 'en' as const });

describe('companion catalog', () => {
  it('has lines for every event and adaptation kind', () => {
    for (const e of COMPANION_EVENTS) expect(companionCatalog.lines[e].length).toBeGreaterThanOrEqual(3);
    for (const k of ADAPTATION_KINDS) expect(companionCatalog.adapted[k].length).toBeGreaterThan(0);
  });

  it('passes its own validation', () => {
    expect(validateCatalog(companionCatalog)).toEqual([]);
  });

  it('flags bad lines', () => {
    const bad = structuredClone(companionCatalog) as CompanionCatalog;
    bad.lines.correct[0].text = 'That was wrong?';
    bad.lines.resume[0].text = 'Read the Quran 3 times';
    bad.lines.streak[0].text = 'مرحبا';
    bad.lines.level_intro[0].text = 'x'.repeat(101);
    const issues = validateCatalog(bad).join('\n');
    expect(issues).toMatch(/banned word "wrong"/);
    expect(issues).toMatch(/question mark/);
    expect(issues).toMatch(/banned word "quran"/);
    expect(issues).toMatch(/digit/);
    expect(issues).toMatch(/arabic/);
    expect(issues).toMatch(/longer than 100/);
  });
});

describe('chooseLine', () => {
  it('is deterministic and picks catalog text', () => {
    for (const e of COMPANION_EVENTS) {
      const a = chooseLine(input(e), companionCatalog, 7);
      expect(chooseLine(input(e), companionCatalog, 7)).toEqual(a);
      expect(a.text).toBe(a.base);
      expect(a.source).toBe('catalog');
    }
  });

  it('varies by seed and wraps around', () => {
    const n = companionCatalog.lines.correct.length;
    expect(chooseLine(input('correct'), companionCatalog, 0).key).toBe(
      chooseLine(input('correct'), companionCatalog, n).key,
    );
    expect(chooseLine(input('correct'), companionCatalog, 0).key).not.toBe(
      chooseLine(input('correct'), companionCatalog, 1).key,
    );
  });

  it('chooses adapted lines by adaptation kind', () => {
    const line = chooseLine(input('adapted', { adaptation: 'simplify-choices' }), companionCatalog, 2);
    expect(line.key).toMatch(/^adapted\.simplify-choices\./);
    expect(line.text).toBe("Let's try with fewer choices together.");
  });

  it('uses a generic adapted line when the kind is missing', () => {
    expect(chooseLine(input('adapted'), companionCatalog, 0).key).toMatch(/^adapted\.\d/);
  });

  it('never throws on unknown events or odd seeds', () => {
    const odd = chooseLine({ event: 'nope' as CompanionEvent, facts: {}, locale: 'en' }, companionCatalog, NaN);
    expect(odd.mood).toBe('calm');
    expect(odd.text.length).toBeGreaterThan(0);
    expect(() => chooseLine(input('correct'), companionCatalog, -5)).not.toThrow();
  });
});

describe('coachMessage via catalog', () => {
  it('still returns approved catalog texts', () => {
    expect(coachMessage('correct', 0)).toBe('Well done!');
    expect(coachMessage('nudge', 1)).toBe('Whenever you are ready. A hint is there if you want it.');
    expect(coachMessage('simplified', 0)).toBe(
      'I made this a little easier for you. Hints are ready if you want them.',
    );
  });
});

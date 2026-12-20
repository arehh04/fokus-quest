import { describe, expect, it } from 'vitest';
import { BANNED_PREFIXES } from '@fokus-quest/shared/agents/safetyWords';
import { checkBase, checkOutput } from './safety';

describe('safety filter', () => {
  it('accepts short positive English', () => {
    expect(checkOutput('  "You did it, great job!"  ')).toEqual({ ok: true, text: 'You did it, great job!' });
  });

  it('rejects religious, clinical, negative, Arabic, questions and markup', () => {
    for (const bad of [
      'Allah is pleased with you.',
      'Read the Quran every day.',
      'Your ADHD did not stop you!',
      'That was wrong, try harder.',
      'Well done \u0628!',
      'Ready for the next one?',
      'Great **job**!',
      'Visit https://example.com now!',
      'One. Two. Three. Four.',
    ]) {
      expect(checkOutput(bad).ok, bad).toBe(false);
    }
  });

  it('validates the approved input sentence', () => {
    expect(checkBase('levelComplete', 'You finished this level. Well done!')).toBeNull();
    expect(checkBase('somethingElse', 'Hi')).toBeTruthy();
    expect(checkBase('correct', 'x'.repeat(200))).toBeTruthy();
    expect(checkBase('correct', 'Email me@example.com')).toBeTruthy();
  });
});

describe('shared banned list', () => {
  it('rejects text that contains any exported prefix', () => {
    for (const word of BANNED_PREFIXES) {
      expect(checkOutput(`Nice ${word}ing today!`).ok, word).toBe(false);
    }
  });
});

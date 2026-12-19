import { describe, expect, it, vi } from 'vitest';
import { speakLine, speechSupported } from './speech';

function fakeEnv() {
  const spoken: { text: string; lang: string }[] = [];
  const synth = { speak: vi.fn((u: { text: string; lang: string }) => void spoken.push(u)), cancel: vi.fn() };
  const makeUtterance = (text: string) => ({ text, lang: '' }) as unknown as SpeechSynthesisUtterance;
  return { env: { synth, makeUtterance }, spoken, synth };
}

describe('speakLine (Req 2)', () => {
  it('speaks the displayed English line in English when sound is on', () => {
    const { env, spoken } = fakeEnv();
    expect(speakLine('  Nice work, keep going.  ', true, env)).toBe(true);
    expect(spoken).toEqual([{ text: 'Nice work, keep going.', lang: 'en' }]);
  });

  it('never speaks while sound is off', () => {
    const { env, synth } = fakeEnv();
    expect(speakLine('Hello', false, env)).toBe(false);
    expect(synth.speak).not.toHaveBeenCalled();
  });

  it('never speaks Arabic script or empty text', () => {
    const { env, synth } = fakeEnv();
    expect(speakLine('Say \u0628\u0633\u0645', true, env)).toBe(false);
    expect(speakLine('   ', true, env)).toBe(false);
    expect(synth.speak).not.toHaveBeenCalled();
  });

  it('does nothing without browser support', () => {
    expect(speechSupported({})).toBe(false);
    expect(speakLine('Hello', true, {})).toBe(false);
  });
});

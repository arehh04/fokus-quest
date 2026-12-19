/**
 * Pipit's voice (Req 2). Speech starts only from a tap, only when sound is on, only for English
 * text that is on screen, and never when the browser has no speech synthesis.
 */
const ARABIC_SCRIPT = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

interface Synth {
  speak(u: SpeechSynthesisUtterance): void;
  cancel(): void;
}

export interface SpeechEnv {
  synth?: Synth;
  makeUtterance?: (text: string) => SpeechSynthesisUtterance;
}

function resolveEnv(env: SpeechEnv): { synth: Synth; make: (text: string) => SpeechSynthesisUtterance } | null {
  const synth = env.synth ?? (typeof window !== 'undefined' ? window.speechSynthesis : undefined);
  const make =
    env.makeUtterance ??
    (typeof SpeechSynthesisUtterance !== 'undefined' ? (t: string) => new SpeechSynthesisUtterance(t) : undefined);
  return synth && make ? { synth, make } : null;
}

export function speechSupported(env: SpeechEnv = {}): boolean {
  return resolveEnv(env) !== null;
}

/** Speaks `text` and returns true, or returns false without speaking. Call it from a tap handler only. */
export function speakLine(text: string, soundOn: boolean, env: SpeechEnv = {}): boolean {
  if (!soundOn) return false;
  const e = resolveEnv(env);
  if (!e) return false;
  const clean = text.trim();
  if (!clean || ARABIC_SCRIPT.test(clean)) return false;
  try {
    e.synth.cancel();
    const u = e.make(clean);
    u.lang = 'en';
    e.synth.speak(u);
    return true;
  } catch {
    return false;
  }
}

export function stopSpeaking(env: SpeechEnv = {}): void {
  try {
    resolveEnv(env)?.synth.cancel();
  } catch {
    // nothing to stop
  }
}

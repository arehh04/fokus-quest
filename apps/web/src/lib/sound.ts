let ctx: AudioContext | null = null;

/** Soft, short tones. Only plays when the sound setting is on, and only after a user tap. */
export function playTone(kind: 'good' | 'done' | 'soft', enabled: boolean): void {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const Ctor =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    ctx = ctx ?? new Ctor();
    const notes = kind === 'done' ? [523, 659, 784] : kind === 'good' ? [587, 698] : [392];
    const start = ctx.currentTime;
    notes.forEach((freq, i) => {
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, start + i * 0.12);
      gain.gain.linearRampToValueAtTime(0.04, start + i * 0.12 + 0.03);
      gain.gain.linearRampToValueAtTime(0, start + i * 0.12 + 0.2);
      osc.connect(gain).connect(ctx!.destination);
      osc.start(start + i * 0.12);
      osc.stop(start + i * 0.12 + 0.22);
    });
  } catch {
    // Audio is optional. Ignore failures.
  }
}

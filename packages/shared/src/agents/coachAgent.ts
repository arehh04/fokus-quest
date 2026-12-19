import type { SessionStats } from '../types';

/**
 * Deterministic Coach Agent. All messages are pre-written, positive and age-appropriate.
 * It never generates Arabic, Quranic text or religious explanations, and it makes no
 * medical or psychological statements.
 */
export type CoachEvent =
  'correct' | 'tryAgain' | 'levelComplete' | 'nudge' | 'simplified' | 'break' | 'resume' | 'review';

const POOLS: Record<CoachEvent, string[]> = {
  correct: ['Well done!', 'Nice thinking!', 'You got it!', 'Great effort!'],
  tryAgain: [
    'Good try. Have another look.',
    'Almost there. You can try again.',
    'Thank you for trying. Take another look.',
  ],
  levelComplete: [
    'You finished this level. Well done!',
    'Level complete. Great learning today!',
    'You kept going and it paid off!',
  ],
  nudge: ['Take your time. There is no rush.', 'Whenever you are ready. A hint is there if you want it.'],
  simplified: [
    'I made this a little easier for you. Hints are ready if you want them.',
    'Here is a calmer version. You are doing fine.',
  ],
  break: [
    'A short rest is a good idea. Come back whenever you like.',
    'Stretch, breathe and have a sip of water if you like.',
  ],
  resume: ['Welcome back. Let us carry on when you are ready.', 'Ready again? Your progress is safe.'],
  review: ['Let us look at these ideas once more.', 'A quick review will help these ideas stick.'],
};

export function coachMessage(event: CoachEvent, counter: number): string {
  const pool = POOLS[event];
  return pool[Math.abs(counter) % pool.length];
}

/** Factual session summary. Describes what happened, never what the child "is". */
export function sessionSummaryLines(s: SessionStats, now: number): string[] {
  const minutes = Math.max(0, Math.round((now - s.startedAt) / 60000));
  const lines = [
    `Levels completed this session: ${s.levelsCompleted}.`,
    `Answers right on the first try: ${s.firstTryCorrect}.`,
    `Answers tried in total: ${s.attempts}.`,
    `Breaks taken: ${s.breaks}.`,
    `Time in this session: about ${minutes} minute${minutes === 1 ? '' : 's'}.`,
    `Adaptations made: ${s.adaptations.length}.`,
  ];
  return lines;
}

import type { SessionStats } from '../types';
import { companionCatalog } from './companion';

/**
 * Deterministic Coach Agent. All messages are pre-written, positive and age-appropriate.
 * It never generates Arabic, Quranic text or religious explanations, and it makes no
 * medical or psychological statements.
 */
export type CoachEvent =
  'correct' | 'tryAgain' | 'levelComplete' | 'nudge' | 'simplified' | 'break' | 'resume' | 'review';

const cat = companionCatalog;

/** Coach events map onto the shared companion catalog. */
const POOLS: Record<CoachEvent, string[]> = {
  correct: cat.lines.correct.map((l) => l.text),
  tryAgain: cat.lines.try_again.map((l) => l.text),
  levelComplete: cat.lines.level_complete.map((l) => l.text),
  nudge: cat.adapted['gentle-nudge'].map((l) => l.text),
  simplified: cat.adapted['simplify-choices'].map((l) => l.text),
  break: cat.lines.break_offer.map((l) => l.text),
  resume: cat.lines.resume.map((l) => l.text),
  review: cat.lines.review_start.map((l) => l.text),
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

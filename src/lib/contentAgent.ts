import { CONCEPTS, LEVELS } from '../data/content';
import type { Concept, LevelDef } from '../types';

export const PENDING_LABEL = 'Demo content — pending review';

/**
 * Deterministic Content Agent. It only selects cards from the local content pack.
 * It never writes or changes religious text.
 */
export function conceptById(id: string): Concept {
  const found = CONCEPTS.find((c) => c.id === id);
  if (!found) throw new Error(`Unknown concept: ${id}`);
  return found;
}

export function conceptsFor(ids: string[]): Concept[] {
  return ids.map(conceptById);
}

export function levelsForWorld(worldId: string): LevelDef[] {
  return LEVELS.filter((l) => l.worldId === worldId).sort((a, b) => a.order - b.order);
}

export function levelById(id: string): LevelDef | undefined {
  return LEVELS.find((l) => l.id === id);
}

/** Stable pseudo-order so options do not change between renders and tests stay repeatable. */
export function stableHash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function orderedOptions(target: Concept, pool: Concept[], optionCount: number): Concept[] {
  const distractors = pool
    .filter((c) => c.id !== target.id)
    .sort((a, b) => stableHash(target.id + a.id) - stableHash(target.id + b.id))
    .slice(0, Math.max(1, optionCount - 1));
  return [target, ...distractors].sort((a, b) => stableHash(a.id + target.id) - stableHash(b.id + target.id));
}

/** Concepts to revisit after Play. */
export function selectReview(level: LevelDef, firstTry: Record<string, boolean>): Concept[] {
  return conceptsFor(level.playConceptIds.filter((id) => firstTry[id] === false));
}

/** Content integrity check: every card needs source metadata and a review status that is never "reviewed". */
export function validateContentPack(concepts: Concept[]): string[] {
  const issues: string[] = [];
  for (const c of concepts) {
    if (!c.source || !c.source.label) issues.push(`${c.id}: missing source metadata`);
    if (c.reviewStatus !== 'pending-review') issues.push(`${c.id}: unexpected review status`);
    if (/[\u0600-\u06FF]/.test(`${c.title}${c.prompt}${c.meaning}${c.text}${c.hint}`)) {
      issues.push(`${c.id}: contains Arabic script, which needs an approved source`);
    }
  }
  return issues;
}

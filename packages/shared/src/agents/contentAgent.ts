import { ALL_LEVELS, CONCEPTS, LEVELS } from '../data/content';
import type { ActivityType, Concept, LevelDef } from '../types';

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

/** Non-throwing lookup. */
export function findConcept(id: string): Concept | undefined {
  return CONCEPTS.find((c) => c.id === id);
}

/** `demo` allows pending-review cards (shown with a label). `reviewed_only` allows reviewed cards only. */
export type ContentPolicy = 'demo' | 'reviewed_only';

export type ContentStage = 'discover' | 'play' | 'review';

/** Compared as a string so this module does not depend on the review status union widening. */
export function isPendingReview(concept: Concept): boolean {
  return (concept.reviewStatus as string) === 'pending-review';
}

function isPermitted(concept: Concept, policy: ContentPolicy): boolean {
  const status = concept.reviewStatus as string;
  if (policy === 'demo') return status === 'pending-review' || status === 'reviewed';
  return status === 'reviewed';
}

/**
 * Approved items for a level under a policy. Play and Review use the play items;
 * Discover uses the discover items. Unknown level or unknown id yields no item, never a throw.
 */
export function allowedItems(levelId: string, policy: ContentPolicy, stage: ContentStage = 'play'): Concept[] {
  const level = levelById(levelId);
  if (!level) return [];
  const ids = stage === 'discover' ? level.discoverConceptIds : level.playConceptIds;
  const out: Concept[] = [];
  for (const id of ids) {
    const concept = findConcept(id);
    if (concept && isPermitted(concept, policy)) out.push(concept);
  }
  return out;
}

export function allowedItemIds(levelId: string, policy: ContentPolicy, stage: ContentStage = 'play'): string[] {
  return allowedItems(levelId, policy, stage).map((c) => c.id);
}

const IMPLEMENTED_ACTIVITIES: ActivityType[] = ['quick-tap', 'match-pair', 'sort', 'match-board'];

/**
 * Activity types that are implemented and permitted for the level. The level's own type comes first,
 * then the rest in a fixed order. Quick Tap and Match the Pair need a meaning on every item.
 * Sort needs level groups and a group on every item.
 */
export function allowedActivities(levelId: string): ActivityType[] {
  const level = levelById(levelId);
  if (!level) return [];
  const items = level.playConceptIds.map(findConcept);
  const known = items.filter((c): c is Concept => c !== undefined);
  const hasMeanings = known.length === items.length && known.every((c) => c.meaning.trim().length > 0);
  const sortable =
    !!level.groups && level.groups.length > 0 && known.length === items.length && known.every((c) => !!c.group);

  const permitted = IMPLEMENTED_ACTIVITIES.filter((t) => {
    if (t === level.playType) return true;
    if (t === 'match-board') return false; // only as the level's own playType
    if (t === 'sort') return sortable;
    return hasMeanings;
  });
  return [level.playType, ...permitted.filter((t) => t !== level.playType)];
}

export function levelsForWorld(worldId: string, levels: LevelDef[] = LEVELS): LevelDef[] {
  return levels.filter((l) => l.worldId === worldId).sort((a, b) => a.order - b.order);
}

export function levelById(id: string): LevelDef | undefined {
  return ALL_LEVELS.find((l) => l.id === id);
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

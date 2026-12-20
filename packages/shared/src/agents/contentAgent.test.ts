import { describe, expect, it } from 'vitest';
import {
  allowedActivities,
  allowedItemIds,
  allowedItems,
  conceptById,
  findConcept,
  isPendingReview,
  levelsForWorld,
  PENDING_LABEL,
} from './contentAgent';
import { ALL_LEVELS, LEVELS, MATCH_LEVELS } from '../data/content';

describe('allowedItems', () => {
  it('returns the play items in level order under the demo policy', () => {
    const level = LEVELS.find((l) => l.id === 'faith-village-1')!;
    expect(allowedItemIds('faith-village-1', 'demo')).toEqual(level.playConceptIds);
    expect(allowedItems('faith-village-1', 'demo').every(isPendingReview)).toBe(true);
  });

  it('returns nothing under reviewed_only while no card is reviewed', () => {
    for (const l of LEVELS) expect(allowedItems(l.id, 'reviewed_only')).toEqual([]);
  });

  it('uses discover items for the discover stage', () => {
    expect(allowedItemIds('faith-village-5', 'demo', 'discover')).toHaveLength(11);
    expect(allowedItemIds('faith-village-5', 'demo', 'play')).toHaveLength(6);
  });

  it('returns an empty list for an unknown level without throwing', () => {
    expect(allowedItems('nope', 'demo')).toEqual([]);
    expect(allowedItemIds('nope', 'reviewed_only')).toEqual([]);
  });
});

describe('allowedActivities', () => {
  it('puts the level play type first', () => {
    for (const l of LEVELS) expect(allowedActivities(l.id)[0]).toBe(l.playType);
  });

  it('allows sort only for the level that defines groups', () => {
    for (const l of LEVELS) {
      expect(allowedActivities(l.id).includes('sort')).toBe(l.id === 'faith-village-5');
    }
  });

  it('allows quick-tap and match-pair together, without duplicates, in stable order', () => {
    expect(allowedActivities('faith-village-1')).toEqual(['quick-tap', 'match-pair']);
    expect(allowedActivities('faith-village-2')).toEqual(['match-pair', 'quick-tap']);
    expect(allowedActivities('faith-village-5')).toEqual(['sort', 'quick-tap', 'match-pair']);
  });

  it('returns an empty list for an unknown level', () => {
    expect(allowedActivities('nope')).toEqual([]);
  });
});

describe('all ten levels', () => {
  const expected: Record<string, string[]> = {
    'faith-village-1': ['quick-tap', 'match-pair'],
    'faith-village-2': ['match-pair', 'quick-tap'],
    'faith-village-3': ['quick-tap', 'match-pair'],
    'faith-village-4': ['match-pair', 'quick-tap'],
    'faith-village-5': ['sort', 'quick-tap', 'match-pair'],
    'faith-village-6': ['match-board', 'quick-tap', 'match-pair'],
    'faith-village-7': ['match-board', 'quick-tap', 'match-pair'],
    'faith-village-8': ['match-board', 'quick-tap', 'match-pair'],
    'faith-village-9': ['match-board', 'quick-tap', 'match-pair'],
    'faith-village-10': ['match-board', 'quick-tap', 'match-pair'],
  };

  it('returns the expected allowed activities for every level', () => {
    expect(ALL_LEVELS).toHaveLength(10);
    expect(LEVELS).toHaveLength(5);
    for (const l of ALL_LEVELS) expect(allowedActivities(l.id), l.id).toEqual(expected[l.id]);
  });

  it('allows match-board only on its own levels', () => {
    for (const l of LEVELS) expect(allowedActivities(l.id)).not.toContain('match-board');
    for (const l of MATCH_LEVELS) expect(l.playType).toBe('match-board');
  });

  it('reads play and discover items for board levels', () => {
    expect(allowedItemIds('faith-village-10', 'demo', 'play')).toEqual(LEVELS[4]!.playConceptIds);
    expect(allowedItemIds('faith-village-10', 'demo', 'discover')).toHaveLength(11);
    expect(allowedItemIds('faith-village-7', 'demo')).toHaveLength(6);
  });

  it('keeps levelsForWorld on the legacy list by default and sees all ten with ALL_LEVELS', () => {
    expect(levelsForWorld('faith-village')).toHaveLength(5);
    expect(levelsForWorld('faith-village', ALL_LEVELS).map((l) => l.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });
});

describe('helpers', () => {
  it('findConcept does not throw, conceptById still does', () => {
    expect(findConcept('solat')?.id).toBe('solat');
    expect(findConcept('missing')).toBeUndefined();
    expect(() => conceptById('missing')).toThrow();
  });

  it('keeps the pending label', () => {
    expect(PENDING_LABEL).toBe('Demo content — pending review');
  });
});

import { describe, expect, it } from 'vitest';
import {
  allowedActivities,
  allowedItemIds,
  allowedItems,
  conceptById,
  findConcept,
  isPendingReview,
  PENDING_LABEL,
} from './contentAgent';
import { LEVELS } from '../data/content';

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

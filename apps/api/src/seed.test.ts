import { describe, expect, it } from 'vitest';
import { buildSeedRows } from '../../../db/seed/rows';

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

describe('buildSeedRows', () => {
  const rows = buildSeedRows();

  it('matches the shared content pack counts', () => {
    expect(rows.journeys).toHaveLength(2);
    expect(rows.worlds).toHaveLength(11);
    expect(rows.levels).toHaveLength(10);
    expect(rows.contentItems).toHaveLength(11);
    expect(rows.contentSources).toHaveLength(1);
  });

  it('maps enums and references consistently', () => {
    const itemIds = new Set(rows.contentItems.map((i) => i.id));
    const levelIds = new Set(rows.levels.map((l) => l.id));
    expect(rows.levelItems.every((li) => itemIds.has(li.item_id) && levelIds.has(li.level_id))).toBe(true);
    expect(rows.levels.map((l) => l.activity_type)).toEqual([
      'quick_tap',
      'match_pair',
      'quick_tap',
      'match_pair',
      'sort',
      ...Array(5).fill('match_board'),
    ]);
    expect(rows.worlds.every((w) => w.revealed_by_level_id === null || levelIds.has(w.revealed_by_level_id))).toBe(true);
    expect(new Set(rows.companionLines.map((l) => l.key)).size).toBe(rows.companionLines.length);
  });

  it('contains no Arabic script in any row', () => {
    expect(ARABIC.test(JSON.stringify(rows))).toBe(false);
  });
});

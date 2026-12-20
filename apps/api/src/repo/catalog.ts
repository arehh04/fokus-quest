import type { CatalogResponse } from '../contracts';
import type { Queryable } from '../db';

const num = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));

/** Highest published catalog version, or null when nothing is seeded. */
export async function currentCatalogVersion(q: Queryable): Promise<number | null> {
  const res = await q.query<{ version: number | string | null }>('SELECT max(version) AS version FROM catalog_versions');
  return num(res.rows[0]?.version);
}

export async function loadCatalog(q: Queryable, version: number): Promise<CatalogResponse> {
  const [journeys, worlds, levels, items, sources, levelItems] = await Promise.all([
    q.query<{ id: string; name: string; subtitle: string; sort_order: number }>(
      'SELECT id, name, subtitle, sort_order FROM journeys ORDER BY sort_order, id',
    ),
    q.query<{
      id: string;
      journey_id: string;
      name: string;
      topics: string;
      availability: 'playable' | 'preview' | 'hidden';
      revealed_by_level_id: string | null;
      icon: string;
      palette: Record<string, unknown>;
      map_x: string | number | null;
      map_y: string | number | null;
    }>(
      'SELECT id, journey_id, name, topics, availability, revealed_by_level_id, icon, palette, map_x, map_y FROM worlds ORDER BY id',
    ),
    q.query<{
      id: string;
      world_id: string;
      sort_order: number;
      title: string;
      objective_text: string;
      activity_type: 'quick_tap' | 'match_pair' | 'sort' | 'match_board';
      min_items: number;
      max_items: number;
      no_review_star: boolean;
      objective_rule: Record<string, unknown>;
    }>(
      'SELECT id, world_id, sort_order, title, objective_text, activity_type, min_items, max_items, no_review_star, objective_rule FROM levels ORDER BY world_id, sort_order',
    ),
    q.query<{
      id: string;
      title: string;
      prompt: string;
      meaning: string;
      hint: string | null;
      group_key: string | null;
      source_id: string;
      review_status: 'pending_review' | 'reviewed' | 'rejected';
    }>('SELECT id, title, prompt, meaning, hint, group_key, source_id, review_status FROM content_items ORDER BY id'),
    q.query<{ id: string; label: string; citation: string | null; verification: 'unverified' | 'verified' }>(
      'SELECT id, label, citation, verification FROM content_sources ORDER BY id',
    ),
    q.query<{ level_id: string; item_id: string; role: 'discover' | 'play' }>(
      'SELECT level_id, item_id, role FROM level_items ORDER BY level_id, role, position',
    ),
  ]);

  const byLevel = new Map<string, { discover: string[]; play: string[] }>();
  for (const li of levelItems.rows) {
    let entry = byLevel.get(li.level_id);
    if (!entry) {
      entry = { discover: [], play: [] };
      byLevel.set(li.level_id, entry);
    }
    entry[li.role].push(li.item_id);
  }

  return {
    version,
    journeys: journeys.rows.map((j) => ({ id: j.id, name: j.name, subtitle: j.subtitle, sortOrder: j.sort_order })),
    worlds: worlds.rows.map((w) => ({
      id: w.id,
      journeyId: w.journey_id,
      name: w.name,
      topics: w.topics,
      availability: w.availability,
      revealedByLevelId: w.revealed_by_level_id,
      icon: w.icon,
      palette: w.palette,
      mapX: num(w.map_x),
      mapY: num(w.map_y),
    })),
    levels: levels.rows.map((l) => ({
      id: l.id,
      worldId: l.world_id,
      sortOrder: l.sort_order,
      title: l.title,
      objectiveText: l.objective_text,
      activityType: l.activity_type,
      minItems: l.min_items,
      maxItems: l.max_items,
      noReviewStar: l.no_review_star,
      objectiveRule: l.objective_rule,
      discoverItemIds: byLevel.get(l.id)?.discover ?? [],
      playItemIds: byLevel.get(l.id)?.play ?? [],
    })),
    items: items.rows.map((i) => ({
      id: i.id,
      title: i.title,
      prompt: i.prompt,
      meaning: i.meaning,
      hint: i.hint,
      groupKey: i.group_key,
      reviewStatus: i.review_status,
      sourceId: i.source_id,
    })),
    sources: sources.rows.map((s) => ({
      id: s.id,
      label: s.label,
      citation: s.citation,
      verification: s.verification,
    })),
  };
}

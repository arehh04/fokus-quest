// Pure row builder for the catalog seed. No database access here.
// All text comes from packages/shared (content pack, worlds, companion catalog). Nothing is authored here.
import { ALL_LEVELS, CONCEPTS } from '@fokus-quest/shared/data/content';
import { JOURNEYS, WORLDS } from '@fokus-quest/shared/data/worlds';
import { companionCatalog } from '@fokus-quest/shared/agents/companion';
import type { ActivityType } from '@fokus-quest/shared/types';

export const CATALOG_VERSION = 1;
export const SOURCE_ID = 'intro-rukun-topic-list';

const ACTIVITY: Record<ActivityType, 'quick_tap' | 'match_pair' | 'sort' | 'match_board'> = {
  'quick-tap': 'quick_tap',
  'match-pair': 'match_pair',
  sort: 'sort',
  'match-board': 'match_board',
};

export interface SeedRows {
  catalogVersions: { version: number }[];
  journeys: { id: string; name: string; subtitle: string; sort_order: number }[];
  contentSources: { id: string; label: string; citation: string | null; verification: 'unverified' | 'verified' }[];
  worlds: {
    id: string;
    journey_id: string;
    name: string;
    topics: string;
    availability: 'playable' | 'preview' | 'hidden';
    revealed_by_level_id: string | null;
    icon: string;
    palette: string; // JSON text
    map_x: number;
    map_y: number;
  }[];
  levels: {
    id: string;
    world_id: string;
    sort_order: number;
    title: string;
    objective_text: string;
    activity_type: 'quick_tap' | 'match_pair' | 'sort' | 'match_board';
    min_items: number;
    max_items: number;
    no_review_star: boolean;
    objective_rule: string; // JSON text
  }[];
  contentItems: {
    id: string;
    title: string;
    prompt: string;
    meaning: string;
    hint: string | null;
    group_key: string | null;
    source_id: string;
    review_status: 'pending_review';
  }[];
  levelItems: { level_id: string; item_id: string; role: 'discover' | 'play'; position: number }[];
  companionLines: {
    key: string;
    locale: 'en';
    text: string;
    mood: string;
    review_status: 'pending_review';
  }[];
}

export function buildSeedRows(): SeedRows {
  const first = CONCEPTS[0];
  const contentSources: SeedRows['contentSources'] = [
    {
      id: SOURCE_ID,
      label: first ? first.source.label : '',
      citation: null,
      verification: 'unverified',
    },
  ];

  const journeys = JOURNEYS.map((j, i) => ({ id: j.id, name: j.name, subtitle: j.subtitle, sort_order: i + 1 }));

  const worlds = WORLDS.map((w) => ({
    id: w.id,
    journey_id: w.journey,
    name: w.name,
    topics: w.topics,
    availability: (w.initial === 'clouded' ? 'hidden' : w.initial) as 'playable' | 'preview' | 'hidden',
    // Set in a second step, after levels exist.
    revealed_by_level_id: w.revealedBy ?? null,
    icon: w.icon,
    palette: JSON.stringify(w.palette),
    map_x: w.x,
    map_y: w.y,
  }));

  const levels = ALL_LEVELS.map((l) => ({
    id: l.id,
    world_id: l.worldId,
    sort_order: l.order,
    title: l.title,
    objective_text: l.objective,
    activity_type: ACTIVITY[l.playType],
    min_items: l.minItems ?? 3,
    max_items: l.maxItems ?? l.playConceptIds.length,
    no_review_star: l.noReviewStar ?? false,
    objective_rule: JSON.stringify(l.objectiveRule ?? {}),
  }));

  const contentItems = CONCEPTS.map((c) => ({
    id: c.id,
    title: c.title,
    prompt: c.prompt,
    meaning: c.meaning,
    hint: c.hint ?? null,
    group_key: c.group ? c.group.replace(/-/g, '_') : null,
    source_id: SOURCE_ID,
    review_status: 'pending_review' as const,
  }));

  const levelItems: SeedRows['levelItems'] = [];
  for (const l of ALL_LEVELS) {
    l.discoverConceptIds.forEach((id, i) =>
      levelItems.push({ level_id: l.id, item_id: id, role: 'discover', position: i + 1 }),
    );
    l.playConceptIds.forEach((id, i) =>
      levelItems.push({ level_id: l.id, item_id: id, role: 'play', position: i + 1 }),
    );
  }

  const companionLines: SeedRows['companionLines'] = [];
  const seen = new Set<string>();
  const add = (lines: { key: string; text: string; mood: string }[] | undefined) => {
    for (const line of lines ?? []) {
      if (seen.has(line.key)) continue;
      seen.add(line.key);
      companionLines.push({
        key: line.key,
        locale: 'en',
        text: line.text,
        mood: line.mood,
        review_status: 'pending_review',
      });
    }
  };
  for (const lines of Object.values(companionCatalog.lines ?? {})) add(lines);
  for (const lines of Object.values(companionCatalog.adapted ?? {})) add(lines);

  return {
    catalogVersions: [{ version: CATALOG_VERSION }],
    journeys,
    contentSources,
    worlds,
    levels,
    contentItems,
    levelItems,
    companionLines,
  };
}

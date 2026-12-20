import type { JourneyId, LevelDef, Progress, World } from './types';
import { LEVELS } from './data/content';
import { WORLDS } from './data/worlds';
import { isLevelUnlocked, worldDisplay } from './progress';
import { levelsForWorld } from './agents/contentAgent';

/** What the map shows for a world. Derived only from Progress, so it works the same with any progress store. */
export type WorldState = 'locked' | 'coming-soon' | 'available' | 'in-progress' | 'completed';

export interface WorldInfo {
  state: WorldState;
  levels: LevelDef[];
  done: number;
  stars: number;
}

export function worldInfo(world: World, p: Progress, allLevels: LevelDef[] = LEVELS): WorldInfo {
  const display = worldDisplay(world, p);
  const levels = levelsForWorld(world.id, allLevels);
  const done = levels.filter((l) => p.completed.includes(l.id)).length;
  const stars = levels.reduce((n, l) => n + (p.stars[l.id] ?? 0), 0);
  let state: WorldState;
  if (display === 'clouded') state = 'locked';
  else if (display === 'preview' || levels.length === 0) state = 'coming-soon';
  else if (done === levels.length) state = 'completed';
  else state = done > 0 ? 'in-progress' : 'available';
  return { state, levels, done, stars };
}

/** The next level to play in a journey: the first unlocked, unfinished level of a playable world. */
export function nextQuest(p: Progress, journey: JourneyId, allLevels: LevelDef[] = LEVELS): LevelDef | undefined {
  for (const w of WORLDS.filter((x) => x.journey === journey && worldDisplay(x, p) === 'playable')) {
    const lvl = levelsForWorld(w.id, allLevels).find(
      (l) => !p.completed.includes(l.id) && isLevelUnlocked(p, l, allLevels),
    );
    if (lvl) return lvl;
  }
  return undefined;
}

export function journeyTotals(p: Progress, journey?: JourneyId, allLevels: LevelDef[] = LEVELS) {
  const worldIds = new Set(WORLDS.filter((w) => !journey || w.journey === journey).map((w) => w.id));
  const levels = allLevels.filter((l) => worldIds.has(l.worldId));
  return {
    done: levels.filter((l) => p.completed.includes(l.id)).length,
    total: levels.length,
    stars: levels.reduce((n, l) => n + (p.stars[l.id] ?? 0), 0),
    maxStars: levels.length * 3,
  };
}

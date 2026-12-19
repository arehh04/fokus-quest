import type { LevelDef, Progress, World, WorldDisplay } from './types';

export const STORAGE_KEY = 'fokusquest.progress.v1';

export function defaultProgress(): Progress {
  return {
    version: 1,
    xp: 0,
    stars: {},
    completed: [],
    revealed: [],
    pendingReveal: null,
    settings: { reducedMotion: null, sound: false, avatar: 0 },
  };
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function isStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((x) => typeof x === 'string');
}

/** Reads saved progress. Anything malformed falls back to a fresh start. */
export function loadProgress(storage?: StorageLike): Progress {
  const base = defaultProgress();
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    const raw = store?.getItem(STORAGE_KEY);
    if (!raw) return base;
    const data = JSON.parse(raw) as Partial<Progress>;
    if (data.version !== 1) return base;
    const stars: Record<string, number> = {};
    if (data.stars && typeof data.stars === 'object') {
      for (const [k, v] of Object.entries(data.stars)) {
        if (typeof v === 'number' && v >= 0 && v <= 3) stars[k] = v;
      }
    }
    const s = data.settings;
    return {
      version: 1,
      xp: typeof data.xp === 'number' && data.xp >= 0 ? data.xp : 0,
      stars,
      completed: isStringArray(data.completed) ? data.completed : [],
      revealed: isStringArray(data.revealed) ? data.revealed : [],
      pendingReveal: typeof data.pendingReveal === 'string' ? data.pendingReveal : null,
      settings: {
        reducedMotion: s && typeof s.reducedMotion === 'boolean' ? s.reducedMotion : null,
        sound: !!(s && s.sound === true),
        avatar: s && Number.isInteger(s.avatar) && s.avatar >= 0 && s.avatar < 4 ? s.avatar : 0,
      },
    };
  } catch {
    return base;
  }
}

export function saveProgress(p: Progress, storage?: StorageLike): void {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    store?.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    // Storage may be blocked (for example in private mode). The game keeps working without saving.
  }
}

export function clearProgress(storage?: StorageLike): void {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    store?.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function isLevelUnlocked(p: Progress, level: LevelDef, levels: LevelDef[]): boolean {
  if (level.order === 1) return true;
  const prev = levels.find((l) => l.worldId === level.worldId && l.order === level.order - 1);
  return !!prev && p.completed.includes(prev.id);
}

export function worldDisplay(world: World, p: Progress): WorldDisplay {
  if (world.initial === 'playable') return 'playable';
  if (p.pendingReveal === world.id) return 'clouded';
  if (world.initial === 'preview' || p.revealed.includes(world.id)) return 'preview';
  return 'clouded';
}

export function levelStars(p: Progress, levelId: string): number {
  return p.stars[levelId] ?? 0;
}

export interface LevelResult {
  firstTryCorrect: number;
  total: number;
  objectiveMet: boolean;
  neededReview: boolean;
}

export interface Outcome {
  progress: Progress;
  xpGained: number;
  streakBonus: number;
  starsEarned: number;
  firstCompletion: boolean;
  unlockedLevelId: string | null;
  revealWorldId: string | null;
}

/**
 * Stars: 1 for completing the level, 1 more when the learning objective is met
 * (`objectiveMet` must come from `evaluateObjective`), 1 more when the level enables
 * `noReviewStar`, the objective is met and no Review was needed. Stars reflect learning, never speed.
 * Nothing is ever removed: best stars are kept and XP only grows.
 */
export function starsFor(result: LevelResult, level: Pick<LevelDef, 'noReviewStar'>): number {
  const noReview = !!level.noReviewStar && result.objectiveMet && !result.neededReview;
  return 1 + (result.objectiveMet ? 1 : 0) + (noReview ? 1 : 0);
}

export function completeLevel(
  p: Progress,
  level: LevelDef,
  result: LevelResult,
  sessionLevelsDoneBefore: number,
  levels: LevelDef[],
  worlds: World[],
): Outcome {
  const firstCompletion = !p.completed.includes(level.id);
  const earned = starsFor(result, level);
  const best = Math.max(p.stars[level.id] ?? 0, earned);
  const streakBonus = firstCompletion ? Math.min(5 * sessionLevelsDoneBefore, 15) : 0;
  const xpGained = firstCompletion ? 20 + 5 * result.firstTryCorrect + streakBonus : 5;

  const completed = firstCompletion ? [...p.completed, level.id] : p.completed;
  const next = levels.find((l) => l.worldId === level.worldId && l.order === level.order + 1);
  const unlockedLevelId = firstCompletion && next ? next.id : null;

  let revealWorldId: string | null = null;
  let revealed = p.revealed;
  let pendingReveal = p.pendingReveal;
  if (firstCompletion) {
    const target = worlds.find((w) => w.revealedBy === level.id && !p.revealed.includes(w.id));
    if (target) {
      revealWorldId = target.id;
      revealed = [...p.revealed, target.id];
      pendingReveal = target.id;
    }
  }

  return {
    progress: {
      ...p,
      xp: p.xp + xpGained,
      stars: { ...p.stars, [level.id]: best },
      completed,
      revealed,
      pendingReveal,
    },
    xpGained,
    streakBonus,
    starsEarned: earned,
    firstCompletion,
    unlockedLevelId,
    revealWorldId,
  };
}

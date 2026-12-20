import type { ObjectiveRule } from './rules/objectives';

export type ActivityType = 'quick-tap' | 'match-pair' | 'sort' | 'match-board';
export type GroupId = 'rukun-islam' | 'rukun-iman';

/** Every card carries its source and review status. Nothing here is marked as reviewed. */
export interface SourceMeta {
  label: string;
  verification: 'unverified';
  note: string;
}

export interface Concept {
  id: string;
  title: string;
  prompt: string;
  meaning: string;
  text: string;
  hint: string;
  group?: GroupId;
  source: SourceMeta;
  reviewStatus: 'pending-review';
}

export interface GroupDef {
  id: GroupId;
  label: string;
}

/** Match-3 board settings for a `match-board` level. Layout: '#' playable, '.' void, 'c' cloud (locked tile). */
export interface BoardConfig {
  layout: string[];
  maxConceptKinds: 2 | 3;
  fillerKinds: 2;
  specials: boolean;
  seed: number;
}

export interface LevelDef {
  id: string;
  worldId: string;
  order: number;
  title: string;
  objective: string;
  discoverTitle: string;
  discoverStyle: 'cards' | 'recap';
  discoverConceptIds: string[];
  playType: ActivityType;
  playConceptIds: string[];
  groups?: GroupDef[];
  /** Data-driven objective rule. `objective` above is the child-facing text. */
  objectiveRule?: ObjectiveRule;
  /** True until an educator has reviewed the thresholds. */
  objectiveProvisional?: boolean;
  /** Enables the third star for completing without Review. */
  noReviewStar?: boolean;
  minItems?: number;
  maxItems?: number;
  /** Present on `match-board` levels only. */
  board?: BoardConfig;
}

export type JourneyId = 'A' | 'B';
export type WorldInitial = 'playable' | 'preview' | 'clouded';
export type WorldDisplay = 'playable' | 'preview' | 'clouded';
export type WorldIcon =
  | 'village'
  | 'garden'
  | 'valley'
  | 'lantern'
  | 'journey'
  | 'kingdom'
  | 'island'
  | 'forest'
  | 'mountain'
  | 'bloom'
  | 'path';

export interface World {
  id: string;
  journey: JourneyId;
  name: string;
  topics: string;
  initial: WorldInitial;
  /** Level whose first completion reveals this world. */
  revealedBy?: string;
  icon: WorldIcon;
  palette: { sky: string; ground: string; accent: string; ink: string };
  x: number;
  y: number;
}

export interface Settings {
  /** null means "follow the device setting". */
  reducedMotion: boolean | null;
  sound: boolean;
  /** Index into the avatar list. */
  avatar: number;
}

export interface Progress {
  version: 1;
  xp: number;
  stars: Record<string, number>;
  completed: string[];
  revealed: string[];
  pendingReveal: string | null;
  settings: Settings;
}

export interface AdaptationLogEntry {
  at: number;
  kind: string;
  text: string;
}

export interface SessionStats {
  startedAt: number;
  levelsCompleted: number;
  firstTryCorrect: number;
  attempts: number;
  breaks: number;
  adaptations: AdaptationLogEntry[];
}

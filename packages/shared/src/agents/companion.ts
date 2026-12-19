import rawCatalog from '../../content/companion.en.json';
import type { AdaptationKind } from './focusAgent';

/**
 * Deterministic companion (Pipit) line chooser. Every line comes from the approved,
 * versioned catalog. It never calls the network and never throws.
 */
export type CompanionEvent =
  | 'level_intro' | 'correct' | 'try_again' | 'streak' | 'adapted'
  | 'break_offer' | 'resume' | 'review_start' | 'level_complete' | 'world_reveal';

export type CompanionMood = 'cheer' | 'calm' | 'proud' | 'gentle';

export interface CompanionLine {
  /** Key into the approved catalog, e.g. "correct.3". */
  key: string;
  /** Approved base text for that key. */
  base: string;
  /** Text to show: the base, or validated AI wording of the base. */
  text: string;
  source: 'catalog' | 'llm';
  mood: CompanionMood;
}

export interface CompanionInput {
  event: CompanionEvent;
  /** Only coarse, anonymous facts. */
  facts: { streak?: number; adaptation?: AdaptationKind; stage?: string };
  locale: 'en';
}

export interface CatalogLine {
  key: string;
  text: string;
  mood: CompanionMood;
}

export interface CompanionCatalog {
  version: number;
  locale: 'en';
  reviewStatus: string;
  lines: Record<CompanionEvent, CatalogLine[]>;
  adapted: Record<AdaptationKind, CatalogLine[]>;
}

export const COMPANION_EVENTS: readonly CompanionEvent[] = [
  'level_intro', 'correct', 'try_again', 'streak', 'adapted',
  'break_offer', 'resume', 'review_start', 'level_complete', 'world_reveal',
];

export const ADAPTATION_KINDS: readonly AdaptationKind[] = [
  'simplify-choices', 'offer-hint', 'switch-activity', 'offer-break', 'gentle-nudge',
];

const MOODS: readonly string[] = ['cheer', 'calm', 'proud', 'gentle'];

export const companionCatalog = rawCatalog as unknown as CompanionCatalog;

const FALLBACK_LINE: CatalogLine = {
  key: 'fallback.1',
  text: 'You are doing well. Take your time.',
  mood: 'calm',
};

function pick(lines: CatalogLine[] | undefined, seed: number): CatalogLine | undefined {
  if (!Array.isArray(lines) || lines.length === 0) return undefined;
  const n = Number.isFinite(seed) ? Math.abs(Math.trunc(seed)) : 0;
  return lines[n % lines.length];
}

/** Deterministic: the same input, catalog and seed always give the same line. */
export function chooseLine(
  input: CompanionInput,
  catalog: CompanionCatalog = companionCatalog,
  seed = 0,
): CompanionLine {
  let chosen: CatalogLine | undefined;
  try {
    if (input.event === 'adapted') {
      const kind = input.facts?.adaptation;
      chosen = (kind ? pick(catalog.adapted?.[kind], seed) : undefined) ?? pick(catalog.lines?.adapted, seed);
    } else {
      chosen = pick(catalog.lines?.[input.event], seed);
    }
  } catch {
    chosen = undefined;
  }
  const line = chosen ?? FALLBACK_LINE;
  const mood: CompanionMood = MOODS.includes(line.mood) ? line.mood : 'calm';
  return { key: line.key, base: line.text, text: line.text, source: 'catalog', mood };
}

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

const BANNED = [
  'adhd', 'diagnos', 'disorder', 'therap', 'treat', 'lazy', 'stupid', 'wrong', 'fail', 'bad',
  'allah', 'prophet', 'quran', 'surah', 'verse', 'hadith', 'haram', 'halal', 'sin',
];
const BANNED_RE = new RegExp(`\\b(?:${BANNED.join('|')})`, 'i');

const MAX_LEN = 100;

/** Returns a list of problems found in a catalog. An empty list means it is clean. */
export function validateCatalog(catalog: CompanionCatalog): string[] {
  const issues: string[] = [];
  const seen = new Set<string>();

  const check = (line: CatalogLine, where: string) => {
    const id = `${where}/${line?.key ?? '?'}`;
    if (!line || typeof line.text !== 'string' || typeof line.key !== 'string') {
      issues.push(`${id}: malformed line`);
      return;
    }
    if (seen.has(line.key)) issues.push(`${id}: duplicate key`);
    seen.add(line.key);
    if (!line.text.trim()) issues.push(`${id}: empty text`);
    if (line.text.length > MAX_LEN) issues.push(`${id}: longer than ${MAX_LEN} characters`);
    if (ARABIC.test(line.text)) issues.push(`${id}: arabic script`);
    if (line.text.includes('?')) issues.push(`${id}: question mark`);
    if (/\d/.test(line.text)) issues.push(`${id}: digit`);
    const banned = BANNED_RE.exec(line.text);
    if (banned) issues.push(`${id}: banned word "${banned[0].toLowerCase()}"`);
    if (!MOODS.includes(line.mood)) issues.push(`${id}: unknown mood`);
  };

  for (const event of COMPANION_EVENTS) {
    const lines = catalog.lines?.[event];
    if (!Array.isArray(lines) || lines.length === 0) {
      issues.push(`lines.${event}: no lines`);
      continue;
    }
    lines.forEach((l) => check(l, `lines.${event}`));
  }
  for (const kind of ADAPTATION_KINDS) {
    const lines = catalog.adapted?.[kind];
    if (!Array.isArray(lines) || lines.length === 0) {
      issues.push(`adapted.${kind}: no lines`);
      continue;
    }
    lines.forEach((l) => check(l, `adapted.${kind}`));
  }
  return issues;
}

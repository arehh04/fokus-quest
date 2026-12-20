import type { BoardConfig, Concept, LevelDef, GroupDef } from '../types';
import type { ObjectiveRule } from '../rules/objectives';

/**
 * Hackathon demo content. Every card is labelled "Demo content — pending review".
 * No card has been checked against a specific text or reviewed by an ustaz or ustazah.
 * No Arabic script, Quranic text or pronunciation is included.
 */
const SOURCE = {
  label: 'Introductory Rukun Islam and Rukun Iman topic list (candidate source, not checked against a specific text)',
  verification: 'unverified' as const,
  note: 'Candidate source only. Not verified. Not reviewed by an ustaz or ustazah.',
};

function c(id: string, title: string, prompt: string, meaning: string, hint: string, group: Concept['group']): Concept {
  return {
    id,
    title,
    prompt,
    meaning,
    text: `${title}: ${meaning}.`,
    hint,
    group,
    source: SOURCE,
    reviewStatus: 'pending-review',
  };
}

export const CONCEPTS: Concept[] = [
  c(
    'syahadah',
    'Syahadah',
    'Which pillar is about declaring belief in One God and in Prophet Muhammad (peace be upon him) as His messenger?',
    'Declaring belief in One God and in Prophet Muhammad (peace be upon him) as His messenger',
    'It is the first pillar and a declaration of faith.',
    'rukun-islam',
  ),
  c(
    'solat',
    'Solat',
    'Which pillar is about praying five times every day?',
    'Performing the five daily prayers',
    'Muslims do this at set times each day.',
    'rukun-islam',
  ),
  c(
    'zakat',
    'Zakat',
    'Which pillar is about giving a part of your wealth to people in need?',
    'Giving a set part of wealth to those in need',
    'It is about sharing with others.',
    'rukun-islam',
  ),
  c(
    'puasa',
    'Puasa',
    'Which pillar is about not eating or drinking from dawn to sunset during Ramadan?',
    'Fasting during the month of Ramadan',
    'It happens during one special month each year.',
    'rukun-islam',
  ),
  c(
    'haji',
    'Haji',
    'Which pillar is a journey to Mecca for those who are able?',
    'Making the pilgrimage to Mecca for those who are able',
    'It is a special journey to Mecca.',
    'rukun-islam',
  ),
  c(
    'allah',
    'Beriman kepada Allah',
    'Which pillar of faith is about believing in Allah, the One God?',
    'Believing in Allah, the One God',
    'It is the first pillar of faith.',
    'rukun-iman',
  ),
  c(
    'malaikat',
    'Malaikat',
    'Which pillar of faith is about believing in the angels?',
    'Believing in the angels created by Allah',
    'Think of beings created by Allah to follow His commands.',
    'rukun-iman',
  ),
  c(
    'kitab',
    'Kitab',
    'Which pillar of faith is about believing in the holy books sent by Allah?',
    'Believing in the holy books sent by Allah',
    'Think of books that give guidance.',
    'rukun-iman',
  ),
  c(
    'rasul',
    'Rasul',
    'Which pillar of faith is about believing in the messengers of Allah?',
    'Believing in the messengers sent by Allah',
    'Think of the prophets who brought guidance.',
    'rukun-iman',
  ),
  c(
    'akhirat',
    'Hari Akhirat',
    'Which pillar of faith is about believing in the Last Day?',
    'Believing in the Last Day and the life after this world',
    'It is about what comes after this life.',
    'rukun-iman',
  ),
  c(
    'qada',
    'Qada dan Qadar',
    'Which pillar of faith is about believing that Allah knows and decrees all things?',
    "Believing in Allah's decree and knowledge of all things",
    'It is the sixth pillar of faith.',
    'rukun-iman',
  ),
];

export const ISLAM_IDS = ['syahadah', 'solat', 'zakat', 'puasa', 'haji'];
export const IMAN_IDS = ['allah', 'malaikat', 'kitab', 'rasul', 'akhirat', 'qada'];

export const GROUPS: GroupDef[] = [
  { id: 'rukun-islam', label: 'Rukun Islam' },
  { id: 'rukun-iman', label: 'Rukun Iman' },
];

/** Provisional thresholds (RW-2). They have not been reviewed by an educator. */
const eventually: ObjectiveRule = { type: 'all_items_eventually_correct' };
const withRatio = (min: number): ObjectiveRule => ({
  type: 'all_of',
  rules: [eventually, { type: 'min_first_try_ratio', min }],
});
const withMaxTries = (max: number): ObjectiveRule => ({
  type: 'all_of',
  rules: [eventually, { type: 'max_tries_per_item', max }],
});

export const LEVELS: LevelDef[] = [
  {
    id: 'faith-village-1',
    worldId: 'faith-village',
    order: 1,
    title: 'Discover the Five Pillars of Islam',
    objective: 'Name the five pillars of Islam and say what each one is about.',
    discoverTitle: 'The Five Pillars of Islam',
    discoverStyle: 'cards',
    discoverConceptIds: ISLAM_IDS,
    playType: 'quick-tap',
    playConceptIds: ISLAM_IDS,
    objectiveRule: withRatio(0.6),
    objectiveProvisional: true,
    noReviewStar: false,
    minItems: 3,
    maxItems: 5,
  },
  {
    id: 'faith-village-2',
    worldId: 'faith-village',
    order: 2,
    title: 'Match the Pillars of Islam',
    objective: 'Match each pillar of Islam with what it means.',
    discoverTitle: 'Remember the five pillars',
    discoverStyle: 'recap',
    discoverConceptIds: ISLAM_IDS,
    playType: 'match-pair',
    playConceptIds: ISLAM_IDS,
    objectiveRule: withMaxTries(2),
    objectiveProvisional: true,
    noReviewStar: true,
    minItems: 3,
    maxItems: 5,
  },
  {
    id: 'faith-village-3',
    worldId: 'faith-village',
    order: 3,
    title: 'Discover the Six Pillars of Faith',
    objective: 'Name the six pillars of faith and say what each one is about.',
    discoverTitle: 'The Six Pillars of Faith',
    discoverStyle: 'cards',
    discoverConceptIds: IMAN_IDS,
    playType: 'quick-tap',
    playConceptIds: IMAN_IDS,
    objectiveRule: withRatio(0.5),
    objectiveProvisional: true,
    noReviewStar: false,
    minItems: 3,
    maxItems: 6,
  },
  {
    id: 'faith-village-4',
    worldId: 'faith-village',
    order: 4,
    title: 'Match the Pillars of Faith',
    objective: 'Match each pillar of faith with what it means.',
    discoverTitle: 'Remember the six pillars of faith',
    discoverStyle: 'recap',
    discoverConceptIds: IMAN_IDS,
    playType: 'match-pair',
    playConceptIds: IMAN_IDS,
    objectiveRule: withMaxTries(2),
    objectiveProvisional: true,
    noReviewStar: true,
    minItems: 3,
    maxItems: 6,
  },
  {
    id: 'faith-village-5',
    worldId: 'faith-village',
    order: 5,
    title: 'Faith Knowledge Challenge',
    objective: 'Sort pillars into Rukun Islam and Rukun Iman.',
    discoverTitle: 'Two groups of pillars',
    discoverStyle: 'recap',
    discoverConceptIds: [...ISLAM_IDS, ...IMAN_IDS],
    playType: 'sort',
    playConceptIds: ['syahadah', 'malaikat', 'solat', 'kitab', 'puasa', 'akhirat'],
    groups: GROUPS,
    objectiveRule: withRatio(4 / 6),
    objectiveProvisional: true,
    noReviewStar: true,
    minItems: 4,
    maxItems: 6,
  },
];

/**
 * Match-board levels. New text in titles and objectives is pending owner sign-off (OD-14, OD-15).
 * Board layouts: '#' playable, '.' void, 'c' cloud. Every layout holds a straight run of four swappable cells.
 */
const board = (layout: string[], maxConceptKinds: 2 | 3, specials: boolean, seed: number): BoardConfig => ({
  layout,
  maxConceptKinds,
  fillerKinds: 2,
  specials,
  seed,
});

const matchLevel = (
  order: number,
  title: string,
  objective: string,
  discoverTitle: string,
  discoverConceptIds: string[],
  playConceptIds: string[],
  objectiveRule: ObjectiveRule,
  noReviewStar: boolean,
  minItems: number,
  maxItems: number,
  boardConfig: BoardConfig,
): LevelDef => ({
  id: `faith-village-${order}`,
  worldId: 'faith-village',
  order,
  title,
  objective,
  discoverTitle,
  discoverStyle: 'recap',
  discoverConceptIds,
  playType: 'match-board',
  playConceptIds,
  objectiveRule,
  objectiveProvisional: true,
  noReviewStar,
  minItems,
  maxItems,
  board: boardConfig,
});

const LEVEL_5 = LEVELS[4]!;

export const MATCH_LEVELS: LevelDef[] = [
  matchLevel(
    6,
    'Match the Pillars of Islam on the Board',
    'Find each pillar of Islam on the board.',
    'Remember the five pillars',
    ISLAM_IDS,
    ISLAM_IDS,
    withRatio(0.5),
    false,
    3,
    5,
    board(['#####', '#####', '#####', '#####', '#####'], 2, false, 1006),
  ),
  matchLevel(
    7,
    'Match the Pillars of Faith on the Board',
    'Find each pillar of faith on the board.',
    'Remember the six pillars of faith',
    IMAN_IDS,
    IMAN_IDS,
    withRatio(0.5),
    false,
    3,
    6,
    board(['######', '######', '######', '######', '######', '######'], 2, false, 1007),
  ),
  matchLevel(
    8,
    'Pillars of Islam Board Challenge',
    'Find each pillar of Islam on a board with clouds.',
    'Remember the five pillars',
    ISLAM_IDS,
    ISLAM_IDS,
    withMaxTries(3),
    true,
    3,
    5,
    board(['######', '#c##c#', '######', '######', '#c##c#', '######'], 3, true, 1008),
  ),
  matchLevel(
    9,
    'Pillars of Faith Board Challenge',
    'Find each pillar of faith on a shaped board.',
    'Remember the six pillars of faith',
    IMAN_IDS,
    IMAN_IDS,
    withMaxTries(3),
    true,
    3,
    6,
    board(['.####.', '######', '######', '######', '######', '######', '.####.'], 3, true, 1009),
  ),
  matchLevel(
    10,
    'Faith Knowledge Board',
    'Find the pillars on the biggest board.',
    'Two groups of pillars',
    [...ISLAM_IDS, ...IMAN_IDS],
    LEVEL_5.playConceptIds,
    withRatio(4 / 6),
    true,
    4,
    6,
    board(['.#####.', '#######', '##c#c##', '#######', '##c#c##', '#######', '.#####.'], 3, true, 1010),
  ),
];

/** The five legacy levels plus the match-board levels. `LEVELS` alone stays the web app's list. */
export const ALL_LEVELS: LevelDef[] = [...LEVELS, ...MATCH_LEVELS];

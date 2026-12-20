/**
 * Words and word starts that no generated or authored child-facing text may contain.
 * Matched as `\b<prefix>`, case-insensitive. Shared by the API safety filter and the game content validator.
 */
export const BANNED_PREFIXES: readonly string[] = [
  'adhd', 'diagnos', 'disorder', 'deficit', 'symptom', 'therap', 'treat', 'medic', 'doctor', 'patient',
  'distract', 'lazy', 'stupid', 'dumb', 'slow', 'wrong', 'fail', 'bad', 'punish', 'mistake', 'careless',
  'allah', 'god', 'prophet', 'muhammad', 'quran', 'koran', 'surah', 'ayah', 'ayat', 'verse', 'hadith',
  'sunnah', 'fatwa', 'ruling', 'haram', 'halal', 'sin', 'heaven', 'hell', 'jannah', 'angel', 'pray',
  'worship', 'faith', 'holy', 'sacred', 'reward from', 'blessing', 'bless',
];

import type { JourneyId, World } from '../types';

export const JOURNEYS: { id: JourneyId; name: string; subtitle: string }[] = [
  { id: 'A', name: 'Journey A: Islamic Studies', subtitle: 'Faith, prayer, Ramadan, Eid, Hajj and good manners' },
  { id: 'B', name: 'Journey B: Quran Reading', subtitle: 'Letters, sounds, reading and short surahs' },
];

/** Topics are taken from the teammate's world list. Only Faith Village is playable in this demo. */
export const WORLDS: World[] = [
  { id: 'faith-village', journey: 'A', name: 'Faith Village', topics: 'Rukun Islam and Rukun Iman', initial: 'playable', icon: 'village', palette: { sky: '#cdeedd', ground: '#4fb286', accent: '#f2b84b', ink: '#16543a' }, x: 28, y: 11 },
  { id: 'prayer-garden', journey: 'A', name: 'Prayer Garden', topics: 'Wuduk, Rukun Solat and bacaan solat', initial: 'clouded', revealedBy: 'faith-village-5', icon: 'garden', palette: { sky: '#d9f1f2', ground: '#3aa7a7', accent: '#f08fb0', ink: '#14535a' }, x: 70, y: 26 },
  { id: 'ramadan-valley', journey: 'A', name: 'Ramadan Valley', topics: 'Fasting and Ramadan practices', initial: 'clouded', icon: 'valley', palette: { sky: '#dcdcf7', ground: '#6c6bd1', accent: '#f6d15b', ink: '#2b2a7a' }, x: 30, y: 42 },
  { id: 'eid-village', journey: 'A', name: 'Eid Village', topics: 'Hari Raya, zakat and appropriate practices', initial: 'clouded', icon: 'lantern', palette: { sky: '#ffe5d0', ground: '#f08a4b', accent: '#e8576b', ink: '#7a3410' }, x: 72, y: 58 },
  { id: 'hajj-journey', journey: 'A', name: 'Hajj Journey', topics: 'Introduction to Hajj and Umrah', initial: 'clouded', icon: 'journey', palette: { sky: '#f5ead2', ground: '#c9a15a', accent: '#5a8fb0', ink: '#664a15' }, x: 28, y: 74 },
  { id: 'kindness-kingdom', journey: 'A', name: 'Kindness Kingdom', topics: 'Islamic manners, values and daily behaviour', initial: 'clouded', icon: 'kingdom', palette: { sky: '#f2dcf2', ground: '#b866c4', accent: '#f7a8c4', ink: '#5a1d66' }, x: 62, y: 88 },

  { id: 'letter-island', journey: 'B', name: 'Letter Island', topics: 'Iqra 1', initial: 'preview', icon: 'island', palette: { sky: '#d3ecfb', ground: '#4aa3d8', accent: '#ffd36b', ink: '#10456b' }, x: 30, y: 11 },
  { id: 'sound-forest', journey: 'B', name: 'Sound Forest', topics: 'Iqra 2 to 3', initial: 'clouded', icon: 'forest', palette: { sky: '#d8efd3', ground: '#58a65a', accent: '#e9a23b', ink: '#1f5224' }, x: 70, y: 30 },
  { id: 'reading-mountain', journey: 'B', name: 'Reading Mountain', topics: 'Iqra 4 to 6', initial: 'clouded', icon: 'mountain', palette: { sky: '#e0e3ef', ground: '#7d86b3', accent: '#f08a8a', ink: '#2b3159' }, x: 30, y: 50 },
  { id: 'juz-amma-garden', journey: 'B', name: 'Juz Amma Garden', topics: 'Introduction to reading short surahs', initial: 'clouded', icon: 'bloom', palette: { sky: '#f1f5cf', ground: '#a3c24a', accent: '#f26b8a', ink: '#46550f' }, x: 70, y: 70 },
  { id: 'quran-journey', journey: 'B', name: 'Quran Journey', topics: 'Progressive Quran reading', initial: 'clouded', icon: 'path', palette: { sky: '#d2dcf2', ground: '#3f5fb0', accent: '#ffd36b', ink: '#142a63' }, x: 40, y: 88 },
];

export function worldById(id: string): World | undefined {
  return WORLDS.find((w) => w.id === id);
}

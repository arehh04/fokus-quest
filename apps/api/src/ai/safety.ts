// Safety rules for anything an LLM writes in Fokus Quest.
// The LLM may only re-word an approved, generic encouragement sentence.
// Anything that fails these checks is thrown away and the approved sentence is used instead.

/** Situations the Coach Agent can ask to re-word. Nothing else is accepted. */
export const CONTEXTS: ReadonlySet<string> = new Set([
  'correct',
  'tryAgain',
  'levelComplete',
  'nudge',
  'simplified',
  'break',
  'resume',
  'review',
]);

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

// Religious, clinical and negative words. The LLM must never add religious content,
// rulings or medical language, and must never sound negative about a child.
const BANNED = [
  'adhd', 'diagnos', 'disorder', 'deficit', 'symptom', 'therap', 'treat', 'medic', 'doctor', 'patient',
  'distract', 'lazy', 'stupid', 'dumb', 'slow', 'wrong', 'fail', 'bad', 'punish', 'mistake', 'careless',
  'allah', 'god', 'prophet', 'muhammad', 'quran', 'koran', 'surah', 'ayah', 'ayat', 'verse', 'hadith',
  'sunnah', 'fatwa', 'ruling', 'haram', 'halal', 'sin', 'heaven', 'hell', 'jannah', 'angel', 'pray',
  'worship', 'faith', 'holy', 'sacred', 'reward from', 'blessing', 'bless',
];

const MAX_BASE = 160;
const MAX_OUT = 140;

function hasBanned(text: string): string | null {
  const lower = text.toLowerCase();
  return BANNED.find((w) => new RegExp(`\\b${w}`, 'i').test(lower)) ?? null;
}

/** Validates the approved sentence the client wants re-worded. Returns an error string or null. */
export function checkBase(context: unknown, baseText: unknown): string | null {
  if (typeof context !== 'string' || !CONTEXTS.has(context)) return 'unknown context';
  if (typeof baseText !== 'string' || !baseText.trim()) return 'missing text';
  if (baseText.length > MAX_BASE) return 'text too long';
  if (ARABIC.test(baseText)) return 'arabic script is not allowed';
  if (/https?:|www\.|@|\d{3,}/i.test(baseText)) return 'links, emails and long numbers are not allowed';
  return null;
}

export type OutputCheck = { ok: true; text: string } | { ok: false; reason: string };

/**
 * Cleans and checks LLM output.
 * The output must be short, plain, positive English with no religious or clinical content.
 */
export function checkOutput(raw: unknown): OutputCheck {
  if (typeof raw !== 'string') return { ok: false, reason: 'no text' };
  const text = raw.trim().replace(/^["'“”‘’\s]+|["'“”‘’\s]+$/g, '').replace(/\s+/g, ' ');
  if (!text) return { ok: false, reason: 'empty' };
  if (text.length > MAX_OUT) return { ok: false, reason: 'too long' };
  if (ARABIC.test(text)) return { ok: false, reason: 'arabic script' };
  if (/[<>{}[\]`*#_|\\]/.test(text)) return { ok: false, reason: 'markup' };
  if (/https?:|www\.|@/i.test(text)) return { ok: false, reason: 'link or email' };
  if (/\?/.test(text)) return { ok: false, reason: 'asks the child a question' };
  if ((text.match(/[.!]/g) ?? []).length > 2) return { ok: false, reason: 'more than two sentences' };
  if (!/^[\p{L}\p{N}\s.,!'’-]+$/u.test(text)) return { ok: false, reason: 'unexpected characters' };
  const banned = hasBanned(text);
  if (banned) return { ok: false, reason: `banned word: ${banned}` };
  return { ok: true, text };
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/** The instruction sent to the model. It never contains player data. */
export function buildMessages(context: string, baseText: string): ChatMessage[] {
  return [
    {
      role: 'system',
      content:
        "You re-word one short encouragement sentence for a calm children's learning game (ages 6 to 10). " +
        'Keep the same meaning, warm and simple, at most 18 words, one or two short sentences. ' +
        'Do not add facts, religious content, names, numbers, questions, advice or emojis. ' +
        'Never mention mistakes in a negative way. Reply with the sentence only.',
    },
    { role: 'user', content: `Situation: ${context}. Sentence: ${baseText}` },
  ];
}

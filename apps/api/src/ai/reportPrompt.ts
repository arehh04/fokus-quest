import type { ReportFacts } from '@fokus-quest/shared/agents/report';
import type { ChatMessage } from './safety';

const SYSTEM = [
  'You write a short introduction for a parent or teacher about one play session of a children\'s learning game.',
  'Use only the facts in the JSON the user sends. Do not add any other number, name or fact.',
  'Write at most two sentences and at most 220 characters, in plain, warm, factual English.',
  'Refer to the child only as "the player". Do not ask questions.',
  'Do not use medical, clinical, diagnostic or assessment language. Do not compare the child with others or predict the future.',
  'Do not add religious content, rulings or Arabic text. Name only concepts that appear in the facts.',
  'Do not use links, markup, lists or quotation marks. Reply with the introduction text only.',
].join(' ');

/** Messages for the report introduction. The only data sent is the facts object: counts, approved titles, adaptation kinds. */
export function buildReportMessages(facts: ReportFacts): ChatMessage[] {
  const payload = {
    levelsCompleted: facts.levelsCompleted,
    firstTryCorrect: facts.firstTryCorrect,
    answers: facts.answers,
    breaksTaken: facts.breaksTaken,
    minutes: facts.minutes,
    practised: facts.practised,
    revisitNext: facts.revisitNext,
    adaptations: facts.adaptations,
  };
  return [
    { role: 'system', content: SYSTEM },
    { role: 'user', content: JSON.stringify(payload) },
  ];
}

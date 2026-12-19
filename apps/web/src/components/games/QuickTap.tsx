import { useState } from 'react';
import type { Concept } from '@fokus-quest/shared/types';
import { orderedOptions } from '@fokus-quest/shared/agents/contentAgent';
import { coachMessage } from '@fokus-quest/shared/agents/coachAgent';

interface Props {
  concepts: Concept[];
  pool: Concept[];
  optionCount: number;
  hintsOffered: boolean;
  onAttempt: (conceptId: string, correct: boolean) => void;
  onFinish: () => void;
}

/** Quick Tap: tap the correct answer. Wrong taps never cost anything. */
export default function QuickTap({ concepts, pool, optionCount, hintsOffered, onAttempt, onFinish }: Props) {
  const [index, setIndex] = useState(0);
  const [wrong, setWrong] = useState<string[]>([]);
  const [answered, setAnswered] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [message, setMessage] = useState('');
  const [count, setCount] = useState(0);

  const concept = concepts[index];
  const options = orderedOptions(concept, pool, optionCount);
  const last = index === concepts.length - 1;

  function choose(id: string) {
    const ok = id === concept.id;
    setCount((n) => n + 1);
    onAttempt(concept.id, ok);
    if (ok) {
      setAnswered(true);
      setMessage(`${coachMessage('correct', count)} ${concept.text}`);
    } else {
      setWrong((w) => [...w, id]);
      setMessage(coachMessage('tryAgain', count));
    }
  }

  function next() {
    if (last) {
      onFinish();
      return;
    }
    setIndex(index + 1);
    setWrong([]);
    setAnswered(false);
    setShowHint(false);
    setMessage('');
  }

  return (
    <section className="game quick-tap-game" aria-labelledby="qt-prompt">
      <p className="step-count">
        Question {index + 1} of {concepts.length}
      </p>
      <span className="item-progress" aria-hidden="true"><i style={{ width: `${((index + (answered ? 1 : 0)) / concepts.length) * 100}%` }} /></span>
      <h2 id="qt-prompt" className="prompt">
        {concept.prompt}
      </h2>
      <div className="options" role="group" aria-label="Answer choices">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            className={`option${wrong.includes(o.id) ? ' tried' : ''}${answered && o.id === concept.id ? ' right' : ''}`}
            disabled={answered || wrong.includes(o.id)}
            onClick={() => choose(o.id)}
          >
            <span className="token-mark" aria-hidden="true" />
            <span>{o.title}</span>
          </button>
        ))}
      </div>
      {hintsOffered && !answered && (
        <button type="button" className="btn ghost" onClick={() => setShowHint((v) => !v)}>
          {showHint ? 'Hide hint' : 'Need a hint?'}
        </button>
      )}
      {showHint && !answered && <p className="hint">Hint: {concept.hint}</p>}
      <p className="feedback" aria-live="polite">
        {message}
      </p>
      {answered && (
        <button type="button" className="btn primary" onClick={next}>
          {last ? 'Continue' : 'Next question'}
        </button>
      )}
    </section>
  );
}

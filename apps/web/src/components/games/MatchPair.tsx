import { useEffect, useRef, useState } from 'react';
import type { Concept } from '@fokus-quest/shared/types';
import { stableHash } from '@fokus-quest/shared/agents/contentAgent';
import { coachMessage } from '@fokus-quest/shared/agents/coachAgent';
import { Button, Card, ProgressBar } from '../../ui';
import '../../screens/play.css';

interface Props {
  concepts: Concept[];
  simplified: boolean;
  hintsOffered: boolean;
  onAttempt: (conceptId: string, correct: boolean) => void;
  onFinish: () => void;
}

type Pick = { side: 'L' | 'R'; id: string } | null;

/** Match the Pair: match each concept with its meaning. Wrong matches simply do not stick. */
export default function MatchPair({ concepts, simplified, hintsOffered, onAttempt, onFinish }: Props) {
  const [matched, setMatched] = useState<string[]>([]);
  const [selected, setSelected] = useState<Pick>(null);
  const [message, setMessage] = useState('Tap a pillar, then tap what it means.');
  const [hintId, setHintId] = useState<string | null>(null);
  const [count, setCount] = useState(0);

  const remaining = concepts.filter((c) => !matched.includes(c.id));
  const visible = simplified ? remaining.slice(0, 3) : remaining;
  const left = visible;
  const right = [...visible].sort((a, b) => stableHash(`m${a.id}`) - stableHash(`m${b.id}`));
  const done = remaining.length === 0;
  const continueRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (done) continueRef.current?.focus();
  }, [done]);

  function pick(side: 'L' | 'R', id: string) {
    if (!selected || selected.side === side) {
      setSelected({ side, id });
      return;
    }
    const leftId = side === 'R' ? selected.id : id;
    const rightId = side === 'R' ? id : selected.id;
    setCount((n) => n + 1);
    if (leftId === rightId) {
      setMatched((m) => [...m, leftId]);
      setHintId(null);
      onAttempt(leftId, true);
      setMessage(coachMessage('correct', count));
    } else {
      onAttempt(leftId, false);
      setMessage(coachMessage('tryAgain', count));
    }
    setSelected(null);
  }

  function showHint() {
    const target = remaining[0];
    if (target) {
      setHintId(target.id);
      setMessage(`Hint: ${target.hint}`);
    }
  }

  return (
    <section className="game match-game" aria-labelledby="mp-title">
      <p className="step-count">
        {matched.length} of {concepts.length} matched
      </p>
      <ProgressBar value={matched.length} max={concepts.length} label="Pairs matched" />
      <h2 id="mp-title" className="prompt">
        Match each pillar with what it means
      </h2>
      {!done && (
        <div className="mp-cols">
          <div className="mp-col" role="group" aria-label="Pillars">
            {left.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`tile${selected?.side === 'L' && selected.id === c.id ? ' selected' : ''}${hintId === c.id ? ' hinted' : ''}`}
                onClick={() => pick('L', c.id)}
                aria-pressed={selected?.side === 'L' && selected.id === c.id}
              >
                {c.title}
              </button>
            ))}
          </div>
          <div className="mp-col" role="group" aria-label="Meanings">
            {right.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`tile small${selected?.side === 'R' && selected.id === c.id ? ' selected' : ''}${hintId === c.id ? ' hinted' : ''}`}
                onClick={() => pick('R', c.id)}
                aria-pressed={selected?.side === 'R' && selected.id === c.id}
              >
                {c.meaning}
              </button>
            ))}
          </div>
        </div>
      )}
      {matched.length > 0 && (
        <Card className="matched-card">
          <ul className="matched-list" aria-label="Matched pairs">
            {concepts
              .filter((c) => matched.includes(c.id))
              .map((c) => (
                <li key={c.id}>
                  <strong>{c.title}</strong>: {c.meaning}
                </li>
              ))}
          </ul>
        </Card>
      )}
      {hintsOffered && !done && (
        <Button variant="quiet" onClick={showHint}>
          Need a hint?
        </Button>
      )}
      <p className="feedback" aria-live="polite">
        {message}
      </p>
      {done && (
        <Button ref={continueRef} onClick={onFinish}>
          Continue
        </Button>
      )}
    </section>
  );
}

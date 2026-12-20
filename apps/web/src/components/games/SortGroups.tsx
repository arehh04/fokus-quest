import { useEffect, useRef, useState } from 'react';
import type { Concept, GroupDef } from '@fokus-quest/shared/types';
import { coachMessage } from '@fokus-quest/shared/agents/coachAgent';
import { Button, ProgressBar } from '../../ui';
import '../../screens/play.css';

interface Props {
  concepts: Concept[];
  groups: GroupDef[];
  simplified: boolean;
  hintsOffered: boolean;
  onAttempt: (conceptId: string, correct: boolean) => void;
  onFinish: () => void;
}

/** Sort into Groups: tap a pillar, then tap the group it belongs to. */
export default function SortGroups({ concepts, groups, simplified, hintsOffered, onAttempt, onFinish }: Props) {
  const [sorted, setSorted] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [message, setMessage] = useState('Tap a pillar, then tap the group it belongs to.');
  const [count, setCount] = useState(0);

  const pending = concepts.filter((c) => !sorted[c.id]);
  const visible = simplified ? pending.slice(0, 3) : pending;
  const selectedConcept = concepts.find((c) => c.id === selected);
  const done = pending.length === 0;
  const continueRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (done) continueRef.current?.focus();
  }, [done]);

  function putIn(groupId: string) {
    if (!selectedConcept) {
      setMessage('Choose a pillar first.');
      return;
    }
    setCount((n) => n + 1);
    if (selectedConcept.group === groupId) {
      setSorted((s) => ({ ...s, [selectedConcept.id]: groupId }));
      onAttempt(selectedConcept.id, true);
      setMessage(`${coachMessage('correct', count)} ${selectedConcept.title} belongs here.`);
      setSelected(null);
      setShowHint(false);
    } else {
      onAttempt(selectedConcept.id, false);
      setMessage(`${coachMessage('tryAgain', count)} Try the other group.`);
    }
  }

  return (
    <section className="game sort-game" aria-labelledby="sg-title">
      <p className="step-count">
        {concepts.length - pending.length} of {concepts.length} sorted
      </p>
      <ProgressBar value={concepts.length - pending.length} max={concepts.length} label="Pillars sorted" />
      <h2 id="sg-title" className="prompt">
        Sort each pillar into its group
      </h2>
      {!done && (
        <div className="options" role="group" aria-label="Pillars to sort">
          {visible.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`option${selected === c.id ? ' selected' : ''}`}
              aria-pressed={selected === c.id}
              onClick={() => {
                setSelected(c.id);
                setShowHint(false);
              }}
            >
              {c.title}
            </button>
          ))}
        </div>
      )}
      <div className="sg-groups">
        {groups.map((g) => (
          <button key={g.id} type="button" className="group-box" onClick={() => putIn(g.id)} disabled={done}>
            <span className="group-name">{g.label}</span>
            <span className="group-items">
              {concepts
                .filter((c) => sorted[c.id] === g.id)
                .map((c) => c.title)
                .join(', ') || 'Drop pillars here'}
            </span>
          </button>
        ))}
      </div>
      {hintsOffered && selectedConcept && (
        <Button variant="quiet" onClick={() => setShowHint((v) => !v)} aria-expanded={showHint}>
          {showHint ? 'Hide hint' : 'Need a hint?'}
        </Button>
      )}
      {showHint && selectedConcept && <p className="hint">Hint: {selectedConcept.hint}</p>}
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

import { useEffect, useRef, useState } from 'react';
import type { Concept } from '@fokus-quest/shared/types';
import { orderedOptions } from '@fokus-quest/shared/agents/contentAgent';
import { coachMessage } from '@fokus-quest/shared/agents/coachAgent';
import { Button, Card, IconButton, ProgressBar } from '../../ui';
import { PendingBadge } from '../Bits';
import { Icon } from '../art/Art';
import '../../screens/play.css';

interface Props {
  concepts: Concept[];
  pool: Concept[];
  optionCount: number;
  hintsOffered: boolean;
  onAttempt: (conceptId: string, correct: boolean) => void;
  onFinish: () => void;
  /** Opens the break screen. */
  onPause?: () => void;
  /** Leaves the level. */
  onExit?: () => void;
  /** Total XP shown beside the question count. */
  xp?: number;
  /** Message from the Focus or Coach Agent (for example "I made this a little easier"). */
  coach?: string;
  /** "Play" or "Review", shown in the progress pill. */
  stageLabel?: string;
}

/** Most answers shown at once. */
const MAX_OPTIONS = 3;

/** Reads English text aloud with the browser's built-in voice. Never used for Arabic. */
function speak(text: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-GB';
  u.rate = 0.92;
  window.speechSynthesis.speak(u);
}

/**
 * Quick Tap: choose an answer, then Check Answer.
 * Wrong answers never cost anything; they are simply greyed out.
 */
export default function QuickTap({
  concepts,
  pool,
  optionCount,
  hintsOffered,
  onAttempt,
  onFinish,
  onPause,
  onExit,
  xp = 0,
  coach,
  stageLabel = 'Play',
}: Props) {
  const [index, setIndex] = useState(0);
  const [wrong, setWrong] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [answered, setAnswered] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [message, setMessage] = useState('');
  const [count, setCount] = useState(0);
  const promptRef = useRef<HTMLHeadingElement>(null);
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => () => {
    if (canSpeak) window.speechSynthesis.cancel();
  }, [canSpeak]);

  // A new question moves focus to its prompt so screen reader and keyboard users start in the right place.
  useEffect(() => {
    if (index > 0) promptRef.current?.focus();
  }, [index]);

  const concept = concepts[index];
  const options = orderedOptions(concept, pool, Math.min(optionCount, MAX_OPTIONS));
  const last = index === concepts.length - 1;
  const done = index + (answered ? 1 : 0);

  function check() {
    if (answered) {
      next();
      return;
    }
    if (!selected) return;
    const ok = selected === concept.id;
    setCount((n) => n + 1);
    onAttempt(concept.id, ok);
    if (ok) {
      setAnswered(true);
      setMessage(`${coachMessage('correct', count)} ${concept.text}`);
    } else {
      setWrong((w) => [...w, selected]);
      setSelected(null);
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
    setSelected(null);
    setAnswered(false);
    setShowHint(false);
    setMessage('');
  }

  return (
    <section className="qt" aria-labelledby="qt-prompt">
      <div className="qt-top">
        {onExit && (
          <IconButton label="Exit level" onClick={onExit} icon={<Icon name="close" size={22} />} />
        )}
        <p className="qt-count">
          {stageLabel === 'Play' ? '' : `${stageLabel} · `}Question {index + 1} of {concepts.length}
        </p>
        <span className="qt-xp" aria-label={`${xp} experience points`}>
          {xp} XP
        </span>
        {onPause && (
          <IconButton label="Take a break" onClick={onPause} icon={<Icon name="pause" size={22} />} />
        )}
      </div>
      <ProgressBar value={done} max={concepts.length} label="Questions answered" />

      <Card className={`qt-card${answered ? ' answered' : ''}`}>
        <h2 id="qt-prompt" ref={promptRef} tabIndex={-1} className="qt-prompt">
          {concept.prompt}
        </h2>
        <div className="qt-actions">
          <Button variant="quiet" disabled={!canSpeak} onClick={() => speak(concept.prompt)}>
            Read the question aloud
          </Button>
          {hintsOffered && !answered && (
            <Button variant="quiet" onClick={() => setShowHint((v) => !v)} aria-expanded={showHint}>
              {showHint ? 'Hide hint' : 'Need a hint?'}
            </Button>
          )}
        </div>
        <div className="qt-feedback" aria-live="polite">
          {coach && <p className="qt-coach">{coach}</p>}
          {showHint && !answered && <p className="hint">Hint: {concept.hint}</p>}
          {message && <p className="feedback">{message}</p>}
        </div>
      </Card>

      <div className="qt-options" role="group" aria-label="Answer choices">
        {options.map((o) => {
          const tried = wrong.includes(o.id);
          const right = answered && o.id === concept.id;
          return (
            <button
              key={o.id}
              type="button"
              className={`qt-option${tried ? ' tried' : ''}${right ? ' right' : ''}`}
              aria-pressed={selected === o.id}
              disabled={answered || tried}
              onClick={() => setSelected(o.id)}
            >
              {o.title}
            </button>
          );
        })}
      </div>
      {options.length < MAX_OPTIONS && <p className="qt-gentle">Gentle mode: fewer choices</p>}

      <Button disabled={!answered && !selected} onClick={check}>
        {answered ? (last ? 'Continue' : 'Next question') : 'Check Answer'}
      </Button>
      <PendingBadge />
    </section>
  );
}

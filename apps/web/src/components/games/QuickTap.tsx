import { useEffect, useState } from 'react';
import type { Concept } from '@fokus-quest/shared/types';
import { orderedOptions } from '@fokus-quest/shared/agents/contentAgent';
import { coachMessage } from '@fokus-quest/shared/agents/coachAgent';
import { sceneUrl } from '../SceneScreens';
import { PendingBadge } from '../Bits';
import Ambient from '../art/Ambient';

interface Props {
  concepts: Concept[];
  pool: Concept[];
  optionCount: number;
  hintsOffered: boolean;
  onAttempt: (conceptId: string, correct: boolean) => void;
  onFinish: () => void;
  /** Opens the break screen (the drawn pause button). */
  onPause?: () => void;
  /** Leaves the level. */
  onExit?: () => void;
  /** Total XP shown on the drawn XP badge. */
  xp?: number;
  /** Message from the Focus or Coach Agent (for example "I made this a little easier"). */
  coach?: string;
  /** "Play" or "Review", shown in the progress pill. */
  stageLabel?: string;
}

/** The three drawn answer frames in the artwork (coral, gold, teal), top to bottom. */
const SLOTS = ['s1', 's2', 's3'] as const;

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
 * Quick Tap, drawn as the illustrated quiz screen: choose an answer, then Check Answer.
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
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => () => {
    if (canSpeak) window.speechSynthesis.cancel();
  }, [canSpeak]);

  const concept = concepts[index];
  const options = orderedOptions(concept, pool, Math.min(optionCount, SLOTS.length));
  const last = index === concepts.length - 1;
  const done = index + (answered ? 1 : 0);
  const long = concept.prompt.length > 90 ? ' long' : concept.prompt.length > 60 ? ' mid' : '';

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
    <section className="photo-scene quiz-stage" aria-labelledby="qt-prompt">
      <div className="photo-backdrop" style={{ backgroundImage: `url(${sceneUrl('scenes/quiz.jpg')})` }} aria-hidden="true" />
      <div className="photo-frame">
        <img src={sceneUrl('scenes/quiz.jpg')} alt="" draggable={false} />
        <Ambient kind="scene" />

        {onPause && (
          <button type="button" className="hotspot q-pause" aria-label="Take a break" onClick={onPause} />
        )}

        {onExit && (
          <button type="button" className="q-exit" aria-label="Exit level" onClick={onExit}>
            Exit
          </button>
        )}

        <div className="q-progress">
          <span className="q-progress-fill" style={{ width: `${Math.max(8, (done / concepts.length) * 100)}%` }} />
          <span className="step-count">
            {stageLabel === 'Play' ? '' : `${stageLabel} · `}Question {index + 1} of {concepts.length}
          </span>
        </div>

        <span className="q-xp" aria-label={`${xp} experience points`}>
          <b>{xp}</b>
        </span>

        <button
          type="button"
          className="hotspot q-speak"
          aria-label="Read the question aloud"
          disabled={!canSpeak}
          onClick={() => speak(concept.prompt)}
        />

        <span className="q-cover q-cover-top" aria-hidden="true" />
        <div className={`q-card${answered ? ' answered' : ''}`}>
          <h2 id="qt-prompt" className={`q-prompt${long}`}>
            {concept.prompt}
          </h2>
          {hintsOffered && !answered && (
            <button type="button" className="q-hint-btn" onClick={() => setShowHint((v) => !v)}>
              {showHint ? 'Hide hint' : 'Need a hint?'}
            </button>
          )}
          {(message || coach || showHint) && (
            <div className="q-bubble" aria-live="polite">
              {coach && <p className="q-coach">{coach}</p>}
              {showHint && !answered && <p className="hint">Hint: {concept.hint}</p>}
              {message && <p className="feedback">{message}</p>}
            </div>
          )}
        </div>

        <div className="q-options" role="group" aria-label="Answer choices">
          {options.map((o, i) => {
            const tried = wrong.includes(o.id);
            const right = answered && o.id === concept.id;
            return (
              <button
                key={o.id}
                type="button"
                className={`option q-option ${SLOTS[i]}${selected === o.id ? ' selected' : ''}${tried ? ' tried' : ''}${right ? ' right' : ''}`}
                aria-pressed={selected === o.id}
                disabled={answered || tried}
                onClick={() => setSelected(o.id)}
              >
                {o.title}
              </button>
            );
          })}
          {options.length < SLOTS.length && (
            <span className={`q-gentle ${SLOTS[options.length]}`} aria-hidden="true">
              Gentle mode: fewer choices
            </span>
          )}
        </div>

        <button
          type="button"
          className="q-check"
          disabled={!answered && !selected}
          onClick={check}
        >
          {answered ? (last ? 'Continue' : 'Next question') : 'Check Answer'}
        </button>
        <span className="q-pending"><PendingBadge /></span>
      </div>
    </section>
  );
}

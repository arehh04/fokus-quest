import { useEffect } from 'react';
import type { CompanionMood } from '@fokus-quest/shared/agents/companion';
import { INK } from './art/Art';
import { speakLine, speechSupported, stopSpeaking } from '../lib/speech';

const S = { stroke: INK, strokeWidth: 2.5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

const MOOD_LABEL: Record<CompanionMood, string> = {
  cheer: 'cheering',
  calm: 'calm',
  proud: 'proud',
  gentle: 'gentle',
};

/** Pipit as an SVG with four moods. Eyes, beak and wing change with the mood. */
export function PipitBird({ mood = 'calm', size = 72 }: { mood?: CompanionMood; size?: number }) {
  return (
    <svg
      viewBox="-34 -46 68 76"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      className={`guide-bird pipit pipit-${mood}`}
      data-mood={mood}
    >
      <g {...S}>
        <ellipse cx={0} cy={26} rx={18} ry={4} fill="#2c3d2a" opacity={0.15} stroke="none" />
        <path d="M-6 22 v4 M6 22 v4" fill="none" stroke="#f29b4b" strokeWidth={3} />
        <g className="pipit-body">
          <ellipse cx={0} cy={2} rx={24} ry={22} fill="#ffcf5c" />
          <ellipse cx={0} cy={9} rx={14} ry={12} fill="#fff4d6" />
          <path
            className="pipit-wing"
            d={mood === 'cheer' ? 'M18 -6 q14 -6 12 -20 q-10 4 -14 14z' : 'M18 -2 q14 4 10 18 q-8 -2 -12 -10z'}
            fill="#f6a94a"
          />
          <path d="M-6 -20 q4 -14 12 -12 q-6 4 -4 10z" fill="#f6a94a" />
          <path d="M-12 14 q12 6 24 0 l-2 6 q-10 4 -20 0z" fill="#7ed6a8" />

          {mood === 'cheer' && (
            <>
              <circle cx={-8} cy={-4} r={5.5} fill="#fff" />
              <circle cx={8} cy={-4} r={5.5} fill="#fff" />
              <circle cx={-7} cy={-3} r={3} fill={INK} stroke="none" />
              <circle cx={9} cy={-3} r={3} fill={INK} stroke="none" />
              <circle cx={-6} cy={-4.2} r={1} fill="#fff" stroke="none" />
              <circle cx={10} cy={-4.2} r={1} fill="#fff" stroke="none" />
            </>
          )}
          {mood === 'calm' && (
            <>
              <path d="M-13 -3 q5 4 10 0" fill="none" />
              <path d="M3 -3 q5 4 10 0" fill="none" />
            </>
          )}
          {mood === 'proud' && (
            <>
              <path d="M-13 -2 q5 -6 10 0" fill="none" />
              <path d="M3 -2 q5 -6 10 0" fill="none" />
              <path d="M0 -40 l2.4 4.8 5.3 0.8 -3.8 3.7 0.9 5.3 -4.8 -2.5 -4.8 2.5 0.9 -5.3 -3.8 -3.7 5.3 -0.8z" fill="#ffd56b" strokeWidth={1.6} />
            </>
          )}
          {mood === 'gentle' && (
            <>
              <circle cx={-8} cy={-3} r={5} fill="#fff" />
              <circle cx={8} cy={-3} r={5} fill="#fff" />
              <circle cx={-7.5} cy={-2.5} r={2.8} fill={INK} stroke="none" />
              <circle cx={8.5} cy={-2.5} r={2.8} fill={INK} stroke="none" />
              <path d="M-14 -11 l8 2 M14 -11 l-8 2" fill="none" strokeWidth={1.8} />
            </>
          )}

          {mood === 'cheer' ? (
            <>
              <path d="M-5 3 h10 l-5 4z" fill="#f29b4b" />
              <path d="M-4 8 q4 7 8 0z" fill="#d9534f" />
            </>
          ) : (
            <path d={mood === 'proud' ? 'M-4 3 h8 l-4 4z' : 'M-4 3 h8 l-4 6z'} fill="#f29b4b" />
          )}
          <circle cx={-15} cy={4} r={3} fill="#ff9ec2" opacity={mood === 'gentle' ? 0.9 : 0.6} stroke="none" />
          <circle cx={15} cy={4} r={3} fill="#ff9ec2" opacity={mood === 'gentle' ? 0.9 : 0.6} stroke="none" />
        </g>
      </g>
    </svg>
  );
}

export interface PipitProps {
  mood: CompanionMood;
  /** The displayed line. This exact text is what the speak control reads. */
  text: string;
  /** The player's sound setting. */
  soundOn: boolean;
  size?: number;
}

/** Pipit with a speech bubble and a tap-to-hear control (Req 1.6, 2.1 to 2.5). */
export default function Pipit({ mood, text, soundOn, size = 76 }: PipitProps) {
  const supported = speechSupported();
  const canSpeak = supported && soundOn;

  // Stop talking when the line changes or the component goes away.
  useEffect(() => () => stopSpeaking(), [text]);

  const hint = !supported
    ? 'Reading aloud is not available in this browser'
    : !soundOn
      ? 'Turn on soft sounds in Settings to hear Pipit'
      : 'Hear Pipit read this';

  return (
    <div className="guide-row pipit-row" data-mood={mood}>
      <span className="guide-character" role="img" aria-label={`Pipit, ${MOOD_LABEL[mood]}`}>
        <PipitBird mood={mood} size={size} />
      </span>
      <p className="coach" aria-live="polite">
        {text}
      </p>
      <button
        type="button"
        className="pipit-speak"
        disabled={!canSpeak}
        title={hint}
        aria-label={hint}
        onClick={() => speakLine(text, soundOn)}
      >
        <span aria-hidden="true">{'\u{1F50A}'}</span>
      </button>
    </div>
  );
}

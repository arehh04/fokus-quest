import type { CSSProperties } from 'react';
import type { LevelDef, Progress } from '@fokus-quest/shared/types';
import { isLevelUnlocked } from '@fokus-quest/shared/progress';
import { LEVELS } from '@fokus-quest/shared/data/content';
import { Icon, Landmark } from '../components/art/Art';
import SceneBackdrop from '../scenes/SceneBackdrop';
import { smoothPath } from '../scenes/path';
import './screens.css';

/** Stone centres in a 100 x 130 drawing, level 1 to 5, winding up toward the village hall. */
const H = 130;
const STONES: [x: number, y: number][] = [
  [26, 114],
  [66, 98],
  [32, 80],
  [68, 62],
  [38, 44],
];

/** Faith Village: a winding path of five level stones. Each stone shows the player's real state. */
export default function VillageTrail({ levels, progress, onPlay }: { levels: LevelDef[]; progress: Progress; onPlay: (levelId: string) => void }) {
  const next = levels.find((l) => isLevelUnlocked(progress, l, LEVELS) && !progress.completed.includes(l.id));
  const pathD = smoothPath([[50, 28], ...STONES.slice().reverse()]);
  return (
    <div className="vt" role="group" aria-label="Faith Village map">
      <SceneBackdrop sky="#cdeedd" ground="#4fb286" />
      <svg className="vt-path" viewBox={`0 0 100 ${H}`} aria-hidden="true" focusable="false">
        <path d={pathD} fill="none" stroke="#c7a978" strokeWidth={9} strokeLinecap="round" />
        <path d={pathD} fill="none" stroke="#f6e7c1" strokeWidth={6.6} strokeLinecap="round" />
        <path d={pathD} fill="none" stroke="#e8d3a2" strokeWidth={1.6} strokeLinecap="round" strokeDasharray="0.1 4" />
      </svg>
      <span className="vt-hall" aria-hidden="true"><Landmark icon="village" accent="#f2b84b" ground="#4fb286" /></span>
      {levels.map((level, i) => {
        const [x, y] = STONES[i] ?? STONES[STONES.length - 1]!;
        const unlocked = isLevelUnlocked(progress, level, LEVELS);
        const done = progress.completed.includes(level.id);
        const stars = progress.stars[level.id] ?? 0;
        const state = done ? 'done' : next?.id === level.id ? 'next' : unlocked ? 'open' : 'locked';
        const status = done ? `Completed, ${stars} of 3 stars` : unlocked ? 'Ready to play' : 'Locked. Finish the previous level first';
        return (
          <button
            key={level.id}
            type="button"
            className={`vt-stone s-${state}`}
            style={{ '--x': `${x}%`, '--y': `${(y / H) * 100}%` } as CSSProperties}
            disabled={!unlocked}
            aria-label={`Level ${level.order}: ${level.title}. ${status}`}
            onClick={() => onPlay(level.id)}
          >
            <span className="vt-face" aria-hidden="true">{state === 'locked' ? <Icon name="lock" size={22} /> : level.order}</span>
            {done && (
              <span className="vt-stars" aria-hidden="true">
                {[0, 1, 2].map((n) => (
                  <i key={n} data-on={n < stars} />
                ))}
              </span>
            )}
            {state === 'next' && <span className="vt-go" aria-hidden="true" data-text="Play" />}
          </button>
        );
      })}
    </div>
  );
}

import type { Progress } from '../types';
import { levelsForWorld } from '../lib/contentAgent';
import { isLevelUnlocked, levelStars } from '../lib/progress';
import { LEVELS } from '../data/content';
import { worldById } from '../data/worlds';
import { Stars, WorldArt } from './Bits';

const TYPE_LABEL = { 'quick-tap': 'Quick Tap', 'match-pair': 'Match the Pair', sort: 'Sort into Groups' } as const;

interface Props {
  worldId: string;
  progress: Progress;
  onBack: () => void;
  onPlay: (levelId: string) => void;
}

export default function WorldScreen({ worldId, progress, onBack, onPlay }: Props) {
  const world = worldById(worldId);
  if (!world) return null;
  const levels = levelsForWorld(worldId);
  return (
    <main className="screen" style={{ ['--accent' as string]: world.palette.accent, ['--ground' as string]: world.palette.ground }}>
      <button type="button" className="btn ghost" onClick={onBack}>
        Back to map
      </button>
      <div className="world-head">
        <WorldArt world={world} size={96} />
        <div>
          <h1 className="screen-title">{world.name}</h1>
          <p className="lead">{world.topics}</p>
        </div>
      </div>
      <ol className="level-list">
        {levels.map((l) => {
          const unlocked = isLevelUnlocked(progress, l, LEVELS);
          const done = progress.completed.includes(l.id);
          return (
            <li key={l.id} className={`level-card${unlocked ? '' : ' locked'}${done ? ' done' : ''}`}>
              <span className="level-num">{l.order}</span>
              <div className="level-info">
                <h2>{l.title}</h2>
                <p>
                  {TYPE_LABEL[l.playType]}
                  {done ? ' · Completed' : unlocked ? '' : ' · Finish the previous level to unlock'}
                </p>
              </div>
              <Stars count={levelStars(progress, l.id)} />
              <button type="button" className={`btn${unlocked ? ' primary' : ''}`} disabled={!unlocked} onClick={() => onPlay(l.id)}>
                {done ? 'Play again' : unlocked ? 'Play' : 'Locked'}
              </button>
            </li>
          );
        })}
      </ol>
    </main>
  );
}

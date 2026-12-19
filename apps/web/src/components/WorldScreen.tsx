import type { Progress } from '@fokus-quest/shared/types';
import { levelsForWorld } from '@fokus-quest/shared/agents/contentAgent';
import { isLevelUnlocked, levelStars } from '@fokus-quest/shared/progress';
import { LEVELS } from '@fokus-quest/shared/data/content';
import { worldById } from '@fokus-quest/shared/data/worlds';
import { worldInfo } from '@fokus-quest/shared/worldState';
import { PendingBadge, Stars, WorldArt } from './Bits';
import { Icon, Landmark } from './art/Art';
import { FaithVillageMap, SneakPeek, WORLD_PHOTOS, sceneUrl } from './SceneScreens';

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
  const info = worldInfo(world, progress);
  const nextLevel = levels.find((level) => isLevelUnlocked(progress, level, LEVELS) && !progress.completed.includes(level.id));
  const comingSoon =
    world.id === 'letter-island'
      ? 'Letter Island becomes playable only when verified Arabic letter content and approved recorded audio are available. This demo shows no Arabic letters and plays no pronunciation.'
      : `${world.name} is not playable in this demo. Lessons are planned for later, once verified content is ready.`;
  const photo = info.state === 'locked' ? undefined : WORLD_PHOTOS[world.id];
  return (
    <main
      className={`world-screen state-${info.state}`}
      style={{
        ['--accent' as string]: world.palette.accent,
        ['--ground' as string]: world.palette.ground,
        ['--sky' as string]: world.palette.sky,
        ['--world-ink' as string]: world.palette.ink,
      }}
    >
      {world.id === 'faith-village' ? (
        <FaithVillageMap levels={levels} progress={progress} onPlay={onPlay} />
      ) : (
      <div
        className={`world-scene${photo ? ' has-photo' : ''}`}
        aria-hidden="true"
        style={photo ? { backgroundImage: `url(${sceneUrl(photo.src)})`, backgroundPosition: photo.position } : undefined}
      >
        <span className="world-sun" />
        <span className="world-cloud one" />
        <span className="world-cloud two" />
        <div className="world-landmark"><Landmark icon={world.icon} accent={world.palette.accent} ground={world.palette.ground} /></div>
      </div>
      )}
      <section className="world-sheet" aria-labelledby="world-title">
        <button type="button" className="round-button world-close" onClick={onBack} aria-label="Back to map">
          <Icon name="close" size={23} />
        </button>
        <div className="world-head">
          <WorldArt world={world} size={82} />
          <div>
            <span className={`world-state state-${info.state}`}>{info.state === 'available' ? 'Ready to explore' : info.state.replace('-', ' ')}</span>
            <h1 id="world-title" className="screen-title">{world.name}</h1>
            <p className="lead">{world.topics}</p>
          </div>
        </div>
        {levels.length === 0 && (
          <section className="coming-soon-panel" aria-label={`${world.name} availability`}>
            <span className="coming-icon"><Icon name={info.state === 'locked' ? 'lock' : 'flag'} size={38} /></span>
            <div><h2>{info.state === 'locked' ? 'Hidden in the mist' : 'Coming soon'}</h2><p>{comingSoon}</p></div>
            <button type="button" className="btn primary" onClick={onBack}>Okay</button>
          </section>
        )}
        {info.state !== 'locked' && <SneakPeek worldId={world.id} />}
        {levels.length > 0 && (
          <>
            <div className="world-progress-block">
              <span><strong>{info.done} of {levels.length}</strong> levels complete</span>
              <span className="bar"><i style={{ width: `${(info.done / levels.length) * 100}%` }} /></span>
            </div>
            {nextLevel && (
              <section className="world-objective">
                <span className="objective-icon"><Icon name="flag" size={28} /></span>
                <div><small>Next learning quest</small><strong>{nextLevel.objective}</strong></div>
                <button type="button" className="btn primary" onClick={() => onPlay(nextLevel.id)}><Icon name="play" size={18} /> Play</button>
              </section>
            )}
            <h2 className="level-list-title">World levels</h2>
            <PendingBadge />
            <ol className="level-list">
              {levels.map((level) => {
                const unlocked = isLevelUnlocked(progress, level, LEVELS);
                const done = progress.completed.includes(level.id);
                return (
                  <li key={level.id} className={`level-card${unlocked ? '' : ' locked'}${done ? ' done' : ''}`}>
                    <span className="level-num">{done ? <Icon name="check" size={20} /> : level.order}</span>
                    <div className="level-info"><h3>{level.title}</h3><p>{TYPE_LABEL[level.playType]}{done ? ' · Completed' : unlocked ? ' · Available' : ' · Finish the previous level'}</p></div>
                    <Stars count={levelStars(progress, level.id)} />
                    <button type="button" className={`btn level-action${unlocked ? ' primary' : ''}`} disabled={!unlocked} onClick={() => onPlay(level.id)}>
                      {done ? 'Play again' : unlocked ? 'Play' : 'Locked'}
                    </button>
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </section>
    </main>
  );
}

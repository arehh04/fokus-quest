import { useContext } from 'react';
import { m, MotionConfigContext } from 'motion/react';
import { Button, Card, Stat, StatList } from '../ui';
import './play.css';

export interface LevelCompleteInfo {
  worldName: string;
  levelOrder: number;
  starsEarned: number;
  xpGained: number;
  streakBonus: number;
  firstCompletion: boolean;
  sessionLevels: number;
  /** Line about what opened next, if anything. */
  status: string;
  coach: string;
  coachIsAi: boolean;
}

const STAR_PATH = 'M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z';

/** Three stars appear one after another. Reduced motion shows them at once (see MotionProvider). */
function StarSequence({ earned }: { earned: number }) {
  const still = useContext(MotionConfigContext).reducedMotion === 'always';
  return (
    <div className="lc-stars" role="img" aria-label={`${earned} of 3 stars`}>
      {[0, 1, 2].map((i) => (
        <m.svg
          key={i}
          viewBox="0 0 24 24"
          className={`lc-star${i < earned ? ' on' : ''}`}
          aria-hidden="true"
          initial={still ? false : { scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.25 + i * 0.3, type: 'spring', stiffness: 260, damping: 14 }}
        >
          <path d={STAR_PATH} />
        </m.svg>
      ))}
    </div>
  );
}

export function LevelComplete({
  info,
  onNext,
  onWorld,
  onMap,
}: {
  info: LevelCompleteInfo;
  /** Missing when this was the last level of the world. */
  onNext?: () => void;
  onWorld: () => void;
  onMap: () => void;
}) {
  return (
    <Card className="lc" aria-labelledby="lc-title">
      <p className="lc-world">
        {info.worldName} · Level {info.levelOrder}
      </p>
      <h2 id="lc-title">Level complete!</h2>
      <StarSequence earned={info.starsEarned} />
      <StatList>
        <Stat label="XP earned" value={`+${info.xpGained} XP`} />
        <Stat label="Levels this session" value={info.sessionLevels} />
        {info.streakBonus > 0 && <Stat label="Session bonus" value={`+${info.streakBonus}`} />}
      </StatList>
      {!info.firstCompletion && <p className="lc-note">You practised again. Your best stars are kept.</p>}
      <p className="lc-status">{info.status}</p>
      <p className="lc-coach">
        {info.coach}
        {info.coachIsAi && <small className="ai-note">Friendly wording by AI</small>}
      </p>
      <div className="lc-actions">
        <Button onClick={onNext ?? onWorld}>{onNext ? 'Next level' : 'Back to world'}</Button>
        {onNext && <Button variant="quiet" onClick={onWorld}>Back to world</Button>}
        <Button variant="quiet" onClick={onMap}>Back to map</Button>
      </div>
    </Card>
  );
}

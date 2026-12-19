import type { Progress } from '@fokus-quest/shared/types';
import { journeyTotals } from '@fokus-quest/shared/worldState';
import { Avatar, Icon } from './art/Art';

interface Props {
  progress: Progress;
  onProfile: () => void;
  onSettings: () => void;
}

export default function Hud({ progress, onProfile, onSettings }: Props) {
  const totals = journeyTotals(progress);
  const stars = Object.values(progress.stars).reduce((sum, value) => sum + value, 0);
  const percent = totals.total ? Math.round((totals.done / totals.total) * 100) : 0;

  return (
    <header className="hud" aria-label="Player progress">
      <button type="button" className="hud-avatar" onClick={onProfile} aria-label="Open player profile">
        <Avatar avatar={progress.settings.avatar} size={46} />
      </button>
      <div className="hud-counter xp-counter" aria-label={`${progress.xp} experience points`}>
        <span className="hud-icon purple"><Icon name="xp" size={22} /></span>
        <strong>{progress.xp}</strong>
        <small>XP</small>
      </div>
      <div className="hud-counter star-counter" aria-label={`${stars} total stars`}>
        <span className="hud-icon yellow"><Icon name="star" size={22} /></span>
        <strong>{stars}</strong>
        <small>Stars</small>
      </div>
      <div className="hud-progress">
        <span className="hud-progress-label">
          <strong>{percent}%</strong>
          <small>Adventure</small>
        </span>
        <span className="hud-progress-track" role="progressbar" aria-label="Overall learning progress" aria-valuemin={0} aria-valuemax={totals.total || 1} aria-valuenow={totals.done}>
          <i style={{ width: `${percent}%` }} />
        </span>
      </div>
      <button type="button" className="hud-settings" onClick={onSettings} aria-label="Settings">
        <Icon name="settings" size={28} />
      </button>
    </header>
  );
}

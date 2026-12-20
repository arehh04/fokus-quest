import type { Progress } from '@fokus-quest/shared/types';
import { journeyTotals } from '@fokus-quest/shared/worldState';
import { Avatar, Icon } from './art/Art';
import { IconButton, ProgressBar } from '../ui';
import './shell.css';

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
    <header className="fq-hud" aria-label="Player progress">
      <button type="button" className="fq-hud-avatar" onClick={onProfile} aria-label="Open player profile">
        <Avatar avatar={progress.settings.avatar} size={44} />
      </button>
      <div className="fq-hud-stat" aria-label={`${progress.xp} experience points`}>
        <Icon name="xp" size={22} />
        <strong>{progress.xp}</strong>
        <small>XP</small>
      </div>
      <div className="fq-hud-stat" aria-label={`${stars} total stars`}>
        <Icon name="star" size={22} />
        <strong>{stars}</strong>
        <small>Stars</small>
      </div>
      <IconButton label="Settings" variant="quiet" icon={<Icon name="settings" size={26} />} onClick={onSettings} />
      <div className="fq-hud-progress">
        <span className="fq-hud-pct"><strong>{percent}%</strong> <small>Adventure</small></span>
        <ProgressBar value={totals.done} max={totals.total || 1} label="Overall learning progress" />
      </div>
    </header>
  );
}

import { Button, Card, ProgressBar, Screen, ScreenHeader } from '../ui';
import './play.css';

export interface ProgressFigures {
  xp: number;
  levelsDone: number;
  levelsTotal: number;
  stars: number;
  maxStars: number;
  faithVillageDone: boolean;
}

function Tile({ value, label }: { value: string | number; label: string }) {
  return (
    <li className="pg-tile" role="img" aria-label={`${value} ${label}`}>
      <b aria-hidden="true">{value}</b>
      <span aria-hidden="true">{label}</span>
    </li>
  );
}

function Track({ title, note, count, value, max }: { title: string; note: string; count: string; value: number; max: number }) {
  return (
    <div className="pg-track">
      <div className="pg-track-head">
        <b>{title}</b>
        <small>{count}</small>
      </div>
      <p>{note}</p>
      <ProgressBar value={value} max={max || 1} label={`${title} progress`} />
    </div>
  );
}

function Badge({ label, earned, hint }: { label: string; earned: boolean; hint: string }) {
  return (
    <li className="pg-badge" data-earned={earned} role="img" aria-label={`${label}: ${earned ? 'earned' : hint}`}>
      <span aria-hidden="true" className="pg-badge-icon">{earned ? '★' : '☆'}</span>
      <span aria-hidden="true">{label}</span>
    </li>
  );
}

/** "My learning progress": totals, a track per journey and three badges, all from the saved progress. */
export function ProgressScreen({ figures: f, onContinue, onHome }: { figures: ProgressFigures; onContinue: () => void; onHome: () => void }) {
  const note = f.levelsDone === 0 ? 'Ready to start!' : f.levelsDone === f.levelsTotal ? 'Every level complete!' : 'Keep exploring!';
  return (
    <Screen className="pg">
      <ScreenHeader title="My learning progress" />
      <Card className="pg-card">
        <ul className="pg-tiles" aria-label="Totals">
          <Tile value={f.xp} label="XP earned" />
          <Tile value={`${f.levelsDone} / ${f.levelsTotal}`} label="Levels completed" />
          <Tile value={`${f.stars} / ${f.maxStars}`} label="Stars collected" />
        </ul>
      </Card>
      <Card className="pg-card">
        <Track title="Islamic Studies" note={note} count={`${f.levelsDone} of ${f.levelsTotal} levels`} value={f.levelsDone} max={f.levelsTotal} />
        <Track title="Quran Reading" note="Opens when verified content is ready." count="Coming soon" value={0} max={1} />
      </Card>
      <Card className="pg-card">
        <ul className="pg-badges" aria-label="Badges">
          <Badge label="First Level" earned={f.levelsDone >= 1} hint="finish any level" />
          <Badge label="Pillar Explorer" earned={f.faithVillageDone} hint="finish Faith Village" />
          <Badge label="Star Collector" earned={f.stars >= 10} hint="collect 10 stars" />
        </ul>
      </Card>
      <div className="pg-actions">
        <Button onClick={onContinue}>Continue Adventure</Button>
        <Button variant="quiet" onClick={onHome}>Back to map</Button>
      </div>
    </Screen>
  );
}

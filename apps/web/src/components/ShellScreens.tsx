import type { JourneyId, Progress, SessionStats } from '@fokus-quest/shared/types';
import { JOURNEYS, WORLDS } from '@fokus-quest/shared/data/worlds';
import { journeyTotals, worldInfo } from '@fokus-quest/shared/worldState';
import { Avatar, AVATARS, Icon, Landmark } from './art/Art';

export function JourneysScreen({ progress, onChoose }: { progress: Progress; onChoose: (journey: JourneyId) => void }) {
  return (
    <main className="destination-screen journeys-screen">
      <header className="destination-head">
        <span className="kicker">Choose an adventure</span>
        <h1>Learning journeys</h1>
        <p>Each path keeps its own world progress. Switch whenever you like.</p>
      </header>
      <div className="journey-cards destination-cards">
        {JOURNEYS.map((journey) => {
          const worlds = WORLDS.filter((world) => world.journey === journey.id);
          const totals = journeyTotals(progress, journey.id);
          return (
            <button key={journey.id} type="button" className={`journey-card j-${journey.id}`} onClick={() => onChoose(journey.id)}>
              <span className="journey-scene" aria-hidden="true">
                {worlds.slice(0, 3).map((world) => <Landmark key={world.id} icon={world.icon} accent={world.palette.accent} ground={world.palette.ground} />)}
              </span>
              <span className="journey-name">{journey.name}</span>
              <span className="journey-sub">{journey.subtitle}</span>
              <span className="journey-progress-copy">{totals.done} of {totals.total} playable levels complete</span>
              <span className="bar"><i style={{ width: `${totals.total ? (totals.done / totals.total) * 100 : 0}%` }} /></span>
            </button>
          );
        })}
      </div>
    </main>
  );
}

export function RewardsScreen({ progress }: { progress: Progress }) {
  const totals = journeyTotals(progress);
  const stars = Object.values(progress.stars).reduce((sum, value) => sum + value, 0);
  const completedWorlds = WORLDS.filter((world) => worldInfo(world, progress).state === 'completed').length;
  return (
    <main className="destination-screen rewards-screen">
      <header className="destination-head">
        <span className="kicker">Your collection</span>
        <h1>Adventure rewards</h1>
        <p>Everything here comes from learning progress. There are no currencies or purchases.</p>
      </header>
      <section className="reward-hero">
        <div className="trophy-art"><Icon name="rewards" size={76} /></div>
        <div><strong>{stars}</strong><span>stars collected</span></div>
      </section>
      <div className="reward-grid">
        <article><span className="reward-orb purple"><Icon name="xp" size={34} /></span><strong>{progress.xp}</strong><span>Total XP</span></article>
        <article><span className="reward-orb yellow"><Icon name="star" size={34} /></span><strong>{stars} / {totals.maxStars}</strong><span>Learning stars</span></article>
        <article><span className="reward-orb mint"><Icon name="check" size={34} /></span><strong>{totals.done} / {totals.total}</strong><span>Levels complete</span></article>
        <article><span className="reward-orb blue"><Icon name="flag" size={34} /></span><strong>{completedWorlds} / {WORLDS.length}</strong><span>Worlds complete</span></article>
      </div>
    </main>
  );
}

interface ProfileProps {
  progress: Progress;
  session: SessionStats;
  onAvatar: (avatar: number) => void;
  onSettings: () => void;
  onSummary: () => void;
  onReset: () => void;
}

export function ProfileScreen({ progress, session, onAvatar, onSettings, onSummary, onReset }: ProfileProps) {
  return (
    <main className="destination-screen profile-screen">
      <header className="profile-hero">
        <Avatar avatar={progress.settings.avatar} size={104} />
        <div><span className="kicker">Explorer profile</span><h1>{AVATARS[progress.settings.avatar]?.name ?? 'Explorer'}</h1><p>{progress.xp} XP earned through {progress.completed.length} completed level{progress.completed.length === 1 ? '' : 's'}.</p></div>
      </header>
      <section className="profile-panel" aria-labelledby="avatar-title">
        <h2 id="avatar-title">Choose your explorer</h2>
        <div className="avatar-picker">
          {AVATARS.map((avatar, index) => (
            <button key={avatar.name} type="button" className={progress.settings.avatar === index ? 'selected' : ''} aria-pressed={progress.settings.avatar === index} onClick={() => onAvatar(index)}>
              <Avatar avatar={index} size={62} /><span>{avatar.name}</span>
            </button>
          ))}
        </div>
      </section>
      <section className="session-card">
        <div><span>Session levels</span><strong>{session.levelsCompleted}</strong></div>
        <div><span>First-try answers</span><strong>{session.firstTryCorrect}</strong></div>
        <div><span>Helpful breaks</span><strong>{session.breaks}</strong></div>
      </section>
      <div className="profile-actions">
        <button type="button" className="btn" onClick={onSummary}>Session summary</button>
        <button type="button" className="btn" onClick={onSettings}>Settings</button>
        <button type="button" className="btn danger" onClick={onReset}>Reset demo</button>
      </div>
    </main>
  );
}

import type { JourneyId, Progress, SessionStats } from '@fokus-quest/shared/types';
import { LEVELS } from '@fokus-quest/shared/data/content';
import { journeyTotals } from '@fokus-quest/shared/worldState';
import { Avatar, AVATARS } from './art/Art';
import { AdventurerScene, JourneyScene, ProgressScene } from './SceneScreens';

export function JourneysScreen({ progress, onChoose }: { progress: Progress; onChoose: (journey: JourneyId) => void }) {
  const a = journeyTotals(progress, 'A');
  const b = journeyTotals(progress, 'B');
  return (
    <main className="destination-screen photo-destination">
      <JourneyScene
        onChoose={onChoose}
        chips={{
          A: a.total ? `${a.done} of ${a.total} levels` : 'Coming soon',
          B: b.total ? `${b.done} of ${b.total} levels` : 'Coming soon',
        }}
      />
    </main>
  );
}

export function RewardsScreen({
  progress,
  onContinue,
  onHome,
}: {
  progress: Progress;
  onContinue: () => void;
  onHome: () => void;
}) {
  const totals = journeyTotals(progress);
  const stars = Object.values(progress.stars).reduce((sum, value) => sum + value, 0);
  const faith = LEVELS.filter((l) => l.worldId === 'faith-village');
  return (
    <main className="destination-screen photo-destination">
      <ProgressScene
        figures={{
          xp: progress.xp,
          levelsDone: totals.done,
          levelsTotal: totals.total,
          stars,
          maxStars: totals.maxStars,
          faithVillageDone: faith.length > 0 && faith.every((l) => progress.completed.includes(l.id)),
        }}
        onContinue={onContinue}
        onHome={onHome}
      />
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
  /** Present only when the server is reachable for reports. */
  onReport?: () => void;
  report?: 'idle' | 'busy' | 'error' | { link: string };
  onHome: () => void;
}

export function ProfileScreen({ progress, session, onAvatar, onSettings, onSummary, onReset, onReport, report, onHome }: ProfileProps) {
  const name = AVATARS[progress.settings.avatar]?.name ?? 'Explorer';
  return (
    <main className="destination-screen photo-destination profile-screen">
      <AdventurerScene
        inline
        avatar={progress.settings.avatar}
        onPick={onAvatar}
        onBack={onHome}
        backLabel="Back to map"
        onContinue={onHome}
      />
      <section className="profile-card" aria-labelledby="profile-name">
        <div className="profile-id">
          <Avatar avatar={progress.settings.avatar} size={64} />
          <div>
            <span className="kicker">Explorer profile</span>
            <h1 id="profile-name">{name}</h1>
            <p>
              {progress.xp} XP from {progress.completed.length} completed level{progress.completed.length === 1 ? '' : 's'}.
            </p>
          </div>
        </div>
        <div className="more-explorers" role="group" aria-label="More explorers">
          {AVATARS.map((a, index) =>
            index < 2 ? null : (
              <button
                key={a.name}
                type="button"
                className={progress.settings.avatar === index ? 'selected' : ''}
                aria-pressed={progress.settings.avatar === index}
                onClick={() => onAvatar(index)}
              >
                <Avatar avatar={index} size={40} />
                <span>{a.name}</span>
              </button>
            ),
          )}
        </div>
        <div className="session-card">
          <div>
            <span>Session levels</span>
            <strong>{session.levelsCompleted}</strong>
          </div>
          <div>
            <span>First-try answers</span>
            <strong>{session.firstTryCorrect}</strong>
          </div>
          <div>
            <span>Breaks taken</span>
            <strong>{session.breaks}</strong>
          </div>
        </div>
        {onReport && (
          <div className="report-card">
            <button type="button" className="btn" onClick={onReport} disabled={report === 'busy'}>
              {report === 'busy' ? 'Creating report' : 'Learning report for a grown-up'}
            </button>
            {report === 'error' && <p role="alert">The report could not be created. It needs a connection to the server.</p>}
            {typeof report === 'object' && (
              <p role="status">
                Share this link: <a href={report.link}>{report.link}</a>
              </p>
            )}
          </div>
        )}
        <div className="profile-actions">
          <button type="button" className="btn" onClick={onSummary}>
            Session summary
          </button>
          <button type="button" className="btn" onClick={onSettings}>
            Settings
          </button>
          <button type="button" className="btn danger" onClick={onReset}>
            Reset demo
          </button>
        </div>
      </section>
    </main>
  );
}

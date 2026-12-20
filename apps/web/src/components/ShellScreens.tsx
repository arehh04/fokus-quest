import type { JourneyId, Progress, SessionStats } from '@fokus-quest/shared/types';
import { LEVELS } from '@fokus-quest/shared/data/content';
import { journeyTotals } from '@fokus-quest/shared/worldState';
import { Avatar, AVATARS } from './art/Art';
import { ProgressScene } from './SceneScreens';
import AvatarPicker from '../screens/AvatarPicker';
import JourneyChoice from '../screens/JourneyChoice';
import { Button, Card, Screen, Stat, StatList } from '../ui';

export function JourneysScreen({ progress, onChoose }: { progress: Progress; onChoose: (journey: JourneyId) => void }) {
  return <JourneyChoice progress={progress} onChoose={onChoose} />;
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
    <Screen className="profile-screen">
      <Card aria-labelledby="profile-name" className="profile-card">
        <div className="profile-id">
          <Avatar avatar={progress.settings.avatar} size={72} />
          <div>
            <span className="kicker">Explorer profile</span>
            <h1 id="profile-name">{name}</h1>
            <p>
              {progress.xp} XP from {progress.completed.length} completed level{progress.completed.length === 1 ? '' : 's'}.
            </p>
          </div>
        </div>
        <AvatarPicker avatar={progress.settings.avatar} onPick={onAvatar} label="Choose your explorer" />
        <StatList>
          <Stat label="Session levels" value={session.levelsCompleted} />
          <Stat label="First-try answers" value={session.firstTryCorrect} />
          <Stat label="Breaks taken" value={session.breaks} />
        </StatList>
        {onReport && (
          <div className="report-card">
            <Button variant="secondary" onClick={onReport} disabled={report === 'busy'}>
              {report === 'busy' ? 'Creating report' : 'Learning report for a grown-up'}
            </Button>
            {report === 'error' && <p role="alert">The report could not be created. It needs a connection to the server.</p>}
            {typeof report === 'object' && (
              <p role="status">
                Share this link: <a href={report.link}>{report.link}</a>
              </p>
            )}
          </div>
        )}
        <div className="profile-actions">
          <Button variant="quiet" onClick={onHome}>Back to map</Button>
          <Button variant="quiet" onClick={onSummary}>Session summary</Button>
          <Button variant="quiet" onClick={onSettings}>Settings</Button>
          <Button variant="danger" onClick={onReset}>Reset demo</Button>
        </div>
      </Card>
    </Screen>
  );
}

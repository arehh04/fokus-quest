import type { JourneyId, Progress } from '@fokus-quest/shared/types';
import { JOURNEYS, WORLDS, worldById } from '@fokus-quest/shared/data/worlds';
import { worldDisplay } from '@fokus-quest/shared/progress';
import { journeyTotals, nextQuest } from '@fokus-quest/shared/worldState';
import { Icon } from './art/Art';
import AdventureMap from '../screens/AdventureMap';
import JourneyChoice from '../screens/JourneyChoice';

/* ---------- adventure map ---------- */

interface Props {
  progress: Progress;
  journey: JourneyId | null;
  justRevealed: string | null;
  reducedMotion?: boolean;
  onRevealDone?: () => void;
  onChooseJourney: (j: JourneyId) => void;
  onOpenWorld: (worldId: string) => void;
  onPlay: (levelId: string) => void;
}

export default function MapScreen({
  progress,
  journey,
  justRevealed,
  reducedMotion,
  onRevealDone,
  onChooseJourney,
  onOpenWorld,
  onPlay,
}: Props) {
  if (!journey) {
    return <JourneyChoice progress={progress} onChoose={onChooseJourney} />;
  }

  const worlds = WORLDS.filter((w) => w.journey === journey);
  const meta = JOURNEYS.find((j) => j.id === journey)!;
  const quest = nextQuest(progress, journey);
  const questWorld = quest ? worldById(quest.worldId) : undefined;
  const totals = journeyTotals(progress, journey);
  const firstPreview = worlds.find((w) => worldDisplay(w, progress) === 'preview');

  return (
    <main className={`map-screen j-${journey}`}>
      <div className="map-top">
        <div className="journey-switch" role="group" aria-label="Switch journey">
          {JOURNEYS.map((j) => (
            <button
              key={j.id}
              type="button"
              aria-label={`Journey ${j.id}: ${j.id === 'A' ? 'Islamic Studies' : 'Quran Reading'}`}
              aria-pressed={j.id === journey}
              className={j.id === journey ? 'on' : ''}
              onClick={() => onChooseJourney(j.id)}
            >
              {j.id === 'A' ? 'Islamic Studies' : 'Quran Reading'}
            </button>
          ))}
        </div>

        <section className="quest-panel" aria-labelledby="quest-title">
          <div className="quest-row">
            <h1 id="quest-title" className="quest-title">
              {meta.name}
            </h1>
            <span className="quest-pct">{totals.total ? Math.round((totals.done / totals.total) * 100) : 0}%</span>
          </div>
          <div
            className="bar"
            role="progressbar"
            aria-label="Journey progress"
            aria-valuemin={0}
            aria-valuemax={totals.total || 1}
            aria-valuenow={totals.done}
          >
            <i style={{ width: `${totals.total ? (totals.done / totals.total) * 100 : 0}%` }} />
          </div>
          <div className="missions">
            {quest && questWorld ? (
              <>
                <div className="mission">
                  <Icon name="flag" size={26} />
                  <span>
                    <small>Next quest · {questWorld.name}</small>
                    <b>
                      Level {quest.order}: {quest.title}
                    </b>
                  </span>
                </div>
                <button type="button" className="btn primary go" onClick={() => onPlay(quest.id)}>
                  <Icon name="play" size={18} /> {totals.done === 0 ? 'Start quest' : 'Continue quest'}
                </button>
              </>
            ) : totals.total > 0 ? (
              <div className="mission">
                <Icon name="star" size={26} />
                <span>
                  <small>All playable levels done</small>
                  <b>Replay any level to practise. New worlds open as content is reviewed.</b>
                </span>
              </div>
            ) : (
              <div className="mission">
                <Icon name="lock" size={26} />
                <span>
                  <small>No playable worlds yet</small>
                  <b>
                    {firstPreview
                      ? `${firstPreview.name} opens when verified content and recorded audio are ready.`
                      : 'Coming soon.'}
                  </b>
                </span>
              </div>
            )}
            {totals.total > 0 && (
              <span className="mission-chip">
                <Icon name="star" size={18} /> {totals.stars} / {totals.maxStars} stars
              </span>
            )}
          </div>
        </section>
      </div>

      <AdventureMap
        journey={journey}
        progress={progress}
        {...(questWorld ? { questWorldId: questWorld.id } : {})}
        justRevealed={justRevealed}
        {...(reducedMotion !== undefined ? { reducedMotion } : {})}
        {...(onRevealDone ? { onRevealDone } : {})}
        onOpenWorld={onOpenWorld}
      />
      <p className="map-foot">
        More worlds open as lessons are reviewed. All lessons here are demo content pending review.
      </p>
    </main>
  );
}

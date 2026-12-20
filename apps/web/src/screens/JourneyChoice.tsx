import type { Progress } from '@fokus-quest/shared/types';
import type { JourneyId } from '@fokus-quest/shared/types';
import { JOURNEYS, WORLDS } from '@fokus-quest/shared/data/worlds';
import { journeyTotals } from '@fokus-quest/shared/worldState';
import { Landmark } from '../components/art/Art';
import { Logo } from '../components/Bits';
import { Chip } from '../ui';
import './screens.css';

/** The two journey cards. Used on first choice and on the Journeys tab. */
export function JourneyCards({ progress, onChoose }: { progress: Progress; onChoose: (journey: JourneyId) => void }) {
  return (
    <div className="jc-grid">
      {JOURNEYS.map((j) => {
        const worlds = WORLDS.filter((w) => w.journey === j.id);
        const t = journeyTotals(progress, j.id);
        return (
          <button key={j.id} type="button" className="jc-card" data-journey={j.id} aria-label={`${j.name}. ${j.subtitle}`} onClick={() => onChoose(j.id)}>
            <span className="jc-art" aria-hidden="true">
              {worlds.slice(0, 3).map((w) => (
                <Landmark key={w.id} icon={w.icon} accent={w.palette.accent} ground={w.palette.ground} />
              ))}
            </span>
            <span className="jc-name" aria-hidden="true">{j.name}</span>
            <span className="jc-sub" aria-hidden="true">{j.subtitle}</span>
            <span className="jc-meta" aria-hidden="true">
              <Chip>{worlds.length} worlds</Chip>
              <Chip>{t.total > 0 ? `${t.done} of ${t.total} levels` : 'Coming soon'}</Chip>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default function JourneyChoice({ progress, onChoose }: { progress: Progress; onChoose: (journey: JourneyId) => void }) {
  return (
    <main className="jc-screen">
      <header className="jc-head">
        <Logo />
        <h1>Choose your journey</h1>
        <p>Two adventures. Start with either one, and switch whenever you like.</p>
      </header>
      <JourneyCards progress={progress} onChoose={onChoose} />
    </main>
  );
}

import { useState } from 'react';
import type { JourneyId, Progress, World, WorldDisplay } from '../types';
import { JOURNEYS, WORLDS } from '../data/worlds';
import { worldDisplay } from '../lib/progress';
import { WorldArt } from './Bits';

interface Props {
  progress: Progress;
  journey: JourneyId | null;
  onChooseJourney: (j: JourneyId | null) => void;
  onOpenWorld: (worldId: string) => void;
}

function previewMessage(world: World, display: WorldDisplay): string {
  if (display === 'clouded') {
    return `${world.name} is hidden in the mist. Finish earlier adventures to reveal it. It is on the roadmap and not playable in this demo.`;
  }
  if (world.id === 'letter-island') {
    return 'Letter Island is a preview. It becomes playable only when verified Arabic letter content and approved recorded audio are available. This demo shows no Arabic letters and plays no pronunciation.';
  }
  return `${world.name} has been revealed. It is a preview in this demo. Playable lessons are planned for later, once verified content is ready.`;
}

export default function MapScreen({ progress, journey, onChooseJourney, onOpenWorld }: Props) {
  const [info, setInfo] = useState<{ world: World; display: WorldDisplay } | null>(null);

  if (!journey) {
    return (
      <main className="screen">
        <h1 className="screen-title">Choose your journey</h1>
        <p className="lead">Two adventures, and you can start with either one.</p>
        <div className="journey-cards">
          {JOURNEYS.map((j) => {
            const worlds = WORLDS.filter((w) => w.journey === j.id);
            return (
              <button key={j.id} type="button" className={`journey-card j-${j.id}`} onClick={() => onChooseJourney(j.id)}>
                <span className="journey-art" aria-hidden="true">
                  {worlds.slice(0, 3).map((w) => (
                    <WorldArt key={w.id} world={w} size={64} />
                  ))}
                </span>
                <span className="journey-name">{j.name}</span>
                <span className="journey-sub">{j.subtitle}</span>
                <span className="journey-count">{worlds.length} worlds</span>
              </button>
            );
          })}
        </div>
      </main>
    );
  }

  const worlds = WORLDS.filter((w) => w.journey === journey);
  const meta = JOURNEYS.find((j) => j.id === journey)!;

  return (
    <main className="screen">
      <div className="map-head">
        <div>
          <h1 className="screen-title">{meta.name}</h1>
          <p className="lead">{meta.subtitle}</p>
        </div>
        <div className="journey-switch" role="group" aria-label="Switch journey">
          {JOURNEYS.map((j) => (
            <button key={j.id} type="button" className={`btn${j.id === journey ? ' primary' : ''}`} onClick={() => onChooseJourney(j.id)} aria-pressed={j.id === journey}>
              Journey {j.id}
            </button>
          ))}
        </div>
      </div>

      <div className={`map-canvas j-${journey}`}>
        <svg className="map-path" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline points={worlds.map((w) => `${w.x},${w.y}`).join(' ')} fill="none" stroke="#ffffff" strokeWidth="1.6" strokeDasharray="1 2.6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {worlds.map((w) => {
          const display = worldDisplay(w, progress);
          const done = w.id === 'faith-village' && progress.completed.filter((id) => id.startsWith('faith-village')).length;
          return (
            <div key={w.id} className={`node ${display}`} style={{ left: `${w.x}%`, top: `${w.y}%` }}>
              <button
                type="button"
                className="node-btn"
                onClick={() => (display === 'playable' ? onOpenWorld(w.id) : setInfo({ world: w, display }))}
                aria-label={`${w.name}. ${display === 'playable' ? 'Playable' : display === 'preview' ? 'Preview' : 'Hidden in the mist'}`}
              >
                <WorldArt world={w} size={84} />
                {display === 'clouded' && (
                  <span className="mist" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                )}
              </button>
              <span className="node-name">{w.name}</span>
              <span className={`tag ${display}`}>
                {display === 'playable' ? `Play${done ? ` · ${done}/5` : ''}` : display === 'preview' ? 'Preview' : 'Locked'}
              </span>
            </div>
          );
        })}
      </div>

      {info && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="info-title">
          <div className="modal">
            <h2 id="info-title">{info.display === 'clouded' ? 'Hidden in the mist' : info.world.name}</h2>
            <p>
              <strong>{info.world.name}</strong>: {info.world.topics}.
            </p>
            <p>{previewMessage(info.world, info.display)}</p>
            <button type="button" className="btn primary" onClick={() => setInfo(null)}>
              Okay
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

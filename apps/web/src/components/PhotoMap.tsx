import type { CSSProperties } from 'react';
import type { JourneyId, Progress, World } from '@fokus-quest/shared/types';
import { WORLDS } from '@fokus-quest/shared/data/worlds';
import { worldDisplay } from '@fokus-quest/shared/progress';
import { worldInfo, type WorldState } from '@fokus-quest/shared/worldState';
import { Icon } from './art/Art';
import { sceneUrl } from './SceneScreens';
import Ambient from './art/Ambient';

/**
 * The illustrated "learning adventure" artwork as the journey map.
 * Only the land between the drawn title (top 18%) and the drawn panel (below 66%) is shown.
 * Each drawn location gets a real button for one world; the drawn place names are covered.
 * Journey B shows the same land mirrored, so the two journeys feel connected but distinct.
 */
const BAND_TOP = 18;
const BAND_HEIGHT = 48;

/** Locations along the drawn path, bottom to top. Percent of the full 720x1280 artwork. */
const SPOTS: { label: [number, number]; art: [number, number] }[] = [
  { label: [42.4, 61.3], art: [32.0, 53.9] }, // village with the domed hall
  { label: [42.8, 46.7], art: [67.4, 43.8] }, // waterfall
  { label: [56.3, 38.5], art: [32.6, 36.3] }, // garden arches
  { label: [51.1, 32.8], art: [74.3, 32.8] }, // pavilions by the water
  { label: [24.5, 23.4], art: [36.4, 23.8] }, // hut on the mountain path
  { label: [62.0, 25.2], art: [50.0, 21.0] }, // mountain top
];
const JOURNEY_SPOTS: Record<JourneyId, number[]> = { A: [0, 1, 2, 3, 4, 5], B: [0, 1, 2, 3, 5] };

const STATE_LABEL: Record<WorldState, string> = {
  locked: 'Locked',
  'coming-soon': 'Coming soon',
  available: 'Start here',
  'in-progress': 'In progress',
  completed: 'Completed',
};

const inBand = (y: number) => `${((y - BAND_TOP) / BAND_HEIGHT) * 100}%`;

interface Props {
  journey: JourneyId;
  progress: Progress;
  questWorldId?: string;
  justRevealed: string | null;
  onOpenWorld: (worldId: string) => void;
}

export default function PhotoJourneyMap({ journey, progress, questWorldId, justRevealed, onOpenWorld }: Props) {
  const worlds = WORLDS.filter((w) => w.journey === journey);
  const mirror = journey === 'B';
  const x = (v: number) => `${mirror ? 100 - v : v}%`;

  return (
    <div className={`photo-map j-${journey}`} role="group" aria-label={`${journey === 'A' ? 'Islamic Studies' : 'Quran Reading'} map`}>
      <img src={sceneUrl('scenes/adventure-map.jpg')} alt="" draggable={false} />
      <Ambient kind="map" />
      {worlds.map((w: World, i) => {
        const spot = SPOTS[JOURNEY_SPOTS[journey][i] ?? i] ?? SPOTS[0];
        const info = worldInfo(w, progress);
        const display = worldDisplay(w, progress);
        const quest = questWorldId === w.id;
        const style = { left: x(spot.label[0]), top: inBand(spot.label[1]), '--accent': w.palette.accent } as CSSProperties;
        return (
          <div key={w.id} className="photo-spot">
            {info.state === 'locked' && (
              <span className="photo-mist" style={{ left: x(spot.art[0]), top: inBand(spot.art[1]) }} aria-hidden="true">
                <i />
                <i />
              </span>
            )}
            <button
              type="button"
              className={`node photo-node s-${info.state}${quest ? ' quest' : ''}${justRevealed === w.id ? ' just-revealed' : ''}`}
              style={style}
              onClick={() => onOpenWorld(w.id)}
              aria-label={`${w.name}. ${display === 'playable' ? 'Playable' : display === 'preview' ? 'Preview' : 'Hidden in the mist'}`}
            >
              {quest && (
                <span className="photo-node-go" aria-hidden="true">
                  <Icon name="play" size={12} /> Play
                </span>
              )}
              <span className="photo-node-name" aria-hidden="true">
                {info.state === 'locked' && <Icon name="lock" size={14} />}
                {info.state === 'completed' && <Icon name="star" size={14} />}
                {w.name}
              </span>
              <span className="photo-node-state" aria-hidden="true">
                {info.levels.length > 0 && info.state !== 'locked' && info.state !== 'coming-soon'
                  ? `Lv ${info.done}/${info.levels.length}`
                  : STATE_LABEL[info.state]}
              </span>
            </button>
          </div>
        );
      })}
    </div>
  );
}

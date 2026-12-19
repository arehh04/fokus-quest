import type { CSSProperties, ReactNode } from 'react';
import type { JourneyId, Progress, World } from '@fokus-quest/shared/types';
import { JOURNEYS, WORLDS, worldById } from '@fokus-quest/shared/data/worlds';
import { worldDisplay } from '@fokus-quest/shared/progress';
import { journeyTotals, nextQuest, worldInfo, type WorldState } from '@fokus-quest/shared/worldState';
import { Bush, Cloud, Flowers, Icon, KidShape, Landmark, Pine, Tree } from './art/Art';
import { Logo } from './Bits';
import { JourneyScene } from './SceneScreens';
import PhotoJourneyMap from './PhotoMap';

/** true: the illustrated adventure artwork is the map. false: the original SVG map. */
const PHOTO_MAP: boolean = true;

/** Map coordinates: 100 units wide, MAP_H tall. World y (0..100 in the data) is stretched down the scroll. */
const MAP_H = 240;
const mapY = (w: World) => 24 + w.y * 2;

const STATE_LABEL: Record<WorldState, string> = {
  locked: 'Locked',
  'coming-soon': 'Coming soon',
  available: 'Start here',
  'in-progress': 'In progress',
  completed: 'Completed',
};

/** Smooth path through the points (Catmull-Rom converted to cubic Bezier). */
function smoothPath(pts: [number, number][]): string {
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const [p1, p2] = [pts[i], pts[i + 1]];
    const p3 = pts[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${p2[0]} ${p2[1]}`;
  }
  return d;
}

type Deco = [kind: 'tree' | 'pine' | 'bush' | 'flowers' | 'cloud' | 'pond', x: number, y: number, s?: number];

const DECOR: Record<JourneyId, Deco[]> = {
  A: [
    ['cloud', 16, 10, 0.35],
    ['cloud', 78, 14, 0.3],
    ['tree', 92, 36, 0.32],
    ['tree', 7, 66, 0.3],
    ['bush', 52, 56, 0.35],
    ['flowers', 62, 30, 0.6],
    ['tree', 94, 98, 0.3],
    ['pine', 6, 124, 0.32],
    ['bush', 92, 128, 0.32],
    ['flowers', 12, 152, 0.6],
    ['tree', 8, 182, 0.3],
    ['pine', 93, 168, 0.3],
    ['flowers', 88, 210, 0.6],
    ['tree', 92, 226, 0.34],
    ['bush', 10, 226, 0.36],
    ['flowers', 48, 92, 0.5],
    ['flowers', 52, 186, 0.5],
  ],
  B: [
    ['cloud', 20, 9, 0.35],
    ['cloud', 80, 16, 0.3],
    ['pond', 78, 40, 1],
    ['pine', 92, 64, 0.32],
    ['pine', 8, 78, 0.3],
    ['bush', 50, 64, 0.35],
    ['pond', 18, 104, 0.9],
    ['pine', 94, 112, 0.32],
    ['flowers', 52, 104, 0.6],
    ['tree', 7, 150, 0.32],
    ['pond', 84, 192, 0.8],
    ['pine', 92, 148, 0.3],
    ['flowers', 10, 190, 0.6],
    ['tree', 12, 226, 0.34],
    ['bush', 90, 228, 0.36],
  ],
};

const KIDS: Record<JourneyId, [avatar: number, x: number, y: number][]> = {
  A: [
    [1, 58, 124],
    [2, 40, 156],
  ],
  B: [
    [3, 56, 144],
    [0, 46, 104],
  ],
};

function decoNode([kind, x, y, s = 1]: Deco, i: number): ReactNode {
  if (kind === 'tree') return <Tree key={i} x={x} y={y} s={s} />;
  if (kind === 'pine') return <Pine key={i} x={x} y={y} s={s} />;
  if (kind === 'bush') return <Bush key={i} x={x} y={y} s={s} />;
  if (kind === 'flowers') return <Flowers key={i} x={x} y={y} s={s} />;
  if (kind === 'cloud') return <Cloud key={i} x={x} y={y} s={s} />;
  return <ellipse key={i} cx={x} cy={y} rx={10 * s} ry={5 * s} fill="#8fd3f2" stroke="#3b2d5e" strokeWidth={0.8} />;
}

function previewMessage(world: World, state: WorldState): string {
  if (state === 'locked') {
    return `${world.name} is hidden in the mist. Finish earlier adventures to reveal it. It is on the roadmap and not playable in this demo.`;
  }
  if (world.id === 'letter-island') {
    return 'Letter Island is a preview. It becomes playable only when verified Arabic letter content and approved recorded audio are available. This demo shows no Arabic letters and plays no pronunciation.';
  }
  return `${world.name} has been revealed. It is a preview in this demo. Playable lessons are planned for later, once verified content is ready.`;
}
export { previewMessage };

/* ---------- journey picker ---------- */

export function JourneyPicker({ progress, onChoose }: { progress: Progress; onChoose: (j: JourneyId) => void }) {
  return (
    <div className="picker">
      <div className="picker-head">
        <Logo />
        <h1 className="screen-title">Choose your journey</h1>
        <p className="lead">Two adventures. Start with either one, and switch whenever you like.</p>
      </div>
      <div className="journey-cards">
        {JOURNEYS.map((j) => {
          const worlds = WORLDS.filter((w) => w.journey === j.id);
          const t = journeyTotals(progress, j.id);
          return (
            <button key={j.id} type="button" className={`journey-card j-${j.id}`} onClick={() => onChoose(j.id)}>
              <span className="journey-scene" aria-hidden="true">
                {worlds.slice(0, 3).map((w) => (
                  <Landmark key={w.id} icon={w.icon} accent={w.palette.accent} ground={w.palette.ground} />
                ))}
              </span>
              <span className="journey-name">{j.name}</span>
              <span className="journey-sub">{j.subtitle}</span>
              <span className="journey-meta">
                <span className="pill">{worlds.length} worlds</span>
                <span className="pill">{t.total > 0 ? `${t.done} of ${t.total} levels done` : 'Coming soon'}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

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
    return <JourneyScene onChoose={onChooseJourney} />;
  }

  const worlds = WORLDS.filter((w) => w.journey === journey);
  const meta = JOURNEYS.find((j) => j.id === journey)!;
  const quest = nextQuest(progress, journey);
  const questWorld = quest ? worldById(quest.worldId) : undefined;
  const totals = journeyTotals(progress, journey);
  const pts: [number, number][] = [[50, 0], ...worlds.map((w): [number, number] => [w.x, mapY(w)]), [50, MAP_H]];
  const pathD = smoothPath(pts);
  const firstPreview = worlds.find((w) => worldDisplay(w, progress) === 'preview');

  return (
    <div className={`map-screen j-${journey}`}>
      <div className="map-top">
        <div className="journey-switch" role="group" aria-label="Switch journey">
          {JOURNEYS.map((j) => (
            <button
              key={j.id}
              type="button"
              aria-label={`Journey ${j.id}`}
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

      {PHOTO_MAP ? (
        <PhotoJourneyMap
          journey={journey}
          progress={progress}
          questWorldId={questWorld?.id}
          justRevealed={justRevealed}
          {...(reducedMotion !== undefined ? { reducedMotion } : {})}
          {...(onRevealDone ? { onRevealDone } : {})}
          onOpenWorld={onOpenWorld}
        />
      ) : (
      <div className="map" style={{ aspectRatio: `100 / ${MAP_H}` }}>
        <svg className="map-ground" viewBox={`0 0 100 ${MAP_H}`} aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id={`grass-${journey}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={journey === 'A' ? '#c9f0dc' : '#cfe9fb'} />
              <stop offset="0.12" stopColor={journey === 'A' ? '#a9e6a2' : '#a9e0c8'} />
              <stop offset="1" stopColor={journey === 'A' ? '#8fd58a' : '#8ccfb3'} />
            </linearGradient>
          </defs>
          <rect width="100" height={MAP_H} fill={`url(#grass-${journey})`} />
          <path d={`M0 22 C20 12 34 18 50 14 S84 8 100 18 V0 H0z`} fill={journey === 'A' ? '#d9f0ff' : '#dfe6ff'} />
          <path
            d={`M0 30 C18 18 30 26 46 20 S80 14 100 26 V22 C84 10 64 18 50 16 S16 14 0 24z`}
            fill="#b9e3b5"
            opacity="0.8"
          />
          {[30, 70, 110, 150, 190, 226].map((y, i) => (
            <ellipse key={y} cx={i % 2 ? 22 : 80} cy={y} rx={22} ry={7} fill="#fff" opacity={0.14} />
          ))}
          <path d={pathD} fill="none" stroke="#c7a978" strokeWidth={11} strokeLinecap="round" />
          <path d={pathD} fill="none" stroke="#f6e7c1" strokeWidth={8.5} strokeLinecap="round" />
          <path
            d={pathD}
            fill="none"
            stroke="#e8d3a2"
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeDasharray="0.1 6"
          />
          {DECOR[journey].map(decoNode)}
          {KIDS[journey].map(([a, x, y]) => (
            <g key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(0.2)`}>
              <KidShape avatar={a} />
            </g>
          ))}
          {questWorld && (
            <g
              className="player-kid"
              transform={`translate(${questWorld.x + (questWorld.x < 50 ? 20 : -20)} ${mapY(questWorld) + 6}) scale(0.24)`}
            >
              <KidShape avatar={progress.settings.avatar} />
            </g>
          )}
        </svg>

        {worlds.map((w) => {
          const display = worldDisplay(w, progress);
          const info = worldInfo(w, progress);
          const isQuest = questWorld?.id === w.id;
          const style = {
            left: `${w.x}%`,
            top: `${(mapY(w) / MAP_H) * 100}%`,
            '--accent': w.palette.accent,
            '--ground': w.palette.ground,
            '--wink': w.palette.ink,
          } as CSSProperties;
          return (
            <button
              key={w.id}
              type="button"
              className={`node s-${info.state}${isQuest ? ' quest' : ''}${justRevealed === w.id ? ' just-revealed' : ''}`}
              style={style}
              onClick={() => onOpenWorld(w.id)}
              aria-label={`${w.name}. ${display === 'playable' ? 'Playable' : display === 'preview' ? 'Preview' : 'Hidden in the mist'}`}
            >
              {isQuest && (
                <span className="quest-bubble" aria-hidden="true">
                  <Icon name="play" size={16} />
                </span>
              )}
              <span className="node-art">
                <Landmark icon={w.icon} accent={w.palette.accent} ground={w.palette.ground} />
                {info.state === 'locked' && (
                  <span className="mist" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                )}
                {info.state === 'locked' && (
                  <span className="badge lock" aria-hidden="true">
                    <Icon name="lock" size={22} />
                  </span>
                )}
                {info.state === 'completed' && (
                  <span className="badge done" aria-hidden="true">
                    <Icon name="check" size={20} />
                  </span>
                )}
              </span>
              <span className="node-label" aria-hidden="true">
                <span className="node-name">{w.name}</span>
                {info.levels.length > 0 && info.state !== 'locked' && info.state !== 'coming-soon' ? (
                  <span className="node-progress">
                    <b>
                      Lv {info.done}/{info.levels.length}
                    </b>
                    <span className="bar small">
                      <i style={{ width: `${(info.done / info.levels.length) * 100}%` }} />
                    </span>
                  </span>
                ) : (
                  <span className={`node-state s-${info.state}`}>{STATE_LABEL[info.state]}</span>
                )}
              </span>
            </button>
          );
        })}
      </div>
      )}
      <p className="map-foot">
        More worlds open as lessons are reviewed. All lessons here are demo content pending review.
      </p>
    </div>
  );
}

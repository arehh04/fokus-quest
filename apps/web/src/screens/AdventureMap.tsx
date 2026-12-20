import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { m } from 'motion/react';
import { chooseLine } from '@fokus-quest/shared/agents/companion';
import type { JourneyId, Progress, World } from '@fokus-quest/shared/types';
import { WORLDS } from '@fokus-quest/shared/data/worlds';
import { worldDisplay } from '@fokus-quest/shared/progress';
import { worldInfo, type WorldState } from '@fokus-quest/shared/worldState';
import { Bush, Cloud, Flowers, Icon, INK, KidShape, Landmark, Pine, Tree } from '../components/art/Art';
import { PipitBird } from '../components/Pipit';
import { smoothPath } from '../scenes/path';
import { Button } from '../ui';
import './screens.css';

/** Map coordinates: 100 units wide, MAP_H tall. World y (0..100 in the data) is stretched down the scroll. */
const MAP_H = 240;
const mapY = (w: World) => 24 + w.y * 2;

/** How long the mist takes to part. */
export const REVEAL_MS = 2600;

const STATE_LABEL: Record<WorldState, string> = {
  locked: 'Locked',
  'coming-soon': 'Coming soon',
  available: 'Start here',
  'in-progress': 'In progress',
  completed: 'Completed',
};

type Deco = [kind: 'tree' | 'pine' | 'bush' | 'flowers' | 'cloud' | 'pond', x: number, y: number, s?: number];

const DECOR: Record<JourneyId, Deco[]> = {
  A: [
    ['cloud', 16, 10, 0.35], ['cloud', 78, 14, 0.3], ['tree', 92, 36, 0.32], ['tree', 7, 66, 0.3],
    ['bush', 52, 56, 0.35], ['flowers', 62, 30, 0.6], ['tree', 94, 98, 0.3], ['pine', 6, 124, 0.32],
    ['bush', 92, 128, 0.32], ['flowers', 12, 152, 0.6], ['tree', 8, 182, 0.3], ['pine', 93, 168, 0.3],
    ['flowers', 88, 210, 0.6], ['tree', 92, 226, 0.34], ['bush', 10, 226, 0.36], ['flowers', 48, 92, 0.5],
    ['flowers', 52, 186, 0.5],
  ],
  B: [
    ['cloud', 20, 9, 0.35], ['cloud', 80, 16, 0.3], ['pond', 78, 40, 1], ['pine', 92, 64, 0.32],
    ['pine', 8, 78, 0.3], ['bush', 50, 64, 0.35], ['pond', 18, 104, 0.9], ['pine', 94, 112, 0.32],
    ['flowers', 52, 104, 0.6], ['tree', 7, 150, 0.32], ['pond', 84, 192, 0.8], ['pine', 92, 148, 0.3],
    ['flowers', 10, 190, 0.6], ['tree', 12, 226, 0.34], ['bush', 90, 228, 0.36],
  ],
};

const KIDS: Record<JourneyId, [avatar: number, x: number, y: number][]> = {
  A: [[1, 58, 124], [2, 40, 156]],
  B: [[3, 56, 144], [0, 46, 104]],
};

function decoNode([kind, x, y, s = 1]: Deco, i: number): ReactNode {
  if (kind === 'tree') return <Tree key={i} x={x} y={y} s={s} />;
  if (kind === 'pine') return <Pine key={i} x={x} y={y} s={s} />;
  if (kind === 'bush') return <Bush key={i} x={x} y={y} s={s} />;
  if (kind === 'flowers') return <Flowers key={i} x={x} y={y} s={s} />;
  if (kind === 'cloud') return <Cloud key={i} x={x} y={y} s={s} />;
  return <ellipse key={i} cx={x} cy={y} rx={10 * s} ry={5 * s} fill="#8fd3f2" stroke={INK} strokeWidth={0.8} />;
}

function MapGround({ journey, pathD }: { journey: JourneyId; pathD: string }) {
  const a = journey === 'A';
  return (
    <svg className="am-ground" viewBox={`0 0 100 ${MAP_H}`} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`am-grass-${journey}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={a ? '#c9f0dc' : '#cfe9fb'} />
          <stop offset="0.12" stopColor={a ? '#a9e6a2' : '#a9e0c8'} />
          <stop offset="1" stopColor={a ? '#8fd58a' : '#8ccfb3'} />
        </linearGradient>
      </defs>
      <rect width="100" height={MAP_H} fill={`url(#am-grass-${journey})`} />
      <path d="M0 22 C20 12 34 18 50 14 S84 8 100 18 V0 H0z" fill={a ? '#d9f0ff' : '#dfe6ff'} />
      <path d="M0 30 C18 18 30 26 46 20 S80 14 100 26 V22 C84 10 64 18 50 16 S16 14 0 24z" fill="#b9e3b5" opacity="0.8" />
      {[30, 70, 110, 150, 190, 226].map((y, i) => (
        <ellipse key={y} cx={i % 2 ? 22 : 80} cy={y} rx={22} ry={7} fill="#fff" opacity={0.14} />
      ))}
      <path d={pathD} fill="none" stroke="#c7a978" strokeWidth={11} strokeLinecap="round" />
      <path d={pathD} fill="none" stroke="#f6e7c1" strokeWidth={8.5} strokeLinecap="round" />
      <path d={pathD} fill="none" stroke="#e8d3a2" strokeWidth={2.4} strokeLinecap="round" strokeDasharray="0.1 6" />
      {DECOR[journey].map(decoNode)}
      {KIDS[journey].map(([k, x, y]) => (
        <g key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(0.2)`}>
          <KidShape avatar={k} />
        </g>
      ))}
    </svg>
  );
}

interface Props {
  journey: JourneyId;
  progress: Progress;
  questWorldId?: string;
  justRevealed: string | null;
  reducedMotion?: boolean;
  /** Called when the mist has parted (or the player skipped). The caller then clears the pending reveal. */
  onRevealDone?: () => void;
  onOpenWorld: (worldId: string) => void;
}

/** The journey map: drawn ground and path, one button per world, fog on hidden worlds, Pipit at the next quest. */
export default function AdventureMap({ journey, progress, questWorldId, justRevealed, reducedMotion = false, onRevealDone, onOpenWorld }: Props) {
  const worlds = WORLDS.filter((w) => w.journey === journey);
  const pts: [number, number][] = [[50, 0], ...worlds.map((w): [number, number] => [w.x, mapY(w)]), [50, MAP_H]];
  const pathD = smoothPath(pts);
  const revealing = worlds.find((w) => w.id === justRevealed);

  // Reduced motion shows the final state at once. Otherwise the mist parts, then the label pops in.
  useEffect(() => {
    if (!revealing || !onRevealDone) return;
    if (reducedMotion) {
      onRevealDone();
      return;
    }
    const t = window.setTimeout(onRevealDone, REVEAL_MS);
    return () => window.clearTimeout(t);
  }, [revealing, reducedMotion, onRevealDone]);

  const questIndex = worlds.findIndex((w) => w.id === questWorldId);
  const place = (w: World): [number, number] => [w.x, (mapY(w) / MAP_H) * 100];

  return (
    <div className="am" data-journey={journey} role="group" aria-label={`${journey === 'A' ? 'Islamic Studies' : 'Quran Reading'} map`} style={{ aspectRatio: `100 / ${MAP_H}` }}>
      <MapGround journey={journey} pathD={pathD} />
      {worlds.map((w) => {
        const info = worldInfo(w, progress);
        const display = worldDisplay(w, progress);
        const quest = questWorldId === w.id;
        const parting = justRevealed === w.id && !reducedMotion;
        const [x, y] = place(w);
        const style = { '--x': `${x}%`, '--y': `${y}%`, '--accent': w.palette.accent } as CSSProperties;
        return (
          <button
            key={w.id}
            type="button"
            className={`am-node s-${info.state}${quest ? ' quest' : ''}${justRevealed === w.id ? ' just-revealed' : ''}`}
            style={style}
            onClick={() => onOpenWorld(w.id)}
            aria-label={`${w.name}. ${display === 'playable' ? 'Playable' : display === 'preview' ? 'Preview' : 'Hidden in the mist'}`}
          >
            {quest && (
              <span className="am-go" aria-hidden="true" data-text="Play">
                <Icon name="play" size={12} />
              </span>
            )}
            <m.span
              className="am-art"
              aria-hidden="true"
              initial={false}
              animate={justRevealed === w.id && !reducedMotion ? { scale: [0.85, 1.1, 1] } : { scale: 1 }}
              transition={{ duration: 0.7, delay: justRevealed === w.id ? REVEAL_MS / 1000 - 0.7 : 0 }}
            >
              <Landmark icon={w.icon} accent={w.palette.accent} ground={w.palette.ground} />
              {info.state === 'locked' && (
                <m.span
                  className="am-fog"
                  data-parting={parting ? 'true' : 'false'}
                  initial={false}
                  animate={parting ? { opacity: 0, scale: 1.5 } : { opacity: 1, scale: 1 }}
                  transition={{ duration: parting ? REVEAL_MS / 1000 : 0, ease: 'easeOut' }}
                >
                  <i /><i /><i />
                </m.span>
              )}
            </m.span>
            <span className="am-label" aria-hidden="true">
              <span className="am-name">
                {info.state === 'locked' && <Icon name="lock" size={14} />}
                {info.state === 'completed' && <Icon name="star" size={14} />}
                {w.name}
              </span>
              <span
                className="am-state"
                data-text={
                  info.levels.length > 0 && info.state !== 'locked' && info.state !== 'coming-soon'
                    ? `Lv ${info.done}/${info.levels.length}`
                    : STATE_LABEL[info.state]
                }
              />
            </span>
          </button>
        );
      })}
      {questIndex >= 0 && (
        <PipitFlight
          from={questIndex > 0 ? place(worlds[questIndex - 1]!) : [50, 100]}
          to={place(worlds[questIndex]!)}
          reducedMotion={reducedMotion}
          worldName={worlds[questIndex]!.name}
          // A new target (after a level) makes Pipit fly again.
          key={`${journey}:${questWorldId}`}
        />
      )}
      {revealing && (
        <div className="am-reveal" role="status">
          <p>
            <strong>A new region appears!</strong> The mist clears to show {revealing.name}: {revealing.topics}. It is a preview in this demo.
          </p>
          <Button variant="quiet" onClick={onRevealDone}>Skip</Button>
        </div>
      )}
    </div>
  );
}

/** Pipit flies from the previous location to the next quest, then lands with a speech bubble (Req 16.4, 16.6). */
function PipitFlight({ from, to, reducedMotion, worldName }: { from: [number, number]; to: [number, number]; reducedMotion: boolean; worldName: string }) {
  const [landed, setLanded] = useState(reducedMotion);
  useEffect(() => {
    if (reducedMotion) {
      setLanded(true);
      return;
    }
    // One frame at the start position, so the browser has something to animate from.
    const id = window.requestAnimationFrame(() => setLanded(true));
    return () => window.cancelAnimationFrame(id);
  }, [reducedMotion]);

  const at = landed ? to : from;
  const line = chooseLine({ event: 'level_intro', facts: {}, locale: 'en' }, undefined, worldName.length);
  const style = { '--x': `${at[0]}%`, '--y': `${at[1]}%` } as CSSProperties;
  return (
    <span className={`am-pipit${landed ? ' landed' : ''}`} style={style} data-landing={landed ? 'true' : 'false'}>
      <PipitBird mood="cheer" size={54} />
      {landed && <span className="am-pipit-bubble" role="note">{line.text}</span>}
    </span>
  );
}

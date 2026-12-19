import type { ReactNode } from 'react';
import type { JourneyId, LevelDef, Progress } from '@fokus-quest/shared/types';
import { isLevelUnlocked } from '@fokus-quest/shared/progress';
import { LEVELS } from '@fokus-quest/shared/data/content';
import Ambient from './art/Ambient';
import { JOURNEYS } from '@fokus-quest/shared/data/worlds';

/**
 * Full-screen illustrated scenes (720x1280 art in /public/scenes).
 * The art has its buttons drawn in. Each drawn button gets a real, labelled
 * button placed over it ("hotspot"), positioned in percent of the artwork,
 * so it lines up at every screen size.
 */

/** left, top, width, height in percent of the 720x1280 artwork. */
type Box = [left: number, top: number, width: number, height: number];

function boxStyle([left, top, width, height]: Box) {
  return { left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` };
}

function Hotspot({ box, label, onClick, pressed }: { box: Box; label: string; onClick: () => void; pressed?: boolean }) {
  return (
    <button
      type="button"
      className={`hotspot${pressed ? ' pressed' : ''}`}
      style={boxStyle(box)}
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
    />
  );
}

/** Covers drawn text that would not be true in this build. */
function Patch({ box, children }: { box: Box; children: ReactNode }) {
  return (
    <span className="scene-patch" style={boxStyle(box)}>
      {children}
    </span>
  );
}

function Scene({
  src,
  label,
  inline,
  children,
}: {
  src: string;
  label: string;
  inline?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={`photo-scene${inline ? ' inline' : ''}`}
      role={inline ? undefined : 'dialog'}
      aria-modal={inline ? undefined : true}
      aria-label={label}
    >
      {!inline && <div className="photo-backdrop" style={{ backgroundImage: `url(${sceneUrl(src)})` }} aria-hidden="true" />}
      <div className="photo-frame">
        <img src={sceneUrl(src)} alt="" draggable={false} />
        <Ambient kind="scene" />
        {children}
      </div>
    </div>
  );
}

/* ---------- 1. Title ---------- */

export function TitleScene({ sound, onSound, onStart }: { sound: boolean; onSound: () => void; onStart: () => void }) {
  return (
    <Scene src="scenes/title.jpg" label="Fokus Quest">
      <h1 className="sr-only">Fokus Quest</h1>
      <Hotspot box={[84.7, 2.2, 11.4, 6.3]} label={sound ? 'Turn sounds off' : 'Turn sounds on'} pressed={sound} onClick={onSound} />
      {!sound && <span className="scene-mute" style={boxStyle([84.7, 2.2, 11.4, 6.3])} aria-hidden="true" />}
      <Hotspot box={[22, 87.3, 56, 7.2]} label="Start Adventure" onClick={onStart} />
    </Scene>
  );
}

/* ---------- 2. Choose your adventurer ---------- */

const CARDS: { avatar: number; name: string; box: Box }[] = [
  { avatar: 0, name: 'Ammar', box: [7.6, 36.7, 40.4, 42.3] },
  { avatar: 1, name: 'Aisyah', box: [52.8, 36.7, 39.6, 42.3] },
];

export function AdventurerScene({
  avatar,
  onPick,
  onBack,
  onContinue,
  inline,
  backLabel = 'Back',
}: {
  avatar: number;
  onPick: (avatar: number) => void;
  onBack: () => void;
  onContinue: () => void;
  inline?: boolean;
  backLabel?: string;
}) {
  const chosen = avatar === 1 ? 1 : 0;
  return (
    <Scene src="scenes/adventurer.jpg" label="Choose your adventurer" inline={inline}>
      {inline ? <h2 className="sr-only">Choose your adventurer</h2> : <h1 className="sr-only">Choose your adventurer</h1>}
      <Hotspot box={[3.9, 2.2, 11.6, 6.4]} label={backLabel} onClick={onBack} />
      {CARDS.map((c) => (
        <span
          key={c.name}
          className={`card-ring${c.avatar === chosen ? ' on' : ' off'}`}
          style={boxStyle(c.box)}
          aria-hidden="true"
        />
      ))}
      {CARDS.map((c) => (
        <Hotspot key={c.name} box={c.box} label={`Choose ${c.name}`} pressed={c.avatar === chosen} onClick={() => onPick(c.avatar)} />
      ))}
      <Hotspot box={[29.6, 87.3, 40.3, 7.4]} label="Continue" onClick={onContinue} />
    </Scene>
  );
}

/* ---------- 3. Choose your journey (shown inside the map screen) ---------- */

const JOURNEY_BOX: Record<JourneyId, Box> = {
  A: [12.2, 21.9, 75.6, 30.1],
  B: [12.2, 53.9, 75.6, 30.3],
};

export function JourneyScene({
  onChoose,
  onBack,
  chips,
}: {
  onChoose: (j: JourneyId) => void;
  onBack?: () => void;
  chips?: Record<JourneyId, string>;
}) {
  return (
    <Scene src="scenes/journeys.jpg" label="Choose your journey" inline>
      <h1 className="sr-only">Choose your journey</h1>
      {onBack && <Hotspot box={[3.9, 2.2, 11.6, 6.4]} label="Back to adventurer" onClick={onBack} />}
      {JOURNEYS.map((j) => (
        <Hotspot key={j.id} box={JOURNEY_BOX[j.id]} label={`${j.name}. ${j.subtitle}`} onClick={() => onChoose(j.id)} />
      ))}
      {chips &&
        JOURNEYS.map((j) => (
          <span
            key={`chip-${j.id}`}
            className="journey-chip"
            style={{ top: `${JOURNEY_BOX[j.id][1] + 1.6}%` }}
            aria-hidden="true"
          >
            {chips[j.id]}
          </span>
        ))}
    </Scene>
  );
}

/* ---------- 4. Break offer and rest ---------- */

export function BreakOfferScene({ onRest, onKeepPlaying }: { onRest: () => void; onKeepPlaying: () => void }) {
  return (
    <Scene src="scenes/break.jpg" label="Take a little break">
      <h2 className="sr-only">Let us take a little break</h2>
      <Patch box={[57, 2.4, 39, 5.4]}>Nothing is lost</Patch>
      <Hotspot box={[8.6, 87.3, 39.3, 7.4]} label="Take a Break" onClick={onRest} />
      <Hotspot box={[52, 87.3, 39.3, 7.4]} label="Keep Playing" onClick={onKeepPlaying} />
    </Scene>
  );
}

export function RestScene({
  resting,
  onReady,
  onKeepResting,
}: {
  resting: boolean;
  onReady: () => void;
  onKeepResting: () => void;
}) {
  return (
    <Scene src="scenes/rest.jpg" label="Focus break">
      <h2 className="sr-only">Focus break. Breathe slowly. The next activity will be simpler.</h2>
      <Hotspot box={[3.9, 2.2, 11.6, 6.4]} label="Back to the activity" onClick={onReady} />
      <Hotspot box={[28.5, 81.9, 43, 7.1]} label="I'm Ready!" onClick={onReady} />
      <Hotspot box={[29.6, 90.5, 40.5, 5.8]} label="Keep Resting" onClick={onKeepResting} />
      <Patch box={[24, 96.4, 52, 2.6]}>{resting ? 'Rest as long as you like.' : 'Nothing is lost.'}</Patch>
    </Scene>
  );
}

/* ---------- photo backdrops, concept art and celebration ---------- */

/** Resolves an image in /public against the deploy base path. */
export function sceneUrl(path: string): string {
  return `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`;
}

export const WORLD_PHOTOS: Record<string, { src: string; position: string }> = {
  'faith-village': { src: 'scenes/title.jpg', position: 'center 42%' },
  'prayer-garden': { src: 'scenes/prayer-garden.jpg', position: 'center 22%' },
  // Oasis scenery only; the Arabic letter cards lower in this picture stay out of view.
  'letter-island': { src: 'scenes/oasis.jpg', position: 'center 30%' },
};

/** Concept art for planned activities. Shown as pictures only, never as lessons. */
const CONCEPTS: Record<string, { src: string; caption: string }[]> = {
  'prayer-garden': [
    { src: 'scenes/concept-wudu-lesson.jpg', caption: 'Wudu lesson idea' },
    { src: 'scenes/concept-wudu-steps.jpg', caption: 'Step-by-step idea' },
  ],
};

export function SneakPeek({ worldId }: { worldId: string }) {
  const items = CONCEPTS[worldId];
  if (!items) return null;
  return (
    <section className="sneak-peek" aria-labelledby={`peek-${worldId}`}>
      <h2 id={`peek-${worldId}`}>Sneak peek</h2>
      <p>
        Concept art for activities we are still designing. These pictures are not lessons, and their wording is pending
        review by a qualified teacher.
      </p>
      <ul>
        {items.map((item) => (
          <li key={item.src}>
            <img src={sceneUrl(item.src)} alt={`Concept art: ${item.caption}`} loading="lazy" />
            <span>{item.caption}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Two adventurers celebrating. Cropped so drawn numbers and stars never show. */
export function CelebrateBanner() {
  return <div className="celebrate-banner" style={{ backgroundImage: `url(${sceneUrl('scenes/celebrate.jpg')})`, backgroundPosition: 'center 45%' }} aria-hidden="true" />;
}

/* ---------- Faith Village: the illustrated map with the five level stones ---------- */

/**
 * The village artwork is cropped to the band between its drawn HUD (top 11%) and its
 * drawn menu bar (bottom 14%), so only the village shows. Each stone gets a real
 * token that shows the player's true state and covers the drawn lock or star.
 */
const CROP_TOP = 11; // percent of the 1280 px artwork hidden at the top
const CROP_BAND = 75; // percent of the artwork height that stays visible

/** Stone centres in percent of the full 720x1280 artwork, level 1 to 5. */
const STONES: [x: number, y: number][] = [
  [38.6, 80.8],
  [57.6, 72.6],
  [86.1, 63.6],
  [70.1, 54.4],
  [32.0, 49.8],
];

function bandTop(yPercent: number): string {
  return `${((yPercent - CROP_TOP) / CROP_BAND) * 100}%`;
}

export function FaithVillageMap({
  levels,
  progress,
  onPlay,
}: {
  levels: LevelDef[];
  progress: Progress;
  onPlay: (levelId: string) => void;
}) {
  const next = levels.find((l) => isLevelUnlocked(progress, l, LEVELS) && !progress.completed.includes(l.id));
  return (
    <div className="world-photo-map" role="group" aria-label="Faith Village map">
      <img src={sceneUrl('scenes/prayer-garden.jpg')} alt="" draggable={false} />
      <Ambient kind="village" />
      {levels.map((level, i) => {
        const [x, y] = STONES[i] ?? STONES[STONES.length - 1];
        const unlocked = isLevelUnlocked(progress, level, LEVELS);
        const done = progress.completed.includes(level.id);
        const stars = progress.stars[level.id] ?? 0;
        const state = done ? 'done' : next?.id === level.id ? 'next' : unlocked ? 'open' : 'locked';
        const status = done ? `Completed, ${stars} of 3 stars` : unlocked ? 'Ready to play' : 'Locked. Finish the previous level first';
        return (
          <button
            key={level.id}
            type="button"
            className={`stone-token s-${state}`}
            style={{ left: `${x}%`, top: bandTop(y) }}
            disabled={!unlocked}
            aria-label={`Level ${level.order}: ${level.title}. ${status}`}
            onClick={() => onPlay(level.id)}
          >
            <span className="stone-face">{level.order}</span>
            {state === 'locked' && <span className="stone-lock" aria-hidden="true" />}
            {done && (
              <span className="stone-stars" aria-hidden="true">
                {[0, 1, 2].map((n) => (
                  <i key={n} className={n < stars ? 'on' : ''} />
                ))}
              </span>
            )}
            {state === 'next' && <span className="stone-go" aria-hidden="true">Play</span>}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Rewards: "My Learning Progress" with live numbers ---------- */

export interface ProgressFigures {
  xp: number;
  levelsDone: number;
  levelsTotal: number;
  stars: number;
  maxStars: number;
  faithVillageDone: boolean;
}

function Tile({ box, value, label, icon }: { box: Box; value: string; label: string; icon: ReactNode }) {
  return (
    <span className="pg-tile" style={boxStyle(box)} aria-label={`${value} ${label}`} role="img">
      <span className="pg-tile-value" aria-hidden="true">
        {icon}
        {value}
      </span>
      <span className="pg-tile-label" aria-hidden="true">
        {label}
      </span>
    </span>
  );
}

function Track({ box, title, note, count, ratio, tone }: { box: Box; title: string; note: string; count: string; ratio: number; tone: 'teal' | 'gold' }) {
  return (
    <span className={`pg-track ${tone}`} style={boxStyle(box)}>
      <span className="pg-track-head">
        <b>{title}</b>
        <small>{count}</small>
      </span>
      <span className="pg-track-note">{note}</span>
      <span className="pg-bar" aria-hidden="true">
        <i style={{ width: `${Math.round(ratio * 100)}%` }} />
      </span>
    </span>
  );
}

function Badge({ box, label, earned, hint }: { box: Box; label: string; earned: boolean; hint: string }) {
  return (
    <span className={`pg-badge${earned ? ' earned' : ''}`} style={boxStyle(box)} aria-label={`${label}: ${earned ? 'earned' : hint}`} role="img">
      <span className="pg-badge-icon" aria-hidden="true">{earned ? '★' : '☆'}</span>
      <span className="pg-badge-label" aria-hidden="true">{label}</span>
    </span>
  );
}

export function ProgressScene({
  figures,
  onContinue,
  onHome,
}: {
  figures: ProgressFigures;
  onContinue: () => void;
  onHome: () => void;
}) {
  const f = figures;
  const note = f.levelsDone === 0 ? 'Ready to start!' : f.levelsDone === f.levelsTotal ? 'Every level complete!' : 'Keep exploring!';
  return (
    <Scene src="scenes/progress.jpg" label="My learning progress" inline>
      <h1 className="sr-only">My learning progress</h1>
      <Hotspot box={[3.9, 2.2, 11.7, 6.6]} label="Back to map" onClick={onHome} />
      <Tile box={[12.6, 48.1, 22.6, 5.6]} value={String(f.xp)} label="XP earned" icon={<i className="pg-ico star" />} />
      <Tile box={[38.7, 48.1, 22.8, 5.6]} value={`${f.levelsDone} / ${f.levelsTotal}`} label="Levels completed" icon={<i className="pg-ico check" />} />
      <Tile box={[64.6, 48.1, 22.8, 5.6]} value={`${f.stars} / ${f.maxStars}`} label="Stars collected" icon={<i className="pg-ico star" />} />
      <Track
        box={[23.4, 57.4, 63.6, 5.2]}
        title="Islamic Studies"
        note={note}
        count={`${f.levelsDone} of ${f.levelsTotal} levels`}
        ratio={f.levelsTotal ? f.levelsDone / f.levelsTotal : 0}
        tone="teal"
      />
      <Track box={[23.4, 64.9, 63.6, 5.2]} title="Quran Reading" note="Opens when verified content is ready." count="Coming soon" ratio={0} tone="gold" />
      <Badge box={[12.5, 73.9, 22.6, 6]} label="First Level" earned={f.levelsDone >= 1} hint="finish any level" />
      <Badge box={[38.6, 73.9, 22.8, 6]} label="Pillar Explorer" earned={f.faithVillageDone} hint="finish Faith Village" />
      <Badge box={[65, 73.9, 22.6, 6]} label="Star Collector" earned={f.stars >= 10} hint="collect 10 stars" />
      <Hotspot box={[21.1, 82, 57.8, 6.9]} label="Continue Adventure" onClick={onContinue} />
      <Hotspot box={[29.7, 90.5, 40.5, 5.6]} label="Back to Home" onClick={onHome} />
    </Scene>
  );
}

/* ---------- Level complete: the "Level Complete!" artwork with live results ---------- */

/** The three drawn stars, left to right, in percent of the 720x1280 artwork. */
const LC_STARS: Box[] = [
  [27.5, 26.6, 13.9, 8.2],
  [42.4, 24.4, 14.8, 8.6],
  [58.6, 26.6, 13.9, 8.2],
];

export interface LevelCompleteInfo {
  worldName: string;
  levelOrder: number;
  starsEarned: number;
  xpGained: number;
  streakBonus: number;
  firstCompletion: boolean;
  sessionLevels: number;
  /** Line about what opened next, if anything. */
  status: string;
  coach: string;
  coachIsAi: boolean;
}

export function LevelCompleteScene({
  info,
  onNext,
  onWorld,
  onMap,
}: {
  info: LevelCompleteInfo;
  /** Missing when this was the last level of the world. */
  onNext?: () => void;
  onWorld: () => void;
  onMap: () => void;
}) {
  return (
    <Scene src="scenes/celebrate.jpg" label="Level complete">
      <h2 className="sr-only">Level complete!</h2>
      <span className="lc-stars" style={boxStyle([27, 23.5, 46, 12])} role="img" aria-label={`${info.starsEarned} of 3 stars`} />
      {LC_STARS.map((box, i) =>
        i < info.starsEarned ? (
          <span key={i} className="lc-star-shine" style={boxStyle(box)} aria-hidden="true" />
        ) : (
          <span key={i} className="lc-star-dim" style={boxStyle(box)} aria-hidden="true" />
        ),
      )}
      <span className="lc-banner" style={boxStyle([28.5, 60.2, 43, 3.6])}>
        {info.worldName} · Level {info.levelOrder}
      </span>
      <div className="lc-card" style={boxStyle([13.6, 64.9, 72.8, 13.6])}>
        <p className="lc-line">
          <b className="lc-xp">+{info.xpGained} XP</b>
          <span>
            {info.streakBonus > 0 ? ` incl. ${info.streakBonus} session bonus` : ''}
            {` · ${info.sessionLevels} level${info.sessionLevels === 1 ? '' : 's'} this session`}
          </span>
        </p>
        {!info.firstCompletion && <p className="lc-note">You practised again. Your best stars are kept.</p>}
        <p className="lc-status">{info.status}</p>
        <p className="lc-coach">
          {info.coach}
          {info.coachIsAi && <small className="ai-note">Friendly wording by AI</small>}
        </p>
      </div>
      {onNext && (
        <button type="button" className="lc-world" onClick={onWorld}>
          Back to world
        </button>
      )}
      <button type="button" className="lc-main" style={boxStyle([31.6, 82.7, 36.8, 5])} onClick={onNext ?? onWorld}>
        {onNext ? 'Next level' : 'Back to world'}
      </button>
      <Hotspot box={[29.9, 90.6, 40.3, 6.2]} label="Back to map" onClick={onMap} />
    </Scene>
  );
}

/** Warm the browser cache with every scene picture so screens never appear blank on phones. */
export function preloadScenes() {
  const files = [
    'title', 'adventurer', 'journeys', 'adventure-map', 'prayer-garden', 'quiz',
    'break', 'rest', 'celebrate', 'progress', 'oasis',
  ];
  for (const f of files) {
    const img = new Image();
    img.decoding = 'async';
    img.src = sceneUrl(`scenes/${f}.jpg`);
  }
}

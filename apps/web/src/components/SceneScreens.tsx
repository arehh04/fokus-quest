import type { ReactNode } from 'react';
import type { JourneyId, LevelDef, Progress } from '@fokus-quest/shared/types';
import { isLevelUnlocked } from '@fokus-quest/shared/progress';
import { LEVELS } from '@fokus-quest/shared/data/content';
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
}: {
  avatar: number;
  onPick: (avatar: number) => void;
  onBack: () => void;
  onContinue: () => void;
}) {
  const chosen = avatar === 1 ? 1 : 0;
  return (
    <Scene src="scenes/adventurer.jpg" label="Choose your adventurer">
      <h1 className="sr-only">Choose your adventurer</h1>
      <Hotspot box={[3.9, 2.2, 11.6, 6.4]} label="Back" onClick={onBack} />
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

export function JourneyScene({ onChoose, onBack }: { onChoose: (j: JourneyId) => void; onBack?: () => void }) {
  return (
    <Scene src="scenes/journeys.jpg" label="Choose your journey" inline>
      <h1 className="sr-only">Choose your journey</h1>
      {onBack && <Hotspot box={[3.9, 2.2, 11.6, 6.4]} label="Back to adventurer" onClick={onBack} />}
      {JOURNEYS.map((j) => (
        <Hotspot key={j.id} box={JOURNEY_BOX[j.id]} label={`${j.name}. ${j.subtitle}`} onClick={() => onChoose(j.id)} />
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
};

/** Concept art for planned activities. Shown as pictures only, never as lessons. */
const CONCEPTS: Record<string, { src: string; caption: string }[]> = {
  'faith-village': [{ src: 'scenes/concept-picture-quiz.jpg', caption: 'Picture quiz idea' }],
  'prayer-garden': [
    { src: 'scenes/concept-wudu-lesson.jpg', caption: 'Wudu lesson idea' },
    { src: 'scenes/concept-wudu-steps.jpg', caption: 'Step-by-step idea' },
    { src: 'scenes/concept-world-path.jpg', caption: 'New region idea' },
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
  return <div className="celebrate-banner" style={{ backgroundImage: `url(${sceneUrl('scenes/celebrate.jpg')})` }} aria-hidden="true" />;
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

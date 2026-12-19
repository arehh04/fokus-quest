import { useEffect, useRef, useState } from 'react';
import type { ActivityType, Concept, LevelDef, Progress, SessionStats } from '@fokus-quest/shared/types';
import { LEVELS } from '@fokus-quest/shared/data/content';
import { WORLDS, worldById } from '@fokus-quest/shared/data/worlds';
import { conceptsFor, selectReview } from '@fokus-quest/shared/agents/contentAgent';
import { coachMessage } from '@fokus-quest/shared/agents/coachAgent';
import { evaluate, type Adaptation } from '@fokus-quest/shared/agents/focusAgent';
import { completeLevel, type Outcome } from '@fokus-quest/shared/progress';
import { playTone } from '../lib/sound';
import QuickTap from './games/QuickTap';
import MatchPair from './games/MatchPair';
import SortGroups from './games/SortGroups';
import { PendingBadge, Stars } from './Bits';
import { Guide, Icon } from './art/Art';
import { BreakOfferScene, CelebrateBanner, RestScene } from './SceneScreens';
import { rewordCoachLine, type CoachContext } from '../lib/coachLLM';

type Stage = 'discover' | 'play' | 'understand' | 'review' | 'progress';
const STAGES: { id: Stage; label: string }[] = [
  { id: 'discover', label: 'Discover' },
  { id: 'play', label: 'Play' },
  { id: 'understand', label: 'Understand' },
  { id: 'review', label: 'Review' },
  { id: 'progress', label: 'Progress' },
];

const STAGE_ICON = { discover: 'star', play: 'tap', understand: 'check', review: 'pair', progress: 'rewards' } as const;
const STAGE_GUIDE: Record<Stage, string> = {
  discover: 'Let us explore the ideas first. Move at your own pace.',
  play: 'Choose the answer that fits best. You can always try again.',
  understand: 'Here is what you discovered in this round.',
  review: 'A short review helps the idea settle in. Nothing was lost.',
  progress: 'Quest complete. Look at what you earned!',
};

interface Props {
  level: LevelDef;
  progress: Progress;
  session: SessionStats;
  onSessionUpdate: (fn: (s: SessionStats) => SessionStats) => void;
  onCommit: (outcome: Outcome) => void;
  onExit: (to: 'map' | 'world') => void;
  onNext: (levelId: string) => void;
}

interface StageProps {
  onPause: () => void;
  onExit: () => void;
  xp: number;
  coach?: string;
}

interface AdaptState {
  simplified: boolean;
  hints: boolean;
  switchTo: ActivityType | null;
  breakOffered: boolean;
}

export default function LevelFlow({ level, progress, session, onSessionUpdate, onCommit, onExit, onNext }: Props) {
  const [stage, setStage] = useState<Stage>('discover');
  const [discoverIdx, setDiscoverIdx] = useState(0);
  const [firstTry, setFirstTry] = useState<Record<string, boolean>>({});
  const [adapt, setAdapt] = useState<AdaptState>({
    simplified: false,
    hints: false,
    switchTo: null,
    breakOffered: false,
  });
  const [coachLine, setCoachLine] = useState('');
  const [aiLine, setAiLine] = useState<{ base: string; text: string } | null>(null);
  const [nudge, setNudge] = useState(false);
  const [breakView, setBreakView] = useState<'offer' | 'rest' | null>(null);
  const [restingLonger, setRestingLonger] = useState(false);
  const breakOpen = breakView !== null;
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  const consecutive = useRef(0);
  const times = useRef<number[]>([]);
  const lastInteraction = useRef(Date.now());
  const questionStart = useRef(Date.now());
  const counter = useRef(0);
  const applied = useRef(new Set<string>());
  const nudgeShown = useRef(false);
  const committed = useRef(false);
  const stageRef = useRef<Stage>('discover');
  const sceneRef = useRef<HTMLDivElement>(null);
  stageRef.current = stage;

  const soundOn = progress.settings.sound;
  const world = worldById(level.worldId);
  const playConcepts = conceptsFor(level.playConceptIds);
  const missed = selectReview(level, firstTry);
  const discoverConcepts = conceptsFor(level.discoverConceptIds);

  /** Shows an approved Coach message now; swaps in safe AI wording if the API returns it. */
  function say(context: CoachContext, text: string) {
    setCoachLine(text);
    void rewordCoachLine(context, text).then((r) => {
      if (r.source === 'llm') setAiLine({ base: text, text: r.text });
    });
  }

  function applyAdaptation(a: Adaptation) {
    if (a.kind === 'gentle-nudge') {
      if (!nudgeShown.current) {
        nudgeShown.current = true;
        setNudge(true);
        say('nudge', coachMessage('nudge', counter.current));
        logAdaptation(a);
      }
      return;
    }
    if (applied.current.has(a.kind)) return;
    applied.current.add(a.kind);
    logAdaptation(a);
    if (a.kind === 'simplify-choices') {
      setAdapt((s) => ({ ...s, simplified: true }));
      say('simplified', coachMessage('simplified', counter.current));
    } else if (a.kind === 'offer-hint') {
      setAdapt((s) => ({ ...s, hints: true }));
    } else if (a.kind === 'switch-activity' && a.switchTo) {
      setAdapt((s) => ({ ...s, switchTo: a.switchTo ?? null }));
    } else if (a.kind === 'offer-break') {
      setAdapt((s) => ({ ...s, breakOffered: true }));
      setBreakView((v) => v ?? 'offer');
    }
  }

  function logAdaptation(a: Adaptation) {
    onSessionUpdate((s) => ({
      ...s,
      adaptations: [...s.adaptations, { at: Date.now(), kind: a.kind, text: a.reason }],
    }));
  }

  function runFocus() {
    const currentActivity: ActivityType =
      stageRef.current === 'review' && adapt.switchTo ? adapt.switchTo : level.playType;
    const list = evaluate({
      responseTimesMs: times.current,
      consecutiveIncorrect: consecutive.current,
      msSinceLastInteraction: Date.now() - lastInteraction.current,
      currentActivity,
    });
    list.forEach(applyAdaptation);
  }

  // Idle check. Pauses are never penalised: they only make a hint or break available.
  const runFocusRef = useRef(runFocus);
  runFocusRef.current = runFocus;
  useEffect(() => {
    if ((stage !== 'play' && stage !== 'review') || breakOpen) return;
    const id = window.setInterval(() => runFocusRef.current(), 1000);
    return () => window.clearInterval(id);
  }, [stage, breakOpen]);

  // Each step of the level starts at the top of the scrollable scene.
  useEffect(() => {
    if (sceneRef.current) sceneRef.current.scrollTop = 0;
  }, [stage]);

  function touch() {
    lastInteraction.current = Date.now();
    if (nudgeShown.current) {
      nudgeShown.current = false;
      setNudge(false);
    }
  }

  function onAttempt(conceptId: string, correct: boolean) {
    const now = Date.now();
    counter.current += 1;
    onSessionUpdate((s) => ({ ...s, attempts: s.attempts + 1 }));
    if (stageRef.current === 'play' && !(conceptId in firstTry)) {
      setFirstTry((prev) => ({ ...prev, [conceptId]: correct }));
      if (correct) onSessionUpdate((s) => ({ ...s, firstTryCorrect: s.firstTryCorrect + 1 }));
    }
    if (correct) {
      consecutive.current = 0;
      times.current.push(now - questionStart.current);
      questionStart.current = now;
      playTone('good', soundOn);
    } else {
      consecutive.current += 1;
      playTone('soft', soundOn);
    }
    lastInteraction.current = now;
    runFocus();
  }

  function openBreak() {
    setBreakView('rest');
    setRestingLonger(false);
    say('break', coachMessage('break', counter.current));
    onSessionUpdate((s) => ({ ...s, breaks: s.breaks + 1 }));
  }

  function keepPlaying() {
    setBreakView(null);
    lastInteraction.current = Date.now();
    questionStart.current = Date.now();
  }

  function resume() {
    setBreakView(null);
    setAdapt((s) => ({ ...s, simplified: true }));
    lastInteraction.current = Date.now();
    questionStart.current = Date.now();
    consecutive.current = 0;
    say('resume', coachMessage('resume', counter.current));
  }

  function startPlay() {
    questionStart.current = Date.now();
    lastInteraction.current = Date.now();
    setStage('play');
  }

  function afterUnderstand() {
    if (missed.length > 0) {
      consecutive.current = 0;
      questionStart.current = Date.now();
      lastInteraction.current = Date.now();
      say('review', coachMessage('review', counter.current));
      setStage('review');
    } else {
      setStage('progress');
    }
  }

  useEffect(() => {
    if (stage !== 'progress' || committed.current) return;
    committed.current = true;
    const result = {
      firstTryCorrect: Object.values(firstTry).filter(Boolean).length,
      total: level.playConceptIds.length,
      objectiveMet: true,
      neededReview: missed.length > 0,
    };
    const out = completeLevel(progress, level, result, session.levelsCompleted, LEVELS, WORLDS);
    setOutcome(out);
    onCommit(out);
    playTone('done', soundOn);
    say('levelComplete', coachMessage('levelComplete', counter.current));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const coachIsAi = !!aiLine && aiLine.base === coachLine;
  const shownCoach = coachIsAi && aiLine ? aiLine.text : coachLine;

  const reviewUsesMatch = adapt.switchTo === 'match-pair' && missed.length >= 2;
  const quizStage = (stage === 'play' && level.playType === 'quick-tap') || (stage === 'review' && !reviewUsesMatch);
  const stageProps: StageProps = { onPause: openBreak, onExit: () => onExit('world'), xp: progress.xp, coach: quizStage ? shownCoach : undefined };

  const stageIndex = STAGES.findIndex((s) => s.id === stage);
  const nextLevel = LEVELS.find((l) => l.worldId === level.worldId && l.order === level.order + 1);

  return (
    <div
      ref={sceneRef}
      className="level level-scene"
      onPointerDownCapture={touch}
      onKeyDownCapture={touch}
      style={{
        ['--accent' as string]: world?.palette.accent,
        ['--ground' as string]: world?.palette.ground,
        ['--sky' as string]: world?.palette.sky,
        ['--world-ink' as string]: world?.palette.ink,
      }}
    >
      <div className="level-hills" aria-hidden="true"><i /><i /><i /></div>
      {!quizStage && (
        <>
      <header className="level-head">
        <button type="button" className="round-button level-exit" onClick={() => onExit('world')} aria-label="Exit level">
          <Icon name="close" size={22} />
        </button>
        <div className="level-title">
          <span className="eyebrow">{world?.name}</span>
          <h1>
            Level {level.order}: {level.title}
          </h1>
        </div>
        {(stage === 'play' || stage === 'review') && (
          <button type="button" className="round-button pause-button" onClick={openBreak} aria-label="Take a break">
            <Icon name="pause" size={22} />
          </button>
        )}
      </header>

      <ol className="stepper" aria-label="Level steps">
        {STAGES.map((s, i) => (
          <li
            key={s.id}
            className={i === stageIndex ? 'current' : i < stageIndex ? 'done' : ''}
            aria-current={i === stageIndex ? 'step' : undefined}
          >
            <span className="step-icon"><Icon name={STAGE_ICON[s.id]} size={18} /></span>
            <span className="step-label">{s.label}</span>
          </li>
        ))}
      </ol>

      <section className="level-objective">
        <span className="objective-icon"><Icon name="flag" size={24} /></span>
        <span><small>Learning quest</small><strong>{level.objective}</strong></span>
        <PendingBadge />
      </section>
        </>
      )}

      {stage !== 'progress' && !quizStage && (
        <div className="guide-row">
          <span className="guide-character" aria-hidden="true"><Guide size={76} /></span>
          <p className="coach" aria-live="polite">{shownCoach || STAGE_GUIDE[stage]}</p>
        </div>
      )}
      {nudge && !quizStage && (
        <div className="banner" role="status">
          Take your time. A hint or a short break is there if you want one.
          <button type="button" className="btn ghost" onClick={openBreak}>
            Take a break
          </button>
        </div>
      )}
      {adapt.breakOffered && !breakOpen && !quizStage && (stage === 'play' || stage === 'review') && (
        <div className="banner" role="status">
          A short break is available whenever you like. Your progress is safe.
          <button type="button" className="btn ghost" onClick={openBreak}>
            Take a break
          </button>
        </div>
      )}

      <div className={`stage-content stage-${stage}`}>
      {stage === 'discover' && (
        <DiscoverView
          level={level}
          concepts={discoverConcepts}
          index={discoverIdx}
          onNext={() =>
            discoverIdx < discoverConcepts.length - 1 && level.discoverStyle === 'cards'
              ? setDiscoverIdx(discoverIdx + 1)
              : startPlay()
          }
        />
      )}

      {stage === 'play' && (
        <ActivityView
          type={level.playType}
          level={level}
          concepts={playConcepts}
          pool={playConcepts}
          adapt={adapt}
          onAttempt={onAttempt}
          onFinish={() => setStage('understand')}
          stageProps={stageProps}
        />
      )}

      {stage === 'understand' && (
        <section className="game">
          <h2 className="prompt">
            You got {Object.values(firstTry).filter(Boolean).length} of {playConcepts.length} on the first try
          </h2>
          <ul className="understand-list">
            {playConcepts.map((c) => (
              <li key={c.id} className={firstTry[c.id] === false ? 'revisit' : 'ok'}>
                <strong>{c.title}</strong>
                <span>{firstTry[c.id] === false ? `Let's look again. ${c.text}` : c.meaning}</span>
              </li>
            ))}
          </ul>
          <p className="feedback">
            {missed.length > 0
              ? 'Mistakes are part of learning. Nothing was lost. Next, a short review of the ideas above.'
              : 'You understood every idea. Nothing to review.'}
          </p>
          <button type="button" className="btn primary" onClick={afterUnderstand}>
            {missed.length > 0 ? 'Start review' : 'Continue'}
          </button>
        </section>
      )}

      {stage === 'review' && (
        <ReviewView
          missed={missed}
          pool={playConcepts}
          adapt={adapt}
          onAttempt={onAttempt}
          onFinish={() => setStage('progress')}
          stageProps={stageProps}
        />
      )}

      {stage === 'progress' && (
        <section className="game progress-view">
          <CelebrateBanner />
          <h2 className="prompt">Level complete!</h2>
          {outcome ? (
            <>
              <Stars count={outcome.starsEarned} />
              <p className="big">+{outcome.xpGained} XP</p>
              {outcome.streakBonus > 0 && <p className="note">Includes a session bonus of {outcome.streakBonus} XP.</p>}
              {!outcome.firstCompletion && (
                <p className="note">You practised this level again. Your best stars are kept.</p>
              )}
              <p className="note">
                Session streak: {session.levelsCompleted + 1} level{session.levelsCompleted + 1 === 1 ? '' : 's'}{' '}
                completed this session.
              </p>
              {outcome.unlockedLevelId && (
                <p className="unlocked">
                  Level {nextLevel?.order} unlocked: {nextLevel?.title}
                </p>
              )}
              {outcome.revealWorldId && (
                <p className="unlocked">Something is stirring in the mist. Go back to the map to see.</p>
              )}
              {!nextLevel && !outcome.revealWorldId && (
                <p className="note">That was the last level in this world for now.</p>
              )}
              <p className="coach">
                {shownCoach}
                {coachIsAi && <small className="ai-note">Friendly wording by AI</small>}
              </p>
              <div className="actions">
                {nextLevel && (
                  <button type="button" className="btn primary" onClick={() => onNext(nextLevel.id)}>
                    Next level
                  </button>
                )}
                <button type="button" className="btn" onClick={() => onExit('world')}>
                  Back to world
                </button>
                <button type="button" className="btn" onClick={() => onExit('map')}>
                  Back to map
                </button>
              </div>
            </>
          ) : (
            <p>Saving your progress…</p>
          )}
        </section>
      )}
      </div>

      {breakView === 'offer' && <BreakOfferScene onRest={openBreak} onKeepPlaying={keepPlaying} />}
      {breakView === 'rest' && (
        <RestScene resting={restingLonger} onReady={resume} onKeepResting={() => setRestingLonger(true)} />
      )}
    </div>
  );
}

function DiscoverView({
  level,
  concepts,
  index,
  onNext,
}: {
  level: LevelDef;
  concepts: Concept[];
  index: number;
  onNext: () => void;
}) {
  if (level.discoverStyle === 'recap') {
    const grouped = concepts.some((c) => c.group);
    const sections = grouped
      ? [
          { label: 'Rukun Islam', items: concepts.filter((c) => c.group === 'rukun-islam') },
          { label: 'Rukun Iman', items: concepts.filter((c) => c.group === 'rukun-iman') },
        ].filter((s) => s.items.length > 0)
      : [{ label: '', items: concepts }];
    return (
      <section className="game discover-game recap-game">
        <h2 className="prompt">{level.discoverTitle}</h2>
        {sections.map((s) => (
          <div key={s.label || 'all'} className="recap">
            {s.label && <h3>{s.label}</h3>}
            <ul>
              {s.items.map((c) => (
                <li key={c.id}>
                  <strong>{c.title}</strong>: {c.meaning}
                </li>
              ))}
            </ul>
          </div>
        ))}
        <PendingBadge />
        <button type="button" className="btn primary" onClick={onNext}>
          Let us play
        </button>
      </section>
    );
  }
  const c = concepts[index];
  const last = index === concepts.length - 1;
  return (
    <section className="game discover-game">
      <p className="step-count">
        {level.discoverTitle}: {index + 1} of {concepts.length}
      </p>
      <div className="discover-card">
        <span className="card-spark" aria-hidden="true" />
        <h2>{c.title}</h2>
        <p className="big-text">{c.meaning}</p>
      </div>
      <PendingBadge />
      <p className="source">
        Source: {c.source.label}. {c.source.note}
      </p>
      <button type="button" className="btn primary" onClick={onNext}>
        {last ? 'Let us play' : 'Next'}
      </button>
    </section>
  );
}

function ActivityView({
  type,
  level,
  concepts,
  pool,
  adapt,
  onAttempt,
  onFinish,
  stageProps,
}: {
  type: ActivityType;
  level: LevelDef;
  concepts: Concept[];
  pool: Concept[];
  adapt: AdaptState;
  onAttempt: (id: string, ok: boolean) => void;
  onFinish: () => void;
  stageProps: StageProps;
}) {
  if (type === 'quick-tap') {
    return (
      <QuickTap
        concepts={concepts}
        pool={pool}
        optionCount={adapt.simplified ? 2 : 3}
        hintsOffered={adapt.hints}
        onAttempt={onAttempt}
        onFinish={onFinish}
        {...stageProps}
        stageLabel="Play"
      />
    );
  }
  if (type === 'match-pair') {
    return (
      <MatchPair
        concepts={concepts}
        simplified={adapt.simplified}
        hintsOffered={adapt.hints}
        onAttempt={onAttempt}
        onFinish={onFinish}
      />
    );
  }
  return (
    <SortGroups
      concepts={concepts}
      groups={level.groups ?? []}
      simplified={adapt.simplified}
      hintsOffered={adapt.hints}
      onAttempt={onAttempt}
      onFinish={onFinish}
    />
  );
}

function ReviewView({
  missed,
  pool,
  adapt,
  onAttempt,
  onFinish,
  stageProps,
}: {
  missed: Concept[];
  pool: Concept[];
  adapt: AdaptState;
  onAttempt: (id: string, ok: boolean) => void;
  onFinish: () => void;
  stageProps: StageProps;
}) {
  const useMatch = adapt.switchTo === 'match-pair' && missed.length >= 2;
  if (useMatch) {
    return (
      <MatchPair
        concepts={missed}
        simplified={adapt.simplified}
        hintsOffered={true}
        onAttempt={onAttempt}
        onFinish={onFinish}
      />
    );
  }
  return (
    <QuickTap
      concepts={missed}
      pool={pool}
      optionCount={adapt.simplified ? 2 : 3}
      hintsOffered={true}
      onAttempt={onAttempt}
      onFinish={onFinish}
      {...stageProps}
      stageLabel="Review"
    />
  );
}

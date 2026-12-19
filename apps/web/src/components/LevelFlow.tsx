import { useEffect, useReducer, useRef, useState } from 'react';
import type { ActivityType, Concept, LevelDef, Progress, SessionStats } from '@fokus-quest/shared/types';
import { LEVELS } from '@fokus-quest/shared/data/content';
import { WORLDS, worldById } from '@fokus-quest/shared/data/worlds';
import { conceptsFor } from '@fokus-quest/shared/agents/contentAgent';
import { initialFocusState } from '@fokus-quest/shared/agents/focusAgent';
import type { CompanionEvent } from '@fokus-quest/shared/agents/companion';
import { completeLevel, type Outcome } from '@fokus-quest/shared/progress';
import {
  currentOptionCount,
  firstTryCorrectCount,
  initLevel,
  levelReducer,
  missedItems,
  objectiveResult,
  reviewUsesMatch,
  type CoachKind,
  type Stage,
} from '@fokus-quest/shared/levelMachine';
import { playTone } from '../lib/sound';
import QuickTap from './games/QuickTap';
import MatchPair from './games/MatchPair';
import SortGroups from './games/SortGroups';
import { PendingBadge } from './Bits';
import { Icon } from './art/Art';
import Pipit from './Pipit';
import { BreakOfferScene, LevelCompleteScene, RestScene, sceneUrl } from './SceneScreens';
import { celebrate, feelAnswer } from '../lib/feedback';
import { sessionIdentity, fetchQuestPlan, rewordCompanion } from '../lib/aiApi';
import { answerDraft } from '../lib/events';
import { recorder } from '../offline/record';
import { sessionId } from '../offline/session';

/** Version of the content pack the attempt was played on. */
const CATALOG_VERSION = 1;

const COMPANION_EVENT: Record<CoachKind, CompanionEvent> = {
  nudge: 'adapted',
  simplified: 'adapted',
  break: 'break_offer',
  resume: 'resume',
  review: 'review_start',
  levelComplete: 'level_complete',
};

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

/**
 * Renders a level. All decisions (stage flow, round plans, Focus adaptations, companion lines) live in
 * the shared level machine. This component dispatches actions and runs side effects.
 */
export default function LevelFlow({ level, progress, session, onSessionUpdate, onCommit, onExit, onNext }: Props) {
  const [state, dispatch] = useReducer(levelReducer, undefined, () =>
    initLevel(level, initialFocusState(), {}, Date.now()),
  );
  const [aiLine, setAiLine] = useState<{ base: string; text: string } | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  const attemptId = useRef(crypto.randomUUID());
  const committed = useRef(false);
  const sceneRef = useRef<HTMLDivElement>(null);
  const loggedAdaptations = useRef(0);
  const seenCoachSeq = useRef(0);

  const stage = state.stage;
  const soundOn = progress.settings.sound;
  const world = worldById(level.worldId);
  const playConcepts = conceptsFor(level.playConceptIds);
  const missedIds = missedItems(state);
  const missed = conceptsFor(missedIds);
  const discoverConcepts = conceptsFor(level.discoverConceptIds);
  const roundConcepts = conceptsFor(state.plan.itemIds);
  const breakView = state.breakView;
  const breakOpen = breakView !== null;
  const coachLine = state.coach?.line.text ?? '';

  // Log each new Focus adaptation to the session.
  useEffect(() => {
    const fresh = state.adaptations.slice(loggedAdaptations.current);
    if (fresh.length === 0) return;
    loggedAdaptations.current = state.adaptations.length;
    for (const a of fresh) {
      recorder.record({
        sessionId: sessionId(),
        type: 'adaptation',
        payload: { attemptId: attemptId.current, kind: a.kind, signal: {}, reasonKey: a.kind },
      });
    }
    onSessionUpdate((s) => ({
      ...s,
      adaptations: [...s.adaptations, ...fresh.map((a) => ({ at: Date.now(), kind: a.kind, text: a.reason }))],
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.adaptations]);

  // Show the approved Coach line now, and swap in safe AI wording if the API returns it.
  useEffect(() => {
    if (!state.coach || state.coachSeq === seenCoachSeq.current) return;
    seenCoachSeq.current = state.coachSeq;
    const { kind, line } = state.coach;
    void sessionIdentity().then((ids) =>
      rewordCompanion(line, COMPANION_EVENT[kind], ids).then((text) => {
        if (text) setAiLine({ base: line.text, text });
      }),
    );
  }, [state.coach, state.coachSeq]);

  // The attempt starts now. The AI round plan is requested during Discover and only used at the Play boundary.
  useEffect(() => {
    recorder.record({
      sessionId: sessionId(),
      type: 'attempt_started',
      payload: { attemptId: attemptId.current, levelId: level.id, catalogVersion: CATALOG_VERSION },
    });
    let live = true;
    void sessionIdentity().then((ids) =>
      fetchQuestPlan({
        levelId: level.id,
        stage: 'play',
        stats: Object.entries(state.stats).map(([itemId, v]) => ({ itemId, ...v })),
        constraints: state.constraints,
        ...ids,
      }).then((plan) => {
        if (live && plan) dispatch({ type: 'PLAN_ARRIVED', plan });
      }),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Idle check. Pauses are never penalised: they only make a hint or break available.
  useEffect(() => {
    if ((stage !== 'play' && stage !== 'review') || breakOpen) return;
    const id = window.setInterval(() => dispatch({ type: 'IDLE_TICK', now: Date.now() }), 1000);
    return () => window.clearInterval(id);
  }, [stage, breakOpen]);

  // Each step of the level starts at the top of the scrollable scene.
  useEffect(() => {
    if (sceneRef.current) sceneRef.current.scrollTop = 0;
  }, [stage]);

  function onAttempt(conceptId: string, correct: boolean) {
    onSessionUpdate((s) => ({ ...s, attempts: s.attempts + 1 }));
    if (correct && stage === 'play' && !(conceptId in state.firstTry)) {
      onSessionUpdate((s) => ({ ...s, firstTryCorrect: s.firstTryCorrect + 1 }));
    }
    feelAnswer(correct);
    recorder.record(
      answerDraft({
        sessionId: sessionId(),
        attemptId: attemptId.current,
        itemId: conceptId,
        correct,
        stage: stage === 'review' ? 'review' : 'play',
        activityType: state.plan.activityType,
        responseMs: Date.now() - state.questionStartAt,
        levelItemIds: level.playConceptIds,
      }),
    );
    if (correct) {
      celebrate('small');
      playTone('good', soundOn);
    } else {
      playTone('soft', soundOn);
    }
    dispatch({ type: 'ANSWER', itemId: conceptId, correct, at: Date.now() });
  }

  function openBreak() {
    onSessionUpdate((s) => ({ ...s, breaks: s.breaks + 1 }));
    recorder.record({
      sessionId: sessionId(),
      type: 'break_started',
      payload: { attemptId: attemptId.current, trigger: 'player' },
    });
    dispatch({ type: 'OPEN_BREAK', now: Date.now() });
  }

  // Save the result when the level reaches Progress.
  useEffect(() => {
    if (stage !== 'progress' || committed.current) return;
    committed.current = true;
    const objective = objectiveResult(state, level);
    const result = {
      firstTryCorrect: firstTryCorrectCount(state),
      total: level.playConceptIds.length,
      objectiveMet: objective.met,
      neededReview: missedIds.length > 0,
    };
    const out = completeLevel(progress, level, result, session.levelsCompleted, LEVELS, WORLDS);
    setOutcome(out);
    onCommit(out);
    recorder.record({ sessionId: sessionId(), type: 'attempt_completed', payload: { attemptId: attemptId.current } });
    playTone('done', soundOn);
    celebrate('big');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const coachIsAi = !!aiLine && aiLine.base === coachLine;
  const shownCoach = coachIsAi && aiLine ? aiLine.text : coachLine;

  const useMatchInReview = reviewUsesMatch(state);
  const quizStage =
    (stage === 'play' && state.plan.activityType === 'quick-tap') || (stage === 'review' && !useMatchInReview);
  /** Full-screen picture scenes replace the level header, steps and goal. */
  const fullScene = quizStage || stage === 'progress';
  const stageProps: StageProps = {
    onPause: openBreak,
    onExit: () => onExit('world'),
    xp: progress.xp,
    coach: quizStage ? shownCoach : undefined,
  };
  const optionCount = currentOptionCount(state);

  const stageIndex = STAGES.findIndex((s) => s.id === stage);
  const nextLevel = LEVELS.find((l) => l.worldId === level.worldId && l.order === level.order + 1);

  return (
    <div
      ref={sceneRef}
      className="level level-scene"
      onPointerDownCapture={() => dispatch({ type: 'TOUCH', now: Date.now() })}
      onKeyDownCapture={() => dispatch({ type: 'TOUCH', now: Date.now() })}
      style={{
        ['--accent' as string]: world?.palette.accent,
        ['--ground' as string]: world?.palette.ground,
        ['--sky' as string]: world?.palette.sky,
        ['--world-ink' as string]: world?.palette.ink,
        ['--scene-bg' as string]: `url(${sceneUrl(level.worldId === 'faith-village' ? 'scenes/title.jpg' : 'scenes/journeys.jpg')})`,
      }}
    >
      <div className="level-backdrop" aria-hidden="true" />
      <div className="level-hills" aria-hidden="true"><i /><i /><i /></div>
      {!fullScene && (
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
        <span>
          <small>Learning quest</small>
          <strong>{level.objective}</strong>
          {level.objectiveProvisional && <small>Learning goals are provisional</small>}
        </span>
        <PendingBadge />
      </section>
        </>
      )}

      {stage !== 'progress' && !quizStage && (
        <Pipit
          mood={shownCoach ? (state.coach?.line.mood ?? 'calm') : 'calm'}
          text={shownCoach || STAGE_GUIDE[stage]}
          soundOn={soundOn}
        />
      )}
      {state.nudge && !quizStage && (
        <div className="banner" role="status">
          Take your time. A hint or a short break is there if you want one.
          <button type="button" className="btn ghost" onClick={openBreak}>
            Take a break
          </button>
        </div>
      )}
      {state.constraints.breakOffered && !breakOpen && !quizStage && (stage === 'play' || stage === 'review') && (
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
          index={state.discoverIndex}
          onNext={() => dispatch({ type: 'NEXT_DISCOVER', now: Date.now() })}
        />
      )}

      {stage === 'play' && (
        <ActivityView
          type={state.plan.activityType}
          level={level}
          concepts={roundConcepts}
          pool={playConcepts}
          optionCount={optionCount}
          simplified={state.simplified}
          hintsOffered={state.constraints.hintsEnabled}
          onAttempt={onAttempt}
          onFinish={() => dispatch({ type: 'FINISH_ACTIVITY' })}
          stageProps={stageProps}
        />
      )}

      {stage === 'understand' && (
        <section className="game">
          <h2 className="prompt">
            You got {firstTryCorrectCount(state)} of {playConcepts.length} on the first try
          </h2>
          <ul className="understand-list">
            {playConcepts.map((c) => (
              <li key={c.id} className={state.firstTry[c.id] === false ? 'revisit' : 'ok'}>
                <strong>{c.title}</strong>
                <span>{state.firstTry[c.id] === false ? `Let's look again. ${c.text}` : c.meaning}</span>
              </li>
            ))}
          </ul>
          <p className="feedback">
            {missed.length > 0
              ? 'Mistakes are part of learning. Nothing was lost. Next, a short review of the ideas above.'
              : 'You understood every idea. Nothing to review.'}
          </p>
          <button
            type="button"
            className="btn primary"
            onClick={() => dispatch({ type: 'START_REVIEW_OR_PROGRESS', now: Date.now() })}
          >
            {missed.length > 0 ? 'Start review' : 'Continue'}
          </button>
        </section>
      )}

      {stage === 'review' && (
        <ReviewView
          missed={roundConcepts}
          pool={playConcepts}
          useMatch={useMatchInReview}
          optionCount={optionCount}
          simplified={state.simplified}
          onAttempt={onAttempt}
          onFinish={() => dispatch({ type: 'FINISH_ACTIVITY' })}
          stageProps={stageProps}
        />
      )}

      {stage === 'progress' &&
        (outcome ? (
          <LevelCompleteScene
            info={{
              worldName: world?.name ?? '',
              levelOrder: level.order,
              starsEarned: outcome.starsEarned,
              xpGained: outcome.xpGained,
              streakBonus: outcome.streakBonus,
              firstCompletion: outcome.firstCompletion,
              sessionLevels: session.levelsCompleted + 1,
              status: outcome.revealWorldId
                ? 'Something is stirring in the mist. Go back to the map to see.'
                : outcome.unlockedLevelId && nextLevel
                  ? `Level ${nextLevel.order} unlocked: ${nextLevel.title}`
                  : nextLevel
                    ? `Next: Level ${nextLevel.order}, ${nextLevel.title}`
                    : 'That was the last level in this world for now.',
              coach: shownCoach,
              coachIsAi,
            }}
            onNext={nextLevel ? () => onNext(nextLevel.id) : undefined}
            onWorld={() => onExit('world')}
            onMap={() => onExit('map')}
          />
        ) : (
          <section className="game">
            <p>Saving your progress…</p>
          </section>
        ))}
      </div>

      {breakView === 'offer' && (
        <BreakOfferScene onRest={openBreak} onKeepPlaying={() => dispatch({ type: 'KEEP_PLAYING', now: Date.now() })} />
      )}
      {breakView === 'rest' && (
        <RestScene
          resting={state.restingLonger}
          onReady={() => {
            recorder.record({ sessionId: sessionId(), type: 'break_ended', payload: {} });
            dispatch({ type: 'RESUME', now: Date.now() });
          }}
          onKeepResting={() => dispatch({ type: 'KEEP_RESTING' })}
        />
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
  optionCount,
  simplified,
  hintsOffered,
  onAttempt,
  onFinish,
  stageProps,
}: {
  type: ActivityType;
  level: LevelDef;
  concepts: Concept[];
  pool: Concept[];
  optionCount: 2 | 3;
  simplified: boolean;
  hintsOffered: boolean;
  onAttempt: (id: string, ok: boolean) => void;
  onFinish: () => void;
  stageProps: StageProps;
}) {
  if (type === 'quick-tap') {
    return (
      <QuickTap
        concepts={concepts}
        pool={pool}
        optionCount={optionCount}
        hintsOffered={hintsOffered}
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
        simplified={simplified}
        hintsOffered={hintsOffered}
        onAttempt={onAttempt}
        onFinish={onFinish}
      />
    );
  }
  return (
    <SortGroups
      concepts={concepts}
      groups={level.groups ?? []}
      simplified={simplified}
      hintsOffered={hintsOffered}
      onAttempt={onAttempt}
      onFinish={onFinish}
    />
  );
}

function ReviewView({
  missed,
  pool,
  useMatch,
  optionCount,
  simplified,
  onAttempt,
  onFinish,
  stageProps,
}: {
  missed: Concept[];
  pool: Concept[];
  useMatch: boolean;
  optionCount: 2 | 3;
  simplified: boolean;
  onAttempt: (id: string, ok: boolean) => void;
  onFinish: () => void;
  stageProps: StageProps;
}) {
  if (useMatch) {
    return (
      <MatchPair
        concepts={missed}
        simplified={simplified}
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
      optionCount={optionCount}
      hintsOffered={true}
      onAttempt={onAttempt}
      onFinish={onFinish}
      {...stageProps}
      stageLabel="Review"
    />
  );
}

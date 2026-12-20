import { useCallback, useEffect, useRef, useState } from 'react';
import type { JourneyId, Progress, SessionStats } from '@fokus-quest/shared/types';
import { levelById } from '@fokus-quest/shared/agents/contentAgent';
import { clearProgress, defaultProgress, loadProgress, saveProgress, type Outcome } from '@fokus-quest/shared/progress';
import { worldById } from '@fokus-quest/shared/data/worlds';
import { nextQuest } from '@fokus-quest/shared/worldState';
import MapScreen from './components/MapScreen';
import WorldScreen from './components/WorldScreen';
import LevelFlow from './components/LevelFlow';
import { SettingsPanel, SummaryPanel } from './components/Overlays';
import Hud from './components/Hud';
import BottomNav, { type ShellTab } from './components/BottomNav';
import { JourneysScreen, ProfileScreen, RewardsScreen } from './components/ShellScreens';
import { AdventurerScene, TitleScene, preloadScenes } from './components/SceneScreens';
import Confetti from './components/Confetti';
import SyncStatus from './components/SyncStatus';
import { useReducedMotion } from './design/motion';
import { MotionProvider } from './design/MotionProvider';
import { recorder } from './offline/record';
import { getOfflineRuntime } from './offline/runtime';
import { newSession as newSessionId, sessionId } from './offline/session';
import { useServerProgress } from './offline/useServerProgress';
import { createSessionReport } from './lib/aiApi';
import { reportLink } from './lib/reportApi';

type Intro = 'title' | 'adventurer' | null;

type Screen = { name: 'map' } | { name: 'world'; worldId: string } | { name: 'level'; levelId: string; key: number };

function newSession(): SessionStats {
  return { startedAt: Date.now(), levelsCompleted: 0, firstTryCorrect: 0, attempts: 0, breaks: 0, adaptations: [] };
}

/** `skipIntro` starts on the map (used by tests and returning players). */
export default function App({ skipIntro = false }: { skipIntro?: boolean }) {
  const [progress, setProgress] = useState<Progress>(() => loadProgress());
  const [session, setSession] = useState<SessionStats>(newSession);
  const [journey, setJourney] = useState<JourneyId | null>(null);
  const [screen, setScreen] = useState<Screen>({ name: 'map' });
  const [showSettings, setShowSettings] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [activeTab, setActiveTab] = useState<ShellTab>('map');
  const [intro, setIntro] = useState<Intro>(skipIntro ? null : 'title');

  useEffect(() => saveProgress(progress), [progress]);
  useServerProgress(setProgress);
  const [report, setReport] = useState<'idle' | 'busy' | 'error' | { link: string }>('idle');

  const [hasServer, setHasServer] = useState(false);
  useEffect(() => {
    recorder.record({ sessionId: sessionId(), type: 'session_started', payload: {} });
    void getOfflineRuntime().then((rt) => setHasServer(!!rt));
  }, []);

  // Load the scene pictures in the background so later screens never appear blank on phones.
  useEffect(() => {
    if (import.meta.env.MODE === 'test') return;
    const t = window.setTimeout(preloadScenes, 600);
    return () => window.clearTimeout(t);
  }, []);

  // Every new screen or tab starts at the top (not halfway down the previous page).
  const screenKey =
    screen.name === 'world' ? `world:${screen.worldId}` : screen.name === 'level' ? `level:${screen.key}` : 'map';
  useEffect(() => {
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [screenKey, activeTab, intro]);

  const reducedMotion = useReducedMotion(progress.settings.reducedMotion);

  const pendingWorld = progress.pendingReveal ? worldById(progress.pendingReveal) : undefined;
  useEffect(() => {
    if (pendingWorld && screen.name === 'map' && journey !== pendingWorld.journey) setJourney(pendingWorld.journey);
  }, [pendingWorld, screen.name, journey]);

  const updateSession = useCallback((fn: (s: SessionStats) => SessionStats) => setSession(fn), []);

  function commit(out: Outcome) {
    setProgress(out.progress);
    setSession((s) => ({ ...s, levelsCompleted: s.levelsCompleted + 1 }));
  }

  const pendingRef = useRef<string | null>(null);
  pendingRef.current = progress.pendingReveal;
  const clearReveal = useCallback(() => {
    // Recorded outside the state updater, which React may run twice.
    if (pendingRef.current) {
      recorder.record({ sessionId: sessionId(), type: 'reveal_seen', payload: { worldId: pendingRef.current } });
      pendingRef.current = null;
    }
    setProgress((p) => ({ ...p, pendingReveal: null }));
  }, []);

  function changeSettings(partial: Partial<Progress['settings']>) {
    recorder.record({ sessionId: sessionId(), type: 'settings_changed', payload: { settings: partial } });
    setProgress((p) => ({ ...p, settings: { ...p.settings, ...partial } }));
  }

  /** Syncs what is queued, then asks the server for a report of this session and shows its link. */
  async function makeReport() {
    setReport('busy');
    try {
      const rt = await getOfflineRuntime();
      await recorder.idle();
      await rt?.engine.syncNow();
      const token = rt ? await createSessionReport(sessionId()) : null;
      setReport(token ? { link: reportLink(token) } : 'error');
    } catch {
      setReport('error');
    }
  }

  function resetAll() {
    // Erase the server player and the local queue as well, then start a new session.
    void getOfflineRuntime().then((rt) => rt?.erase());
    newSessionId();
    setReport('idle');
    clearProgress();
    setProgress(defaultProgress());
    setSession(newSession());
    setJourney(null);
    setScreen({ name: 'map' });
    setShowSettings(false);
    setActiveTab('map');
    setIntro(skipIntro ? null : 'title');
  }

  function openTab(tab: ShellTab) {
    setActiveTab(tab);
    setScreen({ name: 'map' });
  }

  function chooseJourney(nextJourney: JourneyId) {
    setJourney(nextJourney);
    setActiveTab('map');
    setScreen({ name: 'map' });
  }

  function confirmReset() {
    if (window.confirm('Reset the demo? This clears saved progress on this device.')) resetAll();
  }

  const level = screen.name === 'level' ? levelById(screen.levelId) : undefined;

  if (intro) {
    return (
      <MotionProvider reduced={reducedMotion}>
      <div className="app intro" data-reduced={reducedMotion ? 'true' : 'false'}>
        {intro === 'title' ? (
          <TitleScene
            sound={progress.settings.sound}
            onSound={() => changeSettings({ sound: !progress.settings.sound })}
            onStart={() => setIntro('adventurer')}
          />
        ) : (
          <AdventurerScene
            avatar={progress.settings.avatar}
            onPick={(avatar) => changeSettings({ avatar })}
            onBack={() => setIntro('title')}
            onContinue={() => setIntro(null)}
          />
        )}
      </div>
      </MotionProvider>
    );
  }

  return (
    <MotionProvider reduced={reducedMotion}>
    <div className="app" data-reduced={reducedMotion ? 'true' : 'false'}>
      {screen.name !== 'level' && <Hud progress={progress} onProfile={() => openTab('profile')} onSettings={() => setShowSettings(true)} />}

      {screen.name === 'map' && activeTab === 'map' && (
        <MapScreen
          progress={progress}
          journey={journey}
          justRevealed={pendingWorld?.id ?? null}
          reducedMotion={reducedMotion}
          onRevealDone={clearReveal}
          onChooseJourney={chooseJourney}
          onOpenWorld={(worldId) => setScreen({ name: 'world', worldId })}
          onPlay={(levelId) => setScreen({ name: 'level', levelId, key: Date.now() })}
        />
      )}
      {screen.name === 'map' && activeTab === 'journeys' && <JourneysScreen progress={progress} onChoose={chooseJourney} />}
      {screen.name === 'map' && activeTab === 'rewards' && (
        <RewardsScreen
          progress={progress}
          onHome={() => openTab('map')}
          onContinue={() => {
            const quest = nextQuest(progress, journey ?? 'A');
            if (quest) setScreen({ name: 'level', levelId: quest.id, key: Date.now() });
            else openTab('map');
          }}
        />
      )}
      {screen.name === 'map' && activeTab === 'profile' && (
        <ProfileScreen
          progress={progress}
          session={session}
          onAvatar={(avatar) => changeSettings({ avatar })}
          onSettings={() => setShowSettings(true)}
          onSummary={() => setShowSummary(true)}
          onReset={confirmReset}
          {...(hasServer ? { onReport: makeReport } : {})}
          report={report}
          onHome={() => openTab('map')}
        />
      )}
      {screen.name === 'world' && (
        <WorldScreen
          worldId={screen.worldId}
          progress={progress}
          onBack={() => setScreen({ name: 'map' })}
          onPlay={(levelId) => setScreen({ name: 'level', levelId, key: Date.now() })}
        />
      )}
      {screen.name === 'level' && level && (
        <LevelFlow
          key={screen.key}
          level={level}
          progress={progress}
          session={session}
          onSessionUpdate={updateSession}
          onCommit={commit}
          onExit={(to) => setScreen(to === 'map' ? { name: 'map' } : { name: 'world', worldId: level.worldId })}
          onNext={(levelId) => setScreen({ name: 'level', levelId, key: Date.now() })}
        />
      )}

      {showSettings && (
        <SettingsPanel
          progress={progress}
          reducedMotion={reducedMotion}
          onChange={changeSettings}
          onReset={resetAll}
          onClose={() => setShowSettings(false)}
        />
      )}
      {showSummary && <SummaryPanel session={session} progress={progress} onClose={() => setShowSummary(false)} />}

      {screen.name !== 'level' && (
        <>
          <SyncStatus />
          <footer className="footer">Educational game only. Demo lesson content is pending qualified review and does not replace teachers or formal Islamic education.</footer>
          <BottomNav active={activeTab} onChange={openTab} />
        </>
      )}
      <Confetti />
    </div>
    </MotionProvider>
  );
}

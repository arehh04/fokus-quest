import { useCallback, useEffect, useState } from 'react';
import type { JourneyId, Progress, SessionStats } from '@fokus-quest/shared/types';
import { levelById } from '@fokus-quest/shared/agents/contentAgent';
import { clearProgress, defaultProgress, loadProgress, saveProgress, type Outcome } from '@fokus-quest/shared/progress';
import { worldById } from '@fokus-quest/shared/data/worlds';
import { Logo } from './components/Bits';
import MapScreen from './components/MapScreen';
import WorldScreen from './components/WorldScreen';
import LevelFlow from './components/LevelFlow';
import { CloudReveal, SettingsPanel, SummaryPanel } from './components/Overlays';

type Screen = { name: 'map' } | { name: 'world'; worldId: string } | { name: 'level'; levelId: string; key: number };

function newSession(): SessionStats {
  return { startedAt: Date.now(), levelsCompleted: 0, firstTryCorrect: 0, attempts: 0, breaks: 0, adaptations: [] };
}

export default function App() {
  const [progress, setProgress] = useState<Progress>(() => loadProgress());
  const [session, setSession] = useState<SessionStats>(newSession);
  const [journey, setJourney] = useState<JourneyId | null>(null);
  const [screen, setScreen] = useState<Screen>({ name: 'map' });
  const [showSettings, setShowSettings] = useState(false);
  const [showSummary, setShowSummary] = useState(false);

  useEffect(() => saveProgress(progress), [progress]);

  const prefersReduced =
    typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const reducedMotion = progress.settings.reducedMotion ?? prefersReduced;

  const pendingWorld = progress.pendingReveal ? worldById(progress.pendingReveal) : undefined;
  useEffect(() => {
    if (pendingWorld && screen.name === 'map' && journey !== pendingWorld.journey) setJourney(pendingWorld.journey);
  }, [pendingWorld, screen.name, journey]);

  const updateSession = useCallback((fn: (s: SessionStats) => SessionStats) => setSession(fn), []);

  function commit(out: Outcome) {
    setProgress(out.progress);
    setSession((s) => ({ ...s, levelsCompleted: s.levelsCompleted + 1 }));
  }

  function changeSettings(partial: Partial<Progress['settings']>) {
    setProgress((p) => ({ ...p, settings: { ...p.settings, ...partial } }));
  }

  function resetAll() {
    clearProgress();
    setProgress(defaultProgress());
    setSession(newSession());
    setJourney(null);
    setScreen({ name: 'map' });
    setShowSettings(false);
  }

  const level = screen.name === 'level' ? levelById(screen.levelId) : undefined;

  return (
    <div className="app" data-reduced={reducedMotion ? 'true' : 'false'}>
      <header className="topbar">
        <button
          type="button"
          className="logo-btn"
          onClick={() => setScreen({ name: 'map' })}
          aria-label="Fokus Quest home, open the map"
        >
          <Logo />
        </button>
        <div className="top-actions">
          <span className="chip" aria-label={`${progress.xp} experience points`}>
            {progress.xp} XP
          </span>
          <span
            className="chip soft"
            aria-label={`Session streak: ${session.levelsCompleted} levels completed this session`}
          >
            Session: {session.levelsCompleted} level{session.levelsCompleted === 1 ? '' : 's'}
          </span>
          <button type="button" className="btn ghost" onClick={() => setShowSummary(true)}>
            Summary
          </button>
          <button type="button" className="btn ghost" onClick={() => setShowSettings(true)}>
            Settings
          </button>
        </div>
      </header>

      {screen.name === 'map' && (
        <MapScreen
          progress={progress}
          journey={journey}
          justRevealed={pendingWorld?.id ?? null}
          onChooseJourney={setJourney}
          onOpenWorld={(worldId) => setScreen({ name: 'world', worldId })}
          onPlay={(levelId) => setScreen({ name: 'level', levelId, key: Date.now() })}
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

      {screen.name === 'map' && pendingWorld && (
        <CloudReveal
          world={pendingWorld}
          reducedMotion={reducedMotion}
          onDone={() => setProgress((p) => ({ ...p, pendingReveal: null }))}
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

      <footer className="footer">
        Fokus Quest is an educational game. It does not diagnose or treat any condition and does not replace teachers or
        formal Islamic education. All lessons here are hackathon demonstration content that is pending review.
        <span className="footer-actions">
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              if (window.confirm('Reset the demo? This clears saved progress on this device.')) resetAll();
            }}
          >
            Reset demo
          </button>
        </span>
      </footer>
    </div>
  );
}

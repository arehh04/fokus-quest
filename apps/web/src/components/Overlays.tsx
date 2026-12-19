import type { Progress, SessionStats, World } from '@fokus-quest/shared/types';
import { sessionSummaryLines } from '@fokus-quest/shared/agents/coachAgent';

export function CloudReveal({
  world,
  reducedMotion,
  onDone,
}: {
  world: World;
  reducedMotion: boolean;
  onDone: () => void;
}) {
  return (
    <div
      className={`reveal${reducedMotion ? ' still' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="reveal-title"
    >
      <div className="cloud cloud-left" aria-hidden="true" />
      <div className="cloud cloud-right" aria-hidden="true" />
      <div className="reveal-card">
        <h2 id="reveal-title">A new region appears!</h2>
        <p>
          The mist clears to show <strong>{world.name}</strong>: {world.topics}.
        </p>
        <p className="note">It is a preview in this demo.</p>
        <button type="button" className="btn primary" onClick={onDone}>
          {reducedMotion ? 'Continue' : 'Skip and continue'}
        </button>
      </div>
    </div>
  );
}

export function SettingsPanel({
  progress,
  reducedMotion,
  onChange,
  onReset,
  onClose,
}: {
  progress: Progress;
  reducedMotion: boolean;
  onChange: (s: Partial<Progress['settings']>) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="settings-title">
      <div className="modal">
        <h2 id="settings-title">Settings</h2>
        <label className="toggle">
          <input
            type="checkbox"
            checked={reducedMotion}
            onChange={(e) => onChange({ reducedMotion: e.target.checked })}
          />
          <span>Reduce motion (no moving clouds or animations)</span>
        </label>
        <label className="toggle">
          <input
            type="checkbox"
            checked={progress.settings.sound}
            onChange={(e) => onChange({ sound: e.target.checked })}
          />
          <span>Soft sounds</span>
        </label>
        <button
          type="button"
          className="btn"
          onClick={() => {
            if (window.confirm('Reset all saved progress on this device?')) onReset();
          }}
        >
          Reset saved progress
        </button>
        <button type="button" className="btn primary" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
}

export function SummaryPanel({
  session,
  progress,
  onClose,
}: {
  session: SessionStats;
  progress: Progress;
  onClose: () => void;
}) {
  const lines = sessionSummaryLines(session, Date.now());
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="summary-title">
      <div className="modal">
        <h2 id="summary-title">Session summary</h2>
        <ul className="summary-list">
          {lines.map((l) => (
            <li key={l}>{l}</li>
          ))}
          <li>Total XP saved on this device: {progress.xp}.</li>
        </ul>
        {session.adaptations.length > 0 && (
          <>
            <h3>What the Focus Agent adjusted</h3>
            <ul className="summary-list">
              {session.adaptations.map((a, i) => (
                <li key={i}>{a.text}</li>
              ))}
            </ul>
          </>
        )}
        <p className="note">This summary describes what happened in play. It is not an assessment of the child.</p>
        <button type="button" className="btn primary" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}

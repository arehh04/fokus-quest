import type { Progress, SessionStats } from '@fokus-quest/shared/types';
import { sessionSummaryLines } from '@fokus-quest/shared/agents/coachAgent';
import { Button, Dialog } from '../ui';
import './shell.css';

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
  /** Asks the app to confirm and reset. */
  onReset: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title="Settings">
      <label className="fq-toggle">
        <input type="checkbox" checked={reducedMotion} onChange={(e) => onChange({ reducedMotion: e.target.checked })} />
        <span>Reduce motion (no moving clouds or animations)</span>
      </label>
      <label className="fq-toggle">
        <input type="checkbox" checked={progress.settings.sound} onChange={(e) => onChange({ sound: e.target.checked })} />
        <span>Soft sounds</span>
      </label>
      <div className="fq-dialog-actions">
        <Button variant="danger" onClick={onReset}>Reset saved progress</Button>
        <Button onClick={onClose}>Done</Button>
      </div>
    </Dialog>
  );
}

export function SummaryPanel({ session, progress, onClose }: { session: SessionStats; progress: Progress; onClose: () => void }) {
  const lines = sessionSummaryLines(session, Date.now());
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title="Session summary">
      <ul className="fq-list">
        {lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
        <li>Total XP saved on this device: {progress.xp}.</li>
      </ul>
      {session.adaptations.length > 0 && (
        <>
          <h3>What the Focus Agent adjusted</h3>
          <ul className="fq-list">
            {session.adaptations.map((a, i) => (
              <li key={i}>{a.text}</li>
            ))}
          </ul>
        </>
      )}
      <p className="fq-note">This summary describes what happened in play. It is not an assessment of the child.</p>
      <div className="fq-dialog-actions">
        <Button onClick={onClose}>Close</Button>
      </div>
    </Dialog>
  );
}

export function ResetDialog({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onCancel()}
      title="Reset the demo?"
      description="This clears saved progress on this device. It cannot be undone."
    >
      <div className="fq-dialog-actions">
        <Button variant="quiet" onClick={onCancel}>Keep my progress</Button>
        <Button variant="danger" onClick={onConfirm}>Yes, reset</Button>
      </div>
    </Dialog>
  );
}

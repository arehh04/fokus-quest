import { useContext } from 'react';
import { MotionConfigContext } from 'motion/react';
import { Button, Dialog } from '../ui';
import './play.css';

/** Calm SVG that grows and shrinks slowly. The motion is CSS and stops under reduced motion. */
function Breathing() {
  // Dialogs render in a portal outside .app, so read the player's decision from the motion context.
  const still = useContext(MotionConfigContext).reducedMotion === 'always';
  return (
    <svg className={`br-visual${still ? ' still' : ''}`} viewBox="0 0 160 160" aria-hidden="true" focusable="false">
      <circle className="br-ring br-ring-3" cx="80" cy="80" r="70" />
      <circle className="br-ring br-ring-2" cx="80" cy="80" r="52" />
      <circle className="br-core" cx="80" cy="80" r="34" />
    </svg>
  );
}

/** Asks if the player wants a short break. Closing it with Escape keeps playing. */
export function BreakOffer({ onRest, onKeepPlaying }: { onRest: () => void; onKeepPlaying: () => void }) {
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onKeepPlaying()}
      title="Let us take a little break"
      description="Nothing is lost. Your progress is safe."
    >
      <Breathing />
      <div className="br-actions">
        <Button onClick={onRest}>Take a Break</Button>
        <Button variant="quiet" onClick={onKeepPlaying}>Keep Playing</Button>
      </div>
    </Dialog>
  );
}

/** The break itself. The next activity will be simpler. */
export function Rest({
  resting,
  onReady,
  onKeepResting,
}: {
  resting: boolean;
  onReady: () => void;
  onKeepResting: () => void;
}) {
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onReady()}
      title="Focus break"
      description="Breathe slowly. The next activity will be simpler."
    >
      <Breathing />
      <p className="br-note" role="status">{resting ? 'Rest as long as you like.' : 'Nothing is lost.'}</p>
      <div className="br-actions">
        <Button onClick={onReady}>I&apos;m Ready!</Button>
        <Button variant="quiet" onClick={onKeepResting}>Keep Resting</Button>
      </div>
    </Dialog>
  );
}

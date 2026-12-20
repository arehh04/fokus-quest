import { Guide } from '../components/art/Art';
import { Logo } from '../components/Bits';
import SceneBackdrop from '../scenes/SceneBackdrop';
import { Button, IconButton } from '../ui';
import './screens.css';

function SpeakerIcon({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" />
      {on ? <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /> : <path d="M17 9l5 6M22 9l-5 6" />}
    </svg>
  );
}

export default function Title({ sound, onSound, onStart }: { sound: boolean; onSound: () => void; onStart: () => void }) {
  return (
    <main className="intro-screen">
      <SceneBackdrop />
      <div className="intro-top">
        <IconButton
          label={sound ? 'Turn sounds off' : 'Turn sounds on'}
          aria-pressed={sound}
          variant="quiet"
          onClick={onSound}
          icon={<SpeakerIcon on={sound} />}
        />
      </div>
      <div className="intro-card">
        <Logo />
        <h1 className="intro-title">Fokus Quest</h1>
        <p className="intro-lead">Short, calm learning adventures. Explore, play and take a rest whenever you like.</p>
        <div className="intro-guide" aria-hidden="true"><Guide size={120} /></div>
        <Button onClick={onStart}>Start Adventure</Button>
      </div>
    </main>
  );
}

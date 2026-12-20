import SceneBackdrop from '../scenes/SceneBackdrop';
import { Button } from '../ui';
import AvatarPicker from './AvatarPicker';
import './screens.css';

export default function Adventurer({ avatar, onPick, onBack, onContinue }: { avatar: number; onPick: (avatar: number) => void; onBack: () => void; onContinue: () => void }) {
  return (
    <main className="intro-screen">
      <SceneBackdrop sky="#d9f1f2" ground="#3aa7a7" />
      <div className="intro-card intro-wide">
        <h1 className="intro-title small">Choose your adventurer</h1>
        <p className="intro-lead">Pick a friend to explore with. You can change this later in your profile.</p>
        <AvatarPicker avatar={avatar} onPick={onPick} />
        <div className="intro-actions">
          <Button variant="quiet" onClick={onBack}>Back</Button>
          <Button onClick={onContinue}>Continue</Button>
        </div>
      </div>
    </main>
  );
}

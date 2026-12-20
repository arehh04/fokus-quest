import type { KeyboardEvent } from 'react';
import { AVATARS, Avatar } from '../components/art/Art';

/** Radio cards for every explorer. Arrow keys move the choice (roving tab stop). */
export default function AvatarPicker({ avatar, onPick, label = 'Choose your adventurer' }: { avatar: number; onPick: (avatar: number) => void; label?: string }) {
  const chosen = AVATARS[avatar] ? avatar : 0;
  function onKey(e: KeyboardEvent<HTMLButtonElement>) {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (chosen + step + AVATARS.length) % AVATARS.length;
    onPick(next);
    (e.currentTarget.parentElement?.children[next] as HTMLElement | undefined)?.focus();
  }
  return (
    <div className="ap" role="radiogroup" aria-label={label}>
      {AVATARS.map((a, i) => (
        <button
          key={a.name}
          type="button"
          role="radio"
          aria-checked={i === chosen}
          aria-label={`Choose ${a.name}`}
          tabIndex={i === chosen ? 0 : -1}
          className="ap-card"
          data-on={i === chosen}
          onClick={() => onPick(i)}
          onKeyDown={onKey}
        >
          <Avatar avatar={i} size={84} />
          <span className="ap-name" aria-hidden="true">{a.name}</span>
        </button>
      ))}
    </div>
  );
}

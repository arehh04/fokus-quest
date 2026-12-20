import { Icon } from './art/Art';
import './shell.css';

export type ShellTab = 'map' | 'journeys' | 'rewards' | 'profile';

interface Props {
  active: ShellTab;
  onChange: (tab: ShellTab) => void;
}

const ITEMS: { id: ShellTab; label: string }[] = [
  { id: 'map', label: 'Map' },
  { id: 'journeys', label: 'Journeys' },
  { id: 'rewards', label: 'Rewards' },
  { id: 'profile', label: 'Profile' },
];

export default function BottomNav({ active, onChange }: Props) {
  return (
    <nav className="fq-nav" aria-label="Main navigation">
      {ITEMS.map((item) => (
        <button
          key={item.id}
          type="button"
          className="fq-nav-item"
          data-active={active === item.id}
          aria-current={active === item.id ? 'page' : undefined}
          onClick={() => onChange(item.id)}
        >
          <Icon name={item.id === 'map' ? 'home' : item.id} size={28} />
          <span>{item.label}</span>
        </button>
      ))}
    </nav>
  );
}

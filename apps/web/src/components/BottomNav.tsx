import { Icon } from './art/Art';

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
    <nav className="bottom-nav" aria-label="Main navigation">
      {ITEMS.map((item) => (
        <button
          key={item.id}
          type="button"
          className={active === item.id ? 'active' : ''}
          aria-current={active === item.id ? 'page' : undefined}
          onClick={() => onChange(item.id)}
        >
          <span className="nav-icon"><Icon name={item.id === 'map' ? 'home' : item.id} size={30} /></span>
          <span>{item.label}</span>
        </button>
      ))}
    </nav>
  );
}

import type { ReactNode } from 'react';
import { Icon } from '../components/art/Art';
import { Chip } from '../ui';
import './screens.css';

/** Drawn concept cards for activities that are still being designed. They are sketches, never lessons. */
const SKETCHES: Record<string, { caption: string; art: ReactNode }[]> = {
  'prayer-garden': [
    {
      caption: 'Wudu lesson idea',
      art: (
        <svg viewBox="0 0 120 90" aria-hidden="true" focusable="false">
          <path d="M60 14c14 20 24 32 24 46a24 24 0 0 1-48 0c0-14 10-26 24-46z" fill="#9fd8f6" stroke="#3b2d5e" strokeWidth="3" strokeLinejoin="round" />
          <path d="M46 62a14 14 0 0 0 10 12" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
          <circle cx="98" cy="22" r="4" fill="#ffd56b" /><circle cx="22" cy="30" r="3" fill="#ffd56b" />
        </svg>
      ),
    },
    {
      caption: 'Step-by-step idea',
      art: (
        <svg viewBox="0 0 120 90" aria-hidden="true" focusable="false">
          <path d="M20 66 C44 66 40 30 62 30 S84 24 100 24" fill="none" stroke="#c7a978" strokeWidth="6" strokeLinecap="round" strokeDasharray="1 9" />
          {[[20, 66], [52, 44], [80, 28], [100, 24]].map(([cx, cy], i) => (
            <g key={i}>
              <circle cx={cx} cy={cy} r="10" fill="#fbf3e2" stroke="#3b2d5e" strokeWidth="3" />
              <text x={cx} y={cy! + 4} textAnchor="middle" fontSize="12" fontWeight="700" fill="#3b2d5e">{i + 1}</text>
            </g>
          ))}
        </svg>
      ),
    },
  ],
};

export default function ConceptCards({ worldId }: { worldId: string }) {
  const items = SKETCHES[worldId];
  if (!items) return null;
  return (
    <section className="cc" aria-labelledby={`peek-${worldId}`}>
      <h2 id={`peek-${worldId}`}>Sneak peek</h2>
      <p>
        Concept sketches for activities we are still designing. They are not lessons, and their wording is pending review by a qualified teacher.
      </p>
      <ul>
        {items.map((item) => (
          <li key={item.caption} className="cc-card">
            {item.art}
            <span>{item.caption}</span>
            <Chip><Icon name="flag" size={12} /> Concept</Chip>
          </li>
        ))}
      </ul>
    </section>
  );
}

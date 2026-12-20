import { useId } from 'react';
import { Cloud, INK, Pine, Tree, shade } from '../components/art/Art';
import './scenes.css';

/**
 * Sky, sun, drifting clouds, layered hills and ground, drawn in SVG from the world palette.
 * Fills its (positioned) parent. Decorative only.
 */
export default function SceneBackdrop({ sky = '#cdeedd', ground = '#4fb286', className }: { sky?: string; ground?: string; className?: string }) {
  const id = useId().replace(/:/g, '');
  const far = shade(ground, 0.5);
  const mid = shade(ground, 0.28);
  return (
    <svg
      className={['sb', className].filter(Boolean).join(' ')}
      viewBox="0 0 800 600"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={`sky-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={shade(sky, -0.12)} />
          <stop offset="0.7" stopColor={sky} />
          <stop offset="1" stopColor={shade(sky, 0.6)} />
        </linearGradient>
      </defs>
      <rect width="800" height="600" fill={`url(#sky-${id})`} />
      <circle cx="560" cy="120" r="64" fill="#ffe27a" opacity="0.35" />
      <circle cx="560" cy="120" r="42" fill="#ffd56b" stroke={INK} strokeWidth="3" />
      <g className="sb-drift sb-drift-a"><Cloud x={250} y={110} s={2.4} opacity={0.95} /></g>
      <g className="sb-drift sb-drift-b"><Cloud x={640} y={200} s={1.7} opacity={0.85} /></g>
      <g className="sb-drift sb-drift-c"><Cloud x={80} y={230} s={1.3} opacity={0.8} /></g>
      <path d="M0 380 C120 300 240 340 380 310 S650 270 800 340 V600 H0z" fill={far} stroke={INK} strokeWidth="3" />
      <Pine x={120} y={352} s={1.6} tone={shade(ground, 0.1)} />
      <Pine x={690} y={318} s={1.4} tone={shade(ground, 0.1)} />
      <path d="M0 450 C160 390 300 430 450 400 S700 370 800 420 V600 H0z" fill={mid} stroke={INK} strokeWidth="3" />
      <Tree x={90} y={440} s={1.5} tone={shade(ground, 0.18)} />
      <Tree x={720} y={410} s={1.7} tone={shade(ground, 0.18)} />
      <path d="M0 520 C200 480 380 510 560 490 S760 480 800 500 V600 H0z" fill={ground} stroke={INK} strokeWidth="3" />
    </svg>
  );
}

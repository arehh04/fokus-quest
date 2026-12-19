/**
 * Living-world layer: original SVG clouds, birds, butterflies and sparkles that move gently over
 * the illustrated scenes. Decorative only: aria-hidden, never blocks taps, and frozen by the
 * reduced-motion setting. Kept to the sky and the edges so drawn buttons and text stay clear.
 */
export type AmbientKind = 'scene' | 'map' | 'village';

function CloudSvg() {
  return (
    <svg viewBox="0 0 120 50" aria-hidden="true" focusable="false">
      <path
        d="M18 42 Q2 42 4 30 Q6 20 18 21 Q20 8 36 9 Q46 0 60 7 Q74 1 82 14 Q98 10 102 24 Q118 25 114 37 Q112 43 100 42 Z"
        fill="#fff"
        stroke="#d9e8f2"
        strokeWidth="2"
      />
      <path d="M22 34 Q40 30 58 34 T96 33" fill="none" stroke="#e8f1f8" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function BirdSvg() {
  return (
    <svg viewBox="0 0 40 20" aria-hidden="true" focusable="false">
      <path className="wing" d="M2 10 Q11 2 20 10 Q29 2 38 10" fill="none" stroke="#5b4a78" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

function ButterflySvg({ tone }: { tone: string }) {
  return (
    <svg viewBox="0 0 40 32" aria-hidden="true" focusable="false">
      <g className="wings">
        <path d="M20 16 Q8 0 3 9 Q0 17 20 18 Z" fill={tone} stroke="#3b2d5e" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M20 16 Q32 0 37 9 Q40 17 20 18 Z" fill={tone} stroke="#3b2d5e" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M20 18 Q9 20 8 28 Q15 30 20 21 Z" fill="#fff4c4" stroke="#3b2d5e" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M20 18 Q31 20 32 28 Q25 30 20 21 Z" fill="#fff4c4" stroke="#3b2d5e" strokeWidth="1.2" strokeLinejoin="round" />
      </g>
      <rect x="18.8" y="9" width="2.4" height="17" rx="1.2" fill="#3b2d5e" />
    </svg>
  );
}

function SparkleSvg() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 0 L14.2 9.8 L24 12 L14.2 14.2 L12 24 L9.8 14.2 L0 12 L9.8 9.8 Z" fill="#fff6c2" stroke="#f2c14e" strokeWidth="1" />
    </svg>
  );
}

/** [left %, top %, size in cqw, delay s] */
type Place = [number, number, number, number];

const LAYOUT: Record<AmbientKind, { clouds: Place[]; birds: Place[]; butterflies: Place[]; sparkles: Place[] }> = {
  // Full portrait scenes: sky band at the top, flower corners at the bottom.
  scene: {
    clouds: [
      [0, 3.5, 20, 0],
      [0, 7.5, 14, -26],
    ],
    birds: [[0, 11, 6, -6]],
    butterflies: [
      [3, 86, 7, 0],
      [86, 80, 6, -2.4],
    ],
    sparkles: [
      [8, 19, 3.6, 0],
      [90, 15, 3, -1.1],
      [6, 62, 2.8, -2.2],
      [92, 58, 3.2, -0.6],
    ],
  },
  // Journey map band: clouds over the mountains, butterflies over the meadows.
  map: {
    clouds: [
      [0, 2, 16, -10],
      [0, 9, 11, -38],
    ],
    birds: [
      [0, 6, 5, -3],
      [0, 14, 4, -15],
    ],
    butterflies: [
      [8, 74, 5, -1],
      [84, 62, 4.6, -3.3],
      [60, 88, 4.2, -2],
    ],
    sparkles: [
      [20, 40, 2.8, 0],
      [78, 30, 2.4, -1.5],
      [12, 58, 2.6, -0.8],
      [88, 80, 2.8, -2.4],
    ],
  },
  // Faith Village map: sky above the Prayer Garden, butterflies by the river banks.
  village: {
    clouds: [[0, 3, 18, -12]],
    birds: [[0, 9, 5, -4]],
    butterflies: [
      [6, 70, 5.6, 0],
      [86, 76, 5, -2.6],
    ],
    sparkles: [
      [14, 30, 3, -0.4],
      [84, 24, 2.6, -1.6],
      [92, 52, 2.8, -2.4],
    ],
  },
};

const BUTTERFLY_TONES = ['#f6a5c8', '#9fd8f6', '#ffd56b'];

export default function Ambient({ kind = 'scene' }: { kind?: AmbientKind }) {
  const l = LAYOUT[kind];
  const style = ([left, top, size, delay]: Place) => ({
    left: `${left}%`,
    top: `${top}%`,
    width: `${size}cqw`,
    animationDelay: `${delay}s`,
  });
  return (
    <div className={`ambient ambient-${kind}`} aria-hidden="true">
      {l.clouds.map((p, i) => (
        <span key={`c${i}`} className="amb-cloud" style={style(p)}>
          <CloudSvg />
        </span>
      ))}
      {l.birds.map((p, i) => (
        <span key={`b${i}`} className="amb-bird" style={style(p)}>
          <BirdSvg />
        </span>
      ))}
      {l.butterflies.map((p, i) => (
        <span key={`f${i}`} className={`amb-butterfly f${i % 3}`} style={style(p)}>
          <ButterflySvg tone={BUTTERFLY_TONES[i % BUTTERFLY_TONES.length]} />
        </span>
      ))}
      {l.sparkles.map((p, i) => (
        <span key={`s${i}`} className="amb-sparkle" style={style(p)}>
          <SparkleSvg />
        </span>
      ))}
    </div>
  );
}

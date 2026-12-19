import { useEffect, useState, type CSSProperties } from 'react';
import { CELEBRATE_EVENT, type CelebrateDetail } from '../lib/feedback';

const COLORS = ['#ffd65c', '#8d79df', '#7ed6a8', '#f6a5c8', '#5fbfc0', '#f39a86'];

interface Burst {
  id: number;
  size: CelebrateDetail['size'];
}

/** Listens for celebrate() and shows a short, original CSS confetti burst. Never blocks taps. */
export default function Confetti() {
  const [bursts, setBursts] = useState<Burst[]>([]);

  useEffect(() => {
    let next = 1;
    const timers: number[] = [];
    function onCelebrate(e: Event) {
      const size = (e as CustomEvent<CelebrateDetail>).detail?.size ?? 'small';
      const id = next++;
      setBursts((b) => [...b.slice(-2), { id, size }]);
      timers.push(window.setTimeout(() => setBursts((b) => b.filter((x) => x.id !== id)), size === 'big' ? 2200 : 1400));
    }
    window.addEventListener(CELEBRATE_EVENT, onCelebrate);
    return () => {
      window.removeEventListener(CELEBRATE_EVENT, onCelebrate);
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  return (
    <div className="confetti-host" aria-hidden="true">
      {bursts.map((b) => {
        const count = b.size === 'big' ? 36 : 16;
        return (
          <div key={b.id} className={`confetti-burst ${b.size}`}>
            {Array.from({ length: count }, (_, i) => {
              const angle = (i / count) * 360 + (i % 3) * 7;
              const dist = (b.size === 'big' ? 34 : 20) + ((i * 37) % 14);
              const rad = (angle * Math.PI) / 180;
              const style = {
                '--dx': `${Math.cos(rad) * dist}vmin`,
                '--dy': `${Math.sin(rad) * dist - 8}vmin`,
                '--rot': `${(i * 73) % 360}deg`,
                '--delay': `${(i % 5) * 25}ms`,
                background: COLORS[i % COLORS.length],
              } as CSSProperties;
              return <i key={i} className={i % 3 === 0 ? 'round' : i % 3 === 1 ? 'strip' : 'star'} style={style} />;
            })}
          </div>
        );
      })}
    </div>
  );
}

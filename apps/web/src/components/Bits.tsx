import type { World } from '@fokus-quest/shared/types';
import { PENDING_LABEL } from '@fokus-quest/shared/agents/contentAgent';

export function PendingBadge() {
  return <span className="pending-badge">{PENDING_LABEL}</span>;
}

export function Stars({ count, max = 3 }: { count: number; max?: number }) {
  return (
    <span className="stars" role="img" aria-label={`${count} of ${max} stars`}>
      {Array.from({ length: max }, (_, i) => (
        <svg
          key={i}
          viewBox="0 0 24 24"
          width="22"
          height="22"
          aria-hidden="true"
          className={i < count ? 'star on' : 'star'}
        >
          <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z" />
        </svg>
      ))}
    </span>
  );
}

export function Logo() {
  return (
    <span className="logo" aria-label="Fokus Quest">
      <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
        <circle cx="24" cy="24" r="22" fill="#2f9e6b" />
        <ellipse cx="16" cy="32" rx="9" ry="5" fill="#fff" opacity="0.92" />
        <ellipse cx="29" cy="33" rx="11" ry="5.5" fill="#fff" opacity="0.92" />
        <path d="M24 7l3 7 7.4.7-5.6 5 1.7 7.3L24 22.8l-6.5 4.2 1.7-7.3-5.6-5L21 14z" fill="#f2b84b" />
      </svg>
      <span className="logo-text">
        Fokus <b>Quest</b>
      </span>
    </span>
  );
}

/** Original, simple SVG scene for each world. */
export function WorldArt({ world, size = 72 }: { world: World; size?: number }) {
  const { sky, ground, accent, ink } = world.palette;
  let art;
  switch (world.icon) {
    case 'village':
      art = (
        <>
          <rect x="14" y="48" width="26" height="24" rx="3" fill={ink} />
          <path d="M10 50l17-18 17 18z" fill={accent} />
          <rect x="52" y="54" width="24" height="18" rx="3" fill={ink} opacity="0.85" />
          <path d="M49 56l15-14 15 14z" fill={accent} opacity="0.9" />
          <circle cx="84" cy="52" r="9" fill="#2b7d56" />
        </>
      );
      break;
    case 'garden':
      art = (
        <>
          {[24, 50, 76].map((cx, i) => (
            <g key={cx}>
              <rect x={cx - 1.5} y="46" width="3" height="26" fill={ink} />
              {[0, 72, 144, 216, 288].map((a) => (
                <circle
                  key={a}
                  cx={cx + 8 * Math.cos((a * Math.PI) / 180)}
                  cy={40 - i * 2 + 8 * Math.sin((a * Math.PI) / 180)}
                  r="6"
                  fill={accent}
                />
              ))}
              <circle cx={cx} cy={40 - i * 2} r="4.5" fill="#fff6c9" />
            </g>
          ))}
        </>
      );
      break;
    case 'valley':
      art = (
        <>
          <circle cx="68" cy="26" r="12" fill={accent} />
          <circle cx="73" cy="22" r="11" fill={sky} />
          <path d="M0 78l26-32 24 32z" fill={ink} opacity="0.7" />
          <path d="M30 78l30-38 34 38z" fill={ink} />
        </>
      );
      break;
    case 'lantern':
      art = (
        <>
          <rect x="47" y="14" width="6" height="10" fill={ink} />
          <rect x="34" y="24" width="32" height="40" rx="10" fill={accent} />
          <rect x="34" y="24" width="32" height="40" rx="10" fill="none" stroke={ink} strokeWidth="3" />
          <path d="M50 24v40M34 44h32" stroke={ink} strokeWidth="2.5" />
          <rect x="42" y="64" width="16" height="8" rx="3" fill={ink} />
        </>
      );
      break;
    case 'journey':
      art = (
        <>
          <path
            d="M10 76C30 52 20 40 44 38s20-16 44-14"
            stroke={ink}
            strokeWidth="6"
            strokeLinecap="round"
            fill="none"
            strokeDasharray="1 11"
          />
          <circle cx="86" cy="24" r="10" fill={accent} />
          <circle cx="86" cy="24" r="4" fill="#fff" />
        </>
      );
      break;
    case 'kingdom':
      art = (
        <>
          <rect x="22" y="42" width="56" height="30" fill={ink} />
          <rect x="22" y="32" width="12" height="12" fill={ink} />
          <rect x="44" y="32" width="12" height="12" fill={ink} />
          <rect x="66" y="32" width="12" height="12" fill={ink} />
          <path d="M50 66c-9-6-9-14-3-14 3 0 3 3 3 3s0-3 3-3c6 0 6 8-3 14z" fill={accent} />
        </>
      );
      break;
    case 'island':
      art = (
        <>
          <ellipse cx="50" cy="70" rx="38" ry="10" fill={ink} opacity="0.35" />
          <ellipse cx="50" cy="64" rx="32" ry="9" fill="#f4dc9c" />
          <path d="M52 62C50 48 54 38 58 30" stroke={ink} strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M58 30c-12-4-18 0-22 8 10-4 16-4 22-8zM58 30c10-8 18-4 22 4-8-2-16-2-22-4z" fill="#2b8a4f" />
        </>
      );
      break;
    case 'forest':
      art = (
        <>
          {[26, 50, 74].map((cx, i) => (
            <g key={cx}>
              <rect x={cx - 3} y={58 + i * 2} width="6" height="14" fill="#6b4a2b" />
              <path d={`M${cx - 16} ${62 + i * 2}l16-34 16 34z`} fill={i === 1 ? ink : accent} />
            </g>
          ))}
        </>
      );
      break;
    case 'mountain':
      art = (
        <>
          <path d="M6 76l34-48 34 48z" fill={ink} />
          <path d="M40 28l-9 13h18z" fill="#fff" />
          <path d="M44 76l28-34 26 34z" fill={accent} opacity="0.85" />
        </>
      );
      break;
    case 'bloom':
      art = (
        <>
          <rect x="48" y="50" width="4" height="24" fill={ink} />
          {Array.from({ length: 8 }, (_, i) => (
            <ellipse key={i} cx="50" cy="26" rx="6" ry="13" fill={accent} transform={`rotate(${i * 45} 50 40)`} />
          ))}
          <circle cx="50" cy="40" r="7" fill="#fff0a8" />
        </>
      );
      break;
    default:
      art = (
        <>
          <path
            d="M20 78C60 70 30 52 52 44s14-14 28-20"
            stroke={ink}
            strokeWidth="9"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M20 78C60 70 30 52 52 44s14-14 28-20"
            stroke={sky}
            strokeWidth="2"
            strokeLinecap="round"
            fill="none"
            strokeDasharray="4 6"
          />
          <path d="M82 10l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z" fill={accent} />
        </>
      );
  }
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <circle cx="50" cy="50" r="48" fill={sky} />
      <path d="M2 74c14-10 30-12 48-8s34 2 48-6v30H2z" fill={ground} opacity="0.9" />
      {art}
    </svg>
  );
}

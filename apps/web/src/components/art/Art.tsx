/**
 * Original Fokus Quest illustration kit. Hand-written SVG, no external assets.
 * Content rules: no depiction of Allah, angels or prophets, no Kaaba, no Arabic letters or Quran text.
 */
import type { ReactNode } from 'react';
import type { WorldIcon } from '@fokus-quest/shared/types';

export const INK = '#3b2d5e';
const S = { stroke: INK, strokeWidth: 2.5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

/** Mix a #rrggbb colour toward black (f < 0) or white (f > 0). */
export function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const t = f < 0 ? 0 : 255;
  const p = Math.abs(f);
  const ch = (v: number) => Math.round((t - v) * p + v);
  return `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
}

/* ---------- primitives ---------- */

/** 2.5D box: front face plus a darker right side. (x, y) is the bottom-left of the front face. */
function Box({ x, y, w, h, d = 10, fill }: { x: number; y: number; w: number; h: number; d?: number; fill: string }) {
  return (
    <g {...S}>
      <path d={`M${x + w} ${y} l${d} ${-d / 2} v${-h} l${-d} ${d / 2}z`} fill={shade(fill, -0.2)} />
      <rect x={x} y={y - h} width={w} height={h} fill={fill} />
    </g>
  );
}

/** Front-facing roof sitting on a box top at y. */
function Roof({
  x,
  y,
  w,
  h = 16,
  d = 10,
  fill,
}: {
  x: number;
  y: number;
  w: number;
  h?: number;
  d?: number;
  fill: string;
}) {
  return (
    <g {...S}>
      <path d={`M${x + w + 4} ${y + 2} l${d} ${-d / 2} l${-10} ${-h} l${-d} ${d / 2}z`} fill={shade(fill, -0.22)} />
      <path d={`M${x - 5} ${y + 2} h${w + 9} l-10 ${-h} h${-(w - 11)}z`} fill={fill} />
      <path d={`M${x + 2} ${y - 4} h${w - 4}`} stroke="#fff" strokeOpacity="0.45" strokeWidth="2.5" fill="none" />
    </g>
  );
}

function Win({ x, y, w = 9, h = 11, glow = false }: { x: number; y: number; w?: number; h?: number; glow?: boolean }) {
  return (
    <path
      {...S}
      strokeWidth={2}
      d={`M${x} ${y + h} v${-h + w / 2} a${w / 2} ${w / 2} 0 0 1 ${w} 0 v${h - w / 2}z`}
      fill={glow ? '#ffe27a' : '#bfe6ff'}
    />
  );
}

function Door({
  x,
  y,
  w = 12,
  h = 16,
  fill = '#9a6440',
}: {
  x: number;
  y: number;
  w?: number;
  h?: number;
  fill?: string;
}) {
  return <path {...S} d={`M${x} ${y} v${-h + w / 2} a${w / 2} ${w / 2} 0 0 1 ${w} 0 v${h - w / 2}z`} fill={fill} />;
}

function Crescent({ cx, cy, r, fill = '#ffd56b' }: { cx: number; cy: number; r: number; fill?: string }) {
  return (
    <path
      {...S}
      strokeWidth={2}
      fill={fill}
      d={`M${cx} ${cy - r} A${r} ${r} 0 1 0 ${cx} ${cy + r} A${r * 0.72} ${r} 0 1 1 ${cx} ${cy - r}z`}
    />
  );
}

function Sparkle({ x, y, r = 4, fill = '#fff6c2' }: { x: number; y: number; r?: number; fill?: string }) {
  return (
    <path
      fill={fill}
      d={`M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}z`}
    />
  );
}

export function Tree({ x, y, s = 1, tone = '#5cc489' }: { x: number; y: number; s?: number; tone?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect {...S} x={-3.5} y={-16} width={7} height={16} rx={2} fill="#9a6a45" />
      <g {...S} fill={tone}>
        <circle cx={-9} cy={-24} r={10} />
        <circle cx={9} cy={-24} r={10} />
        <circle cx={0} cy={-34} r={12} />
      </g>
      <circle cx={-4} cy={-38} r={4} fill="#fff" opacity={0.35} />
    </g>
  );
}

export function Pine({ x, y, s = 1, tone = '#3fae7a' }: { x: number; y: number; s?: number; tone?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} {...S}>
      <rect x={-3} y={-8} width={6} height={8} fill="#9a6a45" />
      <path d="M-14 -8 L0 -30 L14 -8z" fill={tone} />
      <path d="M-11 -20 L0 -40 L11 -20z" fill={shade(tone, 0.12)} />
    </g>
  );
}

export function Bush({ x, y, s = 1, tone = '#6fd39a' }: { x: number; y: number; s?: number; tone?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} {...S} fill={tone}>
      <path d="M-14 0 a7 7 0 0 1 4 -11 a8 8 0 0 1 14 -2 a7 7 0 0 1 10 13z" />
    </g>
  );
}

export function Flowers({ x, y, s = 1, tone = '#ff9ec2' }: { x: number; y: number; s?: number; tone?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {[
        [-6, 0],
        [0, -3],
        [6, 1],
      ].map(([dx, dy], i) => (
        <g key={i}>
          <circle cx={dx} cy={dy} r={3} fill={i === 1 ? '#ffd56b' : tone} stroke={INK} strokeWidth={1.2} />
          <circle cx={dx} cy={dy} r={1} fill="#fff" />
        </g>
      ))}
    </g>
  );
}

export function Cloud({ x, y, s = 1, opacity = 1 }: { x: number; y: number; s?: number; opacity?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} opacity={opacity}>
      <path d="M-22 6 a10 10 0 0 1 6 -16 a14 14 0 0 1 26 -4 a11 11 0 0 1 14 20z" fill="#fff" />
      <path d="M-20 6 h42" stroke="#dbe6f7" strokeWidth={3} strokeLinecap="round" />
    </g>
  );
}

function Shadow({ rx = 66, cy = 136 }: { rx?: number; cy?: number }) {
  return <ellipse cx={80} cy={cy} rx={rx} ry={10} fill="#2c3d2a" opacity={0.18} />;
}

function Palm({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} {...S}>
      <path d="M0 0 C2 -14 -2 -26 4 -40" fill="none" strokeWidth={6} stroke={INK} />
      <path d="M0 0 C2 -14 -2 -26 4 -40" fill="none" strokeWidth={3.5} stroke="#b98757" />
      <g fill="#49b878">
        <path d="M4 -40 c-10 -6 -20 -2 -24 6 c8 -4 16 -4 24 -6z" />
        <path d="M4 -40 c10 -8 20 -4 24 4 c-8 -2 -16 -2 -24 -4z" />
        <path d="M4 -40 c-4 -10 -12 -12 -16 -10 c6 2 12 6 16 10z" />
        <path d="M4 -40 c4 -10 12 -12 18 -8 c-8 0 -14 4 -18 8z" />
      </g>
      <circle cx={2} cy={-36} r={2.5} fill="#a8572e" strokeWidth={1.5} />
      <circle cx={7} cy={-36} r={2.5} fill="#a8572e" strokeWidth={1.5} />
    </g>
  );
}

/* ---------- landmarks (viewBox 0 0 160 150) ---------- */

const LANDMARKS: Record<WorldIcon, (accent: string, ground: string) => ReactNode> = {
  // Faith Village: a domed community hall between two cottages.
  village: (accent, ground) => (
    <>
      <Shadow />
      <Tree x={150} y={118} s={0.8} />
      <Box x={10} y={132} w={30} h={24} d={8} fill="#ffe3ea" />
      <Roof x={10} y={108} w={30} fill="#f39a86" />
      <Win x={16} y={114} />
      <Door x={28} y={132} w={9} h={12} />
      <Box x={48} y={130} w={56} h={40} d={14} fill="#fff4dc" />
      <path {...S} d="M52 90 a23 25 0 0 1 46 0z" fill={shade(ground, 0.35)} />
      <path
        d="M60 80 a15 14 0 0 1 10 -10"
        stroke="#fff"
        strokeOpacity={0.6}
        strokeWidth={3}
        fill="none"
        strokeLinecap="round"
      />
      <path {...S} d="M75 65 v-8" fill="none" />
      <Crescent cx={75} cy={52} r={5} fill={accent} />
      <rect {...S} x={46} y={88} width={60} height={6} rx={2} fill={accent} />
      <Door x={68} y={130} w={14} h={20} />
      <Win x={54} y={112} />
      <Win x={88} y={112} />
      <Box x={116} y={134} w={28} h={22} d={8} fill="#e2ecff" />
      <Roof x={116} y={112} w={28} fill="#b59cf0" />
      <Win x={125} y={118} />
      <Flowers x={60} y={142} />
      <Flowers x={100} y={144} tone="#c9b5ff" />
    </>
  ),
  // Prayer Garden: an open pavilion with a wuduk fountain.
  garden: (accent, ground) => (
    <>
      <Shadow />
      <Bush x={20} y={128} s={1.2} />
      <Bush x={142} y={130} s={1.1} />
      <Box x={34} y={116} w={88} h={8} d={12} fill="#f4e7d2" />
      {[42, 64, 90, 112].map((cx) => (
        <rect key={cx} {...S} x={cx - 3} y={72} width={6} height={36} fill="#fff" />
      ))}
      <path {...S} d="M28 76 h104 l-16 -18 h-72z" fill={ground} />
      <path {...S} d="M132 76 l10 -5 l-16 -18 l-10 5z" fill={shade(ground, -0.25)} />
      <path {...S} d="M62 58 a18 17 0 0 1 36 0z" fill={accent} />
      <circle {...S} cx={80} cy={38} r={3.5} fill="#ffd56b" />
      <path {...S} d="M80 41 v-0" />
      <ellipse {...S} cx={80} cy={134} rx={22} ry={7} fill="#e8f3fb" />
      <ellipse cx={80} cy={133} rx={16} ry={4} fill="#8fd3f2" />
      <path
        d="M80 130 c-2 -10 -8 -12 -12 -8 M80 130 c2 -10 8 -12 12 -8 M80 130 v-12"
        stroke="#8fd3f2"
        strokeWidth={3}
        fill="none"
        strokeLinecap="round"
      />
      <Flowers x={30} y={142} tone={accent} />
      <Flowers x={128} y={142} tone={accent} />
    </>
  ),
  // Ramadan Valley: moonlit hills, a glowing house and a hanging lantern.
  valley: (accent, ground) => (
    <>
      <Shadow />
      <path {...S} d="M2 136 C20 84 54 80 80 110 C104 70 140 76 158 136z" fill={shade(ground, 0.45)} />
      <Crescent cx={38} cy={36} r={14} fill={accent} />
      <Sparkle x={62} y={22} r={5} fill={accent} />
      <Sparkle x={124} y={30} r={4} fill={accent} />
      <Sparkle x={18} y={64} r={3} fill={accent} />
      <Palm x={22} y={132} s={1} />
      <Box x={54} y={128} w={42} h={32} d={12} fill="#fff1d4" />
      <rect {...S} x={52} y={92} width={46} height={6} rx={2} fill={shade(ground, 0.15)} />
      <path {...S} d="M64 92 a11 11 0 0 1 22 0z" fill={shade(ground, 0.3)} />
      <Win x={60} y={104} glow />
      <Door x={76} y={128} w={12} h={16} />
      <path {...S} d="M124 132 v-56 h-12" fill="none" />
      <path {...S} d="M112 76 v6" fill="none" />
      <path {...S} d="M106 84 h12 l-3 -4 h-6z" fill={shade(accent, -0.25)} />
      <path {...S} d="M106 84 l-2 10 l4 8 h8 l4 -8 l-2 -10z" fill="#ffe27a" />
      <path {...S} d="M108 102 h8 l-2 4 h-4z" fill={shade(accent, -0.25)} />
    </>
  ),
  // Eid Village: a festive market stall with woven ketupat decorations and gifts.
  lantern: (accent, ground) => (
    <>
      <Shadow />
      <path d="M8 40 Q80 64 152 40" stroke={INK} strokeWidth={1.6} fill="none" />
      {[20, 38, 56, 74, 92, 110, 128, 144].map((x, i) => (
        <path
          key={x}
          {...S}
          strokeWidth={1.5}
          d={`M${x - 5} ${46 + Math.sin((i / 7) * Math.PI) * 10} l5 9 l5 -9z`}
          fill={i % 2 ? accent : '#9fd8f6'}
        />
      ))}
      <Box x={32} y={130} w={80} h={30} d={12} fill="#ffe4cc" />
      {[34, 106].map((x) => (
        <rect key={x} {...S} x={x} y={66} width={5} height={34} fill="#b98757" />
      ))}
      <rect {...S} x={30} y={62} width={86} height={12} rx={3} fill={ground} />
      <path
        {...S}
        d="M28 74 h90 v8 q-5.6 8 -11.2 0 q-5.6 8 -11.2 0 q-5.6 8 -11.2 0 q-5.6 8 -11.2 0 q-5.6 8 -11.2 0 q-5.6 8 -11.2 0 q-5.6 8 -11.2 0 q-5.6 8 -11.2 0z"
        fill="#fff"
      />
      {[28, 50.4, 72.8, 95.2].map((x) => (
        <path key={x} d={`M${x + 1} 75 h10.2 v7 q-5.1 7 -10.2 0z`} fill={accent} />
      ))}
      {[52, 92].map((x) => (
        <g key={x}>
          <path d={`M${x} 88 v4`} stroke={INK} strokeWidth={1.5} />
          <path {...S} strokeWidth={2} d={`M${x} 92 l8 8 l-8 8 l-8 -8z`} fill="#8bd66e" />
          <path d={`M${x - 4} 96 l8 8 M${x + 4} 96 l-8 8`} stroke="#ffe27a" strokeWidth={2} />
        </g>
      ))}
      <rect {...S} x={44} y={114} width={56} height={6} rx={2} fill="#f6c27a" />
      <Box x={120} y={138} w={14} h={12} d={6} fill={accent} />
      <path d="M127 126 v12 M120 132 h14" stroke="#fff" strokeWidth={2.5} />
      <Box x={136} y={140} w={10} h={9} d={5} fill="#9fd8f6" />
    </>
  ),
  // Hajj Journey: a calm camp of white tents in the sand.
  journey: (accent, ground) => (
    <>
      <Shadow rx={70} />
      <ellipse cx={80} cy={128} rx={72} ry={14} fill={shade(ground, 0.45)} stroke={INK} strokeWidth={2.5} />
      <circle cx={130} cy={30} r={13} fill="#ffe27a" />
      <Palm x={20} y={124} s={0.9} />
      <g {...S}>
        <path d="M14 128 l22 -32 l22 32z" fill="#fffdf6" />
        <path d="M36 96 l22 32 l8 -4 l-20 -30z" fill="#e8e0cf" />
        <path d="M106 130 l20 -30 l20 30z" fill="#fffdf6" />
        <path d="M126 100 l20 30 l7 -4 l-18 -28z" fill="#e8e0cf" />
        <path d="M46 132 l34 -60 l34 60z" fill="#fffdf6" />
        <path d="M80 72 l34 60 l12 -6 l-32 -56z" fill="#e8e0cf" />
        <path d="M72 132 l8 -22 l8 22z" fill={accent} />
        <path d="M80 72 v-14" fill="none" />
        <path d="M80 58 l14 4 l-14 4z" fill={accent} />
      </g>
      <path
        d="M40 140 q20 -6 40 0 t40 0"
        stroke="#fff"
        strokeWidth={2.5}
        fill="none"
        strokeDasharray="2 6"
        strokeLinecap="round"
      />
    </>
  ),
  // Kindness Kingdom: a friendly castle flying a heart flag.
  kingdom: (accent, ground) => (
    <>
      <Shadow />
      {[24, 112].map((x) => (
        <g key={x} {...S}>
          <rect x={x} y={70} width={24} height={62} fill="#f6e8f9" />
          <path d={`M${x - 4} 72 l16 -30 l16 30z`} fill={accent} />
          <Win x={x + 7} y={86} />
        </g>
      ))}
      <Box x={46} y={132} w={66} h={52} d={10} fill="#efdcf4" />
      <path {...S} d="M46 80 v-8 h9 v6 h8 v-6 h9 v6 h8 v-6 h9 v6 h8 v-6 h9 v8z" fill="#efdcf4" />
      <path {...S} d="M66 132 v-18 a13 13 0 0 1 26 0 v18z" fill={shade(ground, -0.1)} />
      <path
        {...S}
        d="M79 104 c-7 -5 -7 -11 -2.5 -11 c2 0 2.5 2 2.5 2 s0.5 -2 2.5 -2 c4.5 0 4.5 6 -2.5 11z"
        fill={accent}
      />
      <path {...S} d="M79 72 v-26" fill="none" />
      <path {...S} d="M80 47 c10 -6 16 2 26 -2 v14 c-10 4 -16 -4 -26 2z" fill={ground} />
      <path d="M92 52 c-3 -2 -3 -5 -1 -5 c1 0 1 1 1 1 s0 -1 1 -1 c2 0 2 3 -1 5z" fill="#fff" />
      <Flowers x={40} y={142} tone={accent} />
      <Flowers x={122} y={142} tone={accent} />
    </>
  ),
  // Letter Island: a sandy island with a lighthouse and a little boat. No letters are drawn.
  island: (accent, ground) => (
    <>
      <ellipse cx={80} cy={124} rx={76} ry={22} fill={shade(ground, 0.35)} stroke={INK} strokeWidth={2.5} />
      <path
        d="M14 122 q8 -4 16 0 M126 132 q8 -4 16 0 M40 140 q8 -4 16 0"
        stroke="#fff"
        strokeWidth={2.5}
        fill="none"
        strokeLinecap="round"
      />
      <ellipse cx={74} cy={118} rx={50} ry={13} fill="#f7df9f" stroke={INK} strokeWidth={2.5} />
      <Palm x={38} y={116} s={0.95} />
      <g {...S}>
        <path d="M66 118 l5 -62 h18 l5 62z" fill="#fff" />
        <path d="M67.5 100 h25 l-1 -14 h-23z M69.5 72 h21 l-0.6 -8 h-19.8z" fill={ground} />
        <rect x={70} y={42} width={20} height={14} rx={2} fill="#ffe27a" />
        <path d="M66 42 h28 l-14 -14z" fill={accent} />
        <rect x={64} y={54} width={32} height={4} rx={2} fill={INK} />
      </g>
      <path d="M90 49 l22 -8 v16z" fill="#ffe27a" opacity={0.55} />
      <g {...S} transform="translate(128 128)">
        <path d="M-12 0 h24 l-4 7 h-16z" fill={accent} />
        <path d="M0 0 v-18 l10 14z" fill="#fff" />
      </g>
    </>
  ),
  // Sound Forest: a treehouse with wind chimes among the pines.
  forest: (accent, ground) => (
    <>
      <Shadow />
      <Pine x={20} y={134} s={1.1} tone={shade(ground, -0.1)} />
      <Pine x={142} y={134} s={1.15} tone={shade(ground, -0.1)} />
      <path {...S} d="M70 136 v-60 h20 v60z" fill="#a8744c" />
      <path {...S} d="M70 100 l-16 -12 M90 96 l18 -14" fill="none" strokeWidth={5} />
      <g {...S} fill={ground}>
        <circle cx={58} cy={52} r={22} />
        <circle cx={102} cy={52} r={22} />
        <circle cx={80} cy={34} r={26} />
      </g>
      <circle cx={70} cy={26} r={6} fill="#fff" opacity={0.3} />
      <Box x={56} y={100} w={40} h={22} d={10} fill="#ffd9a6" />
      <Roof x={56} y={78} w={40} h={12} fill={accent} />
      <Win x={64} y={84} />
      <path
        {...S}
        d="M74 100 v36 M84 100 v36 M74 108 h10 M74 116 h10 M74 124 h10 M74 132 h10"
        fill="none"
        strokeWidth={2}
      />
      <path d="M108 82 v8 M114 80 v14 M120 78 v10" stroke={INK} strokeWidth={1.5} />
      <rect {...S} strokeWidth={1.5} x={106} y={90} width={4} height={10} rx={1} fill="#ffd56b" />
      <rect {...S} strokeWidth={1.5} x={112} y={94} width={4} height={12} rx={1} fill="#ffd56b" />
      <rect {...S} strokeWidth={1.5} x={118} y={88} width={4} height={9} rx={1} fill="#ffd56b" />
      <g fill={INK}>
        <circle cx={34} cy={70} r={3.5} />
        <path d="M37 70 v-14 l7 3 v4 l-5 -2 v9z" />
        <circle cx={132} cy={64} r={3} />
        <path d="M134.5 64 v-12 l6 2.5 v3.5 l-4 -2 v8z" />
      </g>
    </>
  ),
  // Reading Mountain: a snowy peak with a small library at its foot.
  mountain: (accent, ground) => (
    <>
      <Shadow />
      <path {...S} d="M4 132 L62 28 L96 80 L112 58 L158 132z" fill={shade(ground, 0.2)} />
      <path {...S} d="M62 28 L96 80 L80 132 H62z" fill={shade(ground, -0.05)} />
      <path {...S} d="M62 28 l-14 25 l8 -4 l6 6 l8 -6 l7 2z" fill="#fff" />
      <path {...S} d="M62 28 v-14" fill="none" />
      <path {...S} d="M62 14 l12 4 l-12 4z" fill={accent} />
      <Box x={50} y={134} w={54} h={34} d={12} fill="#fffaf0" />
      <path {...S} d="M46 100 h62 l-31 -18z" fill={accent} />
      {[56, 70, 84, 98].map((x) => (
        <rect key={x} {...S} strokeWidth={2} x={x - 2.5} y={104} width={5} height={28} fill="#f0e6d6" />
      ))}
      <g {...S} strokeWidth={2}>
        <rect x={118} y={128} width={22} height={6} rx={1} fill="#f39a86" />
        <rect x={120} y={122} width={18} height={6} rx={1} fill="#9fd8f6" />
        <rect x={117} y={116} width={20} height={6} rx={1} fill="#ffd56b" />
      </g>
    </>
  ),
  // Juz Amma Garden: a flowering arch over a garden path.
  bloom: (accent, ground) => (
    <>
      <Shadow />
      <path {...S} d="M6 134 v-22 a12 12 0 0 1 24 -2 h10 v24z" fill={shade(ground, 0.1)} />
      <path {...S} d="M120 134 v-24 h10 a12 12 0 0 1 24 2 v22z" fill={shade(ground, 0.1)} />
      <path d="M62 140 L72 100 h16 L98 140z" fill="#f4e2b8" stroke={INK} strokeWidth={2.5} strokeLinejoin="round" />
      <path {...S} d="M44 134 V82 a36 36 0 0 1 72 0 V134 h-12 V82 a24 24 0 0 0 -48 0 V134z" fill={ground} />
      {[
        [48, 100],
        [52, 72],
        [66, 54],
        [80, 50],
        [94, 54],
        [108, 72],
        [112, 100],
        [48, 122],
        [112, 122],
      ].map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={5} fill={i % 3 === 1 ? '#ffd56b' : accent} stroke={INK} strokeWidth={1.5} />
          <circle cx={x} cy={y} r={1.6} fill="#fff" />
        </g>
      ))}
      <g transform="translate(132 60)" {...S} strokeWidth={1.5}>
        <path d="M0 0 c-8 -8 -12 2 -4 4 c-8 4 -2 10 4 2z" fill="#c9b5ff" />
        <path d="M0 0 c8 -8 12 2 4 4 c8 4 2 10 -4 2z" fill="#c9b5ff" />
      </g>
      <g transform="translate(24 76) scale(0.8)" {...S} strokeWidth={1.5}>
        <path d="M0 0 c-8 -8 -12 2 -4 4 c-8 4 -2 10 4 2z" fill="#9fd8f6" />
        <path d="M0 0 c8 -8 12 2 4 4 c8 4 2 10 -4 2z" fill="#9fd8f6" />
      </g>
      <Flowers x={24} y={142} tone={accent} />
      <Flowers x={136} y={142} tone={accent} />
    </>
  ),
  // Quran Journey: a hilltop pavilion where a closed book rests on a wooden stand. No text is drawn.
  path: (accent, ground) => (
    <>
      <Shadow rx={70} />
      <path {...S} d="M8 136 C30 96 130 96 152 136z" fill={shade(ground, 0.45)} />
      <Sparkle x={22} y={40} r={6} fill={accent} />
      <Sparkle x={140} y={34} r={5} fill={accent} />
      <Sparkle x={128} y={74} r={3.5} fill={accent} />
      <Box x={42} y={122} w={76} h={8} d={12} fill="#f4e7d2" />
      {[50, 110].map((x) => (
        <rect key={x} {...S} x={x - 3.5} y={68} width={7} height={46} fill="#fff" />
      ))}
      <path {...S} d="M38 70 h84 l-8 -10 h-68z" fill={ground} />
      <path {...S} d="M50 60 a30 30 0 0 1 60 0z" fill={accent} />
      <path
        d="M62 50 a20 20 0 0 1 12 -10"
        stroke="#fff"
        strokeOpacity={0.6}
        strokeWidth={3}
        fill="none"
        strokeLinecap="round"
      />
      <circle {...S} cx={80} cy={26} r={3.5} fill="#ffe27a" />
      <path {...S} d="M80 30 v0" />
      <g {...S}>
        <path d="M68 114 l24 -18 M92 114 l-24 -18" fill="none" strokeWidth={4} stroke="#9a6440" />
        <path d="M64 96 l16 -8 l16 8 l-16 6z" fill="#2f8f6b" />
        <path d="M66 95 l14 -7 l14 7" fill="none" stroke="#ffd56b" strokeWidth={1.5} />
      </g>
    </>
  ),
};

export function Landmark({
  icon,
  accent,
  ground,
  className,
}: {
  icon: WorldIcon;
  accent: string;
  ground: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 160 150" className={className} aria-hidden="true" focusable="false">
      {LANDMARKS[icon](accent, ground)}
    </svg>
  );
}

/* ---------- characters ---------- */

export const AVATARS = [
  { name: 'Ammar', kind: 'kopiah', top: '#ffffff', shirt: '#7fb8f0', skin: '#f2c9a0' },
  { name: 'Aisyah', kind: 'hijab', top: '#f6a5c8', shirt: '#b59cf0', skin: '#e9b98f' },
  { name: 'Danial', kind: 'kopiah', top: '#3b2d5e', shirt: '#7ed6a8', skin: '#c98e62' },
  { name: 'Nur', kind: 'hijab', top: '#9fd8f6', shirt: '#ffd56b', skin: '#f5d2b0' },
] as const;

/** A friendly child. Anchored at the feet (0, 0), about 60 units tall. */
export function KidShape({ avatar = 0 }: { avatar?: number }) {
  const a = AVATARS[avatar] ?? AVATARS[0];
  return (
    <g {...S} strokeWidth={2}>
      <ellipse cx={0} cy={0} rx={12} ry={3} fill="#2c3d2a" opacity={0.18} stroke="none" />
      <rect x={-7} y={-10} width={5} height={10} rx={2} fill="#5a4a7a" />
      <rect x={2} y={-10} width={5} height={10} rx={2} fill="#5a4a7a" />
      <path d="M-11 -8 q-1 -18 11 -20 q12 2 11 20z" fill={a.shirt} />
      <circle cx={-12} cy={-15} r={3.5} fill={a.skin} />
      <circle cx={12} cy={-15} r={3.5} fill={a.skin} />
      {a.kind === 'hijab' ? (
        <>
          <path d="M-14 -22 q-2 -26 14 -26 q16 0 14 26 q-14 6 -28 0z" fill={a.top} />
          <circle cx={0} cy={-36} r={9.5} fill={a.skin} />
          <path d="M-10 -40 q10 -8 20 0" fill="none" stroke={a.top} strokeWidth={4} />
        </>
      ) : (
        <>
          <circle cx={0} cy={-37} r={11} fill={a.skin} />
          <path d="M-10.5 -42 q0 -9 10.5 -9 q10.5 0 10.5 9z" fill={a.top} />
        </>
      )}
      <circle cx={-3.8} cy={-36} r={1.4} fill={INK} stroke="none" />
      <circle cx={3.8} cy={-36} r={1.4} fill={INK} stroke="none" />
      <circle cx={-6.5} cy={-32.5} r={2} fill="#ff9ec2" opacity={0.7} stroke="none" />
      <circle cx={6.5} cy={-32.5} r={2} fill="#ff9ec2" opacity={0.7} stroke="none" />
      <path d="M-2.5 -31.5 q2.5 2.5 5 0" fill="none" strokeWidth={1.5} />
    </g>
  );
}

export function Avatar({ avatar = 0, size = 44 }: { avatar?: number; size?: number }) {
  return (
    <svg viewBox="-20 -54 40 40" width={size} height={size} aria-hidden="true" focusable="false">
      <KidShape avatar={avatar} />
    </svg>
  );
}

/** Pipit, the original guide bird. */
export function Guide({ size = 72 }: { size?: number }) {
  return (
    <svg viewBox="-34 -40 68 70" width={size} height={size} aria-hidden="true" focusable="false" className="guide-bird">
      <g {...S}>
        <ellipse cx={0} cy={26} rx={18} ry={4} fill="#2c3d2a" opacity={0.15} stroke="none" />
        <path d="M-6 22 v4 M6 22 v4" fill="none" stroke="#f29b4b" strokeWidth={3} />
        <ellipse cx={0} cy={2} rx={24} ry={22} fill="#ffcf5c" />
        <ellipse cx={0} cy={9} rx={14} ry={12} fill="#fff4d6" />
        <path d="M18 -2 q14 4 10 18 q-8 -2 -12 -10z" fill="#f6a94a" />
        <path d="M-6 -20 q4 -14 12 -12 q-6 4 -4 10z" fill="#f6a94a" />
        <path d="M-12 14 q12 6 24 0 l-2 6 q-10 4 -20 0z" fill="#7ed6a8" />
        <circle cx={-8} cy={-4} r={5} fill="#fff" />
        <circle cx={8} cy={-4} r={5} fill="#fff" />
        <circle cx={-7} cy={-3.5} r={2.4} fill={INK} stroke="none" />
        <circle cx={9} cy={-3.5} r={2.4} fill={INK} stroke="none" />
        <path d="M-4 3 h8 l-4 6z" fill="#f29b4b" />
        <circle cx={-15} cy={4} r={3} fill="#ff9ec2" opacity={0.6} stroke="none" />
        <circle cx={15} cy={4} r={3} fill="#ff9ec2" opacity={0.6} stroke="none" />
      </g>
    </svg>
  );
}

/* ---------- icons ---------- */

type IconName =
  | 'home'
  | 'journeys'
  | 'rewards'
  | 'profile'
  | 'settings'
  | 'xp'
  | 'star'
  | 'flag'
  | 'lock'
  | 'check'
  | 'close'
  | 'pause'
  | 'play'
  | 'tap'
  | 'pair'
  | 'sort';

const ICONS: Record<IconName, ReactNode> = {
  home: (
    <>
      <path d="M5 21 v-9 l11 -8 l11 8 v9z" fill="#ffd56b" />
      <path d="M2 13 l14 -10 l14 10" fill="none" strokeWidth={3} stroke="#f39a86" />
      <path d="M13 21 v-6 a3 3 0 0 1 6 0 v6z" fill="#9a6440" />
    </>
  ),
  journeys: (
    <>
      <path d="M4 6 l8 -3 l8 3 l8 -3 v21 l-8 3 l-8 -3 l-8 3z" fill="#9fd8f6" />
      <path d="M8 18 q4 -8 8 -2 t8 -6" fill="none" strokeDasharray="2 3" />
      <circle cx={24} cy={9} r={2.5} fill="#f39a86" />
    </>
  ),
  rewards: (
    <>
      <path d="M9 4 h14 v7 a7 7 0 0 1 -14 0z" fill="#ffd56b" />
      <path d="M9 7 h-4 a4 4 0 0 0 4 6 M23 7 h4 a4 4 0 0 1 -4 6" fill="none" />
      <path d="M16 18 v4 M10 27 h12 v-5 h-12z" fill="#b59cf0" />
    </>
  ),
  profile: (
    <>
      <circle cx={16} cy={12} r={7} fill="#f2c9a0" />
      <path d="M9 10 q0 -7 7 -7 q7 0 7 7z" fill="#7ed6a8" />
      <path d="M4 28 q0 -9 12 -9 q12 0 12 9z" fill="#b59cf0" />
    </>
  ),
  settings: (
    <>
      <path
        d="M16 3 l3 3.5 l4.5 -1 l1 4.5 l4 2.5 l-2.5 4 l1.5 4 l-4.5 1.5 l-1.5 4.5 l-4.5 -1 l-3 3.5 l-3 -3.5 l-4.5 1 l-1.5 -4.5 l-4.5 -1.5 l1.5 -4 l-2.5 -4 l4 -2.5 l1 -4.5 l4.5 1z"
        fill="#9fd8f6"
      />
      <circle cx={16} cy={16} r={4.5} fill="#fff" />
    </>
  ),
  xp: <path d="M18 2 l-11 16 h8 l-2 12 l12 -17 h-8z" fill="#b59cf0" />,
  star: (
    <path d="M16 3 l4 8.2 l9 1.2 l-6.6 6.3 l1.7 8.9 L16 23.3 l-8.1 4.3 l1.7 -8.9 L3 12.4 l9 -1.2z" fill="#ffd56b" />
  ),
  flag: (
    <>
      <path d="M7 29 v-26" fill="none" strokeWidth={3} />
      <path d="M8 4 h16 l-4 6 l4 6 h-16z" fill="#7ed6a8" />
    </>
  ),
  lock: (
    <>
      <path d="M10 14 v-4 a6 6 0 0 1 12 0 v4" fill="none" strokeWidth={3} />
      <rect x={6} y={14} width={20} height={14} rx={4} fill="#ffd56b" />
      <circle cx={16} cy={21} r={2} fill="#3b2d5e" />
    </>
  ),
  check: <path d="M6 16 l7 7 l13 -14" fill="none" strokeWidth={4} stroke="#fff" />,
  close: <path d="M8 8 l16 16 M24 8 l-16 16" fill="none" strokeWidth={4} />,
  pause: (
    <>
      <rect x={8} y={6} width={6} height={20} rx={2} fill="#9fd8f6" />
      <rect x={18} y={6} width={6} height={20} rx={2} fill="#9fd8f6" />
    </>
  ),
  play: <path d="M10 5 l16 11 l-16 11z" fill="#fff" />,
  tap: (
    <>
      <circle cx={16} cy={16} r={11} fill="#ffd56b" />
      <circle cx={16} cy={16} r={5} fill="#fff" />
    </>
  ),
  pair: (
    <>
      <rect x={3} y={8} width={11} height={16} rx={3} fill="#9fd8f6" />
      <rect x={18} y={8} width={11} height={16} rx={3} fill="#f6a5c8" />
      <path d="M14 16 h4" fill="none" strokeWidth={3} />
    </>
  ),
  sort: (
    <>
      <path d="M4 14 h24 l-3 14 h-18z" fill="#e8b878" />
      <path d="M7 19 h18 M8 24 h16" fill="none" strokeWidth={1.5} />
      <circle cx={12} cy={9} r={4} fill="#7ed6a8" />
      <circle cx={21} cy={8} r={4} fill="#b59cf0" />
    </>
  ),
};

export function Icon({ name, size = 28 }: { name: IconName; size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" focusable="false" className="icon">
      <g {...S}>{ICONS[name]}</g>
    </svg>
  );
}

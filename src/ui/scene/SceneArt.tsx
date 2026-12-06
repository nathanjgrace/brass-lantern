// The scene kit: every room gets a picture, composed from a small library of hand-drawn
// vector pieces in one style (ink outline, flat muted fills). A pack can name a recipe per
// room or region; otherwise the kit reads the room's name and picks a fitting scene.
// Finished artwork (pack `art`) always wins over the kit.
import type { SceneRecipe } from '../../pack/types.ts'

const INK = '#1e1a17'
const W = 320, H = 200
const HORIZON = 118

type Sky = NonNullable<SceneRecipe['sky']>
const SKIES: Record<Sky, { top: string; bottom: string; light: string; shade: number }> = {
  dawn: { top: '#26365a', bottom: '#e0a36e', light: '#ffd9a0', shade: 0.12 },
  day: { top: '#4f83bd', bottom: '#cfe4ee', light: '#fff6d8', shade: 0 },
  dusk: { top: '#2a2546', bottom: '#d6775a', light: '#ffb07a', shade: 0.22 },
  night: { top: '#090e1e', bottom: '#243357', light: '#dfe8ff', shade: 0.45 },
  storm: { top: '#23282f', bottom: '#69727e', light: '#c9d2dc', shade: 0.3 },
  none: { top: '#14171e', bottom: '#14171e', light: '#ffd9a0', shade: 0 },
}

// A tiny deterministic generator so scattered details are stable per room.
function rng(seed: number) { let s = seed || 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647) }

type Draw = (o: { x: number; y: number; s: number; r: () => number }) => any
const g = (x: number, y: number, s: number, flip: boolean | undefined, kids: any) =>
  <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`} stroke={INK} stroke-width={2 / s} stroke-linejoin="round" stroke-linecap="round">{kids}</g>

// ---- backdrops -----------------------------------------------------------------
const BACKDROPS: Record<string, (sky: Sky, r: () => number) => any> = {
  field: () => <>
    <path d={`M0 ${HORIZON + 4} Q80 ${HORIZON - 6} 160 ${HORIZON + 2} Q240 ${HORIZON + 10} 320 ${HORIZON} L320 200 L0 200 Z`} fill="url(#grass)" />
  </>,
  hill: () => <>
    <path d={`M0 150 Q70 96 160 104 Q250 112 320 152 L320 200 L0 200 Z`} fill="url(#grass)" stroke={INK} stroke-width="2" />
  </>,
  coast: () => <>
    <rect x="0" y={HORIZON - 14} width="320" height="60" fill="url(#sea)" />
    <path d={`M0 ${HORIZON - 14} H320`} stroke="#e6f1f5" stroke-width="1" opacity=".5" />
    <path d={`M0 150 Q90 128 190 146 Q260 158 320 144 L320 200 L0 200 Z`} fill="#c9b182" stroke={INK} stroke-width="2" />
  </>,
  water: () => <>
    <rect x="0" y={HORIZON - 10} width="320" height="92" fill="url(#sea)" />
    <g stroke="#d7e9f0" stroke-width="1.5" opacity=".5" stroke-linecap="round">
      <path d="M30 140 h26 M110 156 h34 M200 136 h22 M250 168 h30 M70 178 h22" />
    </g>
  </>,
  forest: (_s, r) => <>
    <path d={`M0 ${HORIZON + 6} Q160 ${HORIZON - 4} 320 ${HORIZON + 8} L320 200 L0 200 Z`} fill="#33452c" />
    <g fill="#1c2b22" stroke="#111a15" stroke-width="1.5">
      {Array.from({ length: 9 }, (_, i) => { const x = i * 40 - 10 + r() * 16, h = 70 + r() * 40; return <path d={`M${x} ${HORIZON + 10} L${x + 20} ${HORIZON + 10 - h} L${x + 40} ${HORIZON + 10} Z`} /> })}
    </g>
  </>,
  village: () => <>
    <path d={`M0 ${HORIZON + 8} H320 V200 H0 Z`} fill="#8b8068" />
    <path d={`M0 ${HORIZON + 8} H320`} stroke={INK} stroke-width="2" />
    <g stroke="#6f664f" stroke-width="1.2" opacity=".7"><path d="M20 150 h30 M90 170 h40 M180 146 h26 M240 176 h36 M140 190 h30" /></g>
  </>,
  room: () => <>
    <rect width="320" height="200" fill="#4b3a2b" />
    <path d="M0 0 L50 28 V132 L0 200 Z" fill="#3d2f23" /><path d="M320 0 L270 28 V132 L320 200 Z" fill="#3d2f23" />
    <rect x="50" y="28" width="220" height="104" fill="#5c4836" stroke={INK} stroke-width="2" />
    <path d="M50 132 H270 L320 200 H0 Z" fill="#6e5a42" stroke={INK} stroke-width="2" />
    <g stroke="#59482f" stroke-width="1.2"><path d="M34 154 H286 M16 178 H304 M110 132 L84 200 M210 132 L236 200 M160 132 V200" /></g>
  </>,
  stone: () => <>
    <rect width="320" height="200" fill="#3a3d46" />
    <path d="M0 0 L50 28 V132 L0 200 Z" fill="#2c2f37" /><path d="M320 0 L270 28 V132 L320 200 Z" fill="#2c2f37" />
    <rect x="50" y="28" width="220" height="104" fill="#474b56" stroke={INK} stroke-width="2" />
    <g stroke="#363a44" stroke-width="1.5" fill="none"><path d="M50 54 H270 M50 80 H270 M50 106 H270 M92 28 V54 M160 54 V80 M118 80 V106 M214 28 V54 M236 80 V106 M190 106 V132 M80 106 V132" /></g>
    <path d="M50 132 H270 L320 200 H0 Z" fill="#30333b" stroke={INK} stroke-width="2" />
  </>,
  cave: (_s, r) => <>
    <rect width="320" height="200" fill="#1c1a22" />
    <path d="M0 200 Q10 60 90 44 Q160 20 230 46 Q312 62 320 200 Z" fill="#2c2933" stroke={INK} stroke-width="2" />
    <path d="M40 200 Q60 150 160 146 Q260 150 280 200 Z" fill="#3a3642" />
    <g fill="#1c1a22" stroke={INK} stroke-width="1.5">
      {Array.from({ length: 6 }, (_, i) => { const x = 60 + i * 38 + r() * 10, h = 14 + r() * 26; return <path d={`M${x} 40 L${x + 7} ${40 + h} L${x + 14} 40 Z`} /> })}
    </g>
  </>,
  dark: () => <>
    <rect width="320" height="200" fill="#07080b" />
    <radialGradient id="pitch" cx=".5" cy=".62" r=".5"><stop offset="0" stop-color="#1a1d26" /><stop offset="1" stop-color="#07080b" /></radialGradient>
    <rect width="320" height="200" fill="url(#pitch)" />
  </>,
  sky: () => null,
}
const INDOOR = new Set(['room', 'stone', 'cave', 'dark'])

// ---- pieces --------------------------------------------------------------------
const PIECES: Record<string, { at: [number, number, number]; draw: Draw }> = {
  sun: { at: [236, 92, 1], draw: () => <><circle r="42" fill="#ffd9a0" opacity=".25" stroke="none" /><circle r="15" fill="#ffe2b0" stroke="none" /></> },
  moon: { at: [250, 44, 1], draw: () => <><circle r="26" fill="#dfe8ff" opacity=".12" stroke="none" /><path d="M-8 -12 a14 14 0 1 0 14 22 a11 11 0 1 1 -14 -22 z" fill="#e8eeff" stroke="none" /></> },
  clouds: { at: [70, 44, 1], draw: () => <g stroke="none" fill="#fff" opacity=".28"><ellipse cx="0" cy="0" rx="34" ry="8" /><ellipse cx="22" cy="-6" rx="20" ry="7" /><ellipse cx="150" cy="14" rx="40" ry="7" /></g> },
  sea: { at: [0, HORIZON - 16, 1], draw: () => <><rect x="0" y="0" width="320" height="26" fill="url(#sea)" stroke="none" /><path d="M0 0 H320" stroke="#e6f1f5" stroke-width="1" opacity=".5" /></> },
  'far-hills': { at: [0, HORIZON, 1], draw: () => <path d="M0 4 Q40 -26 84 -4 Q120 -30 170 -6 Q220 -28 262 -8 Q292 -22 320 -6 L320 10 L0 10 Z" fill="#2c3d3a" stroke="none" /> },
  'far-village': { at: [196, HORIZON + 14, 1], draw: () => <g stroke-width="1.2">
    <path d="M0 0 v-9 l7 -6 l7 6 v9 z" fill="#d9cfb6" /><path d="M16 0 v-12 l8 -7 l8 7 v12 z" fill="#e6dcc2" /><path d="M34 0 v-8 l6 -5 l6 5 v8 z" fill="#cfc4a8" />
    <path d="M-2 -9 l9 -8 l9 8 M14 -12 l10 -9 l10 9 M32 -8 l8 -7 l8 7" fill="none" stroke="#7a4a36" stroke-width="2.4" />
    <path d="M52 0 v-20 M48 -14 h8" fill="none" />
  </g> },
  oak: { at: [92, 132, 1], draw: () => <>
    <path d="M-5 0 Q-2 -22 -7 -34 L7 -34 Q3 -20 6 0 Z" fill="#5d4630" />
    <path d="M-34 -40 Q-44 -64 -20 -72 Q-14 -92 10 -84 Q36 -92 40 -66 Q54 -48 34 -36 Q12 -24 -10 -32 Q-28 -28 -34 -40 Z" fill="#4c6a3e" />
    <path d="M-18 -56 Q-6 -66 6 -58 M8 -44 Q20 -52 30 -46" fill="none" stroke="#35502c" />
  </> },
  pine: { at: [60, 150, 1], draw: () => <><rect x="-3" y="-10" width="6" height="12" fill="#4a3724" /><path d="M-22 -8 L0 -78 L22 -8 Z" fill="#24382b" /><path d="M-12 -30 L0 -64 L12 -30" fill="none" stroke="#182a1f" /></> },
  pines: { at: [250, 146, 1], draw: () => <>
    <path d="M-40 0 L-24 -64 L-8 0 Z" fill="#1f2f27" /><path d="M-14 4 L6 -84 L26 4 Z" fill="#24382b" /><path d="M20 2 L36 -58 L52 2 Z" fill="#1f2f27" />
  </> },
  house: { at: [160, 140, 1], draw: () => <>
    <path d="M-44 0 V-48 L0 -80 L44 -48 V0 Z" fill="#ece5d2" />
    <path d="M-50 -44 L0 -84 L50 -44" fill="none" stroke="#6b5446" stroke-width="6" /><path d="M-50 -44 L0 -84 L50 -44" fill="none" />
    <rect x="-9" y="-30" width="18" height="30" fill="#7a5b3e" /><path d="M-11 -24 L11 -10 M-11 -8 L11 -22" stroke="#a07a52" stroke-width="3.5" />
    <rect x="-34" y="-34" width="16" height="15" fill="#3a3530" /><path d="M-36 -29 h20 M-36 -23 h20" stroke="#a07a52" stroke-width="3" />
    <rect x="18" y="-34" width="16" height="15" fill="#3a3530" /><path d="M16 -29 h20 M16 -23 h20" stroke="#a07a52" stroke-width="3" />
  </> },
  cottage: { at: [90, 132, 1], draw: () => <>
    <path d="M-30 0 V-30 L0 -52 L30 -30 V0 Z" fill="#dbd0b4" /><path d="M-36 -26 L0 -56 L36 -26" fill="none" stroke="#7a4a36" stroke-width="6" /><path d="M-36 -26 L0 -56 L36 -26" fill="none" />
    <rect x="-7" y="-22" width="14" height="22" fill="#6b4a32" /><rect x="12" y="-24" width="11" height="10" fill="#f2d68a" /><path d="M17.5 -24 v10 M12 -19 h11" stroke-width="1" />
  </> },
  shopfront: { at: [200, 134, 1], draw: () => <>
    <rect x="-38" y="-58" width="76" height="58" fill="#c9bd9f" /><path d="M-42 -58 h84 l-6 -12 h-72 z" fill="#7a4a36" />
    <rect x="-30" y="-40" width="26" height="24" fill="#f2d68a" /><path d="M-17 -40 v24 M-30 -28 h26" stroke-width="1" />
    <rect x="8" y="-38" width="18" height="38" fill="#6b4a32" /><circle cx="22" cy="-18" r="1.5" fill="#c9a24a" stroke="none" />
    <path d="M-34 -48 h30" stroke="#b84a3a" stroke-width="5" />
  </> },
  road: { at: [0, 0, 1], draw: () => <path d="M150 122 Q130 150 60 200 L190 200 Q178 150 172 122 Z" fill="#8f8363" stroke="none" opacity=".7" /> },
  mailbox: { at: [246, 168, 1], draw: () => <>
    <rect x="-3" y="-22" width="6" height="34" fill="#6e5236" /><path d="M-16 -42 h32 v20 h-32 z" fill="#8193a8" /><path d="M-16 -42 a16 13 0 0 1 32 0" fill="#9aabbf" /><path d="M16 -38 v8 h12 v-5 h-8" fill="#b84a3a" />
  </> },
  window: { at: [90, 84, 1], draw: () => <><rect x="-22" y="-26" width="44" height="52" fill="#9fc0cc" /><path d="M0 -26 V26 M-22 0 H22" /><path d="M-26 28 h52" stroke-width="3" /></> },
  'night-window': { at: [90, 84, 1], draw: () => <><rect x="-22" y="-26" width="44" height="52" fill="#1b2744" /><path d="M0 -26 V26 M-22 0 H22" /><circle cx="10" cy="-12" r="4" fill="#e8eeff" stroke="none" /></> },
  door: { at: [226, 132, 1], draw: () => <><rect x="-18" y="-76" width="36" height="76" fill="#6b4a32" /><rect x="-12" y="-68" width="24" height="26" fill="none" /><rect x="-12" y="-36" width="24" height="28" fill="none" /><circle cx="10" cy="-38" r="2" fill="#c9a24a" /></> },
  table: { at: [160, 168, 1], draw: () => <><path d="M-46 -26 h92 l8 10 h-108 z" fill="#8a6a4a" /><path d="M-48 -16 v26 M48 -16 v26 M-34 -16 v18 M34 -16 v18" stroke-width="4" stroke={INK} /><path d="M-48 -16 v26 M48 -16 v26" stroke="#6b4a32" stroke-width="2" /></> },
  bar: { at: [160, 150, 1], draw: () => <>
    <rect x="-90" y="-28" width="180" height="40" fill="#6b4a32" /><rect x="-96" y="-34" width="192" height="8" fill="#8a6a4a" />
    <path d="M-60 -28 v40 M-20 -28 v40 M20 -28 v40 M60 -28 v40" stroke="#4f3524" />
    <path d="M-40 -34 v-12 h10 v12 M10 -34 q0 -14 6 -14 q6 0 6 14" fill="#c9a24a" />
  </> },
  shelf: { at: [112, 78, 1], draw: () => <>
    <rect x="-44" y="-30" width="88" height="60" fill="#3d2f23" /><path d="M-44 -10 h88 M-44 10 h88" stroke-width="3" stroke="#6b4a32" />
    <g stroke-width="1.2"><rect x="-38" y="-27" width="6" height="15" fill="#a65a3a" /><rect x="-30" y="-25" width="5" height="13" fill="#5d7a8c" /><rect x="-22" y="-28" width="7" height="16" fill="#c9a24a" /><rect x="4" y="-26" width="6" height="14" fill="#6f8a4c" /><rect x="-36" y="-6" width="8" height="14" fill="#5d7a8c" /><rect x="-10" y="-7" width="6" height="15" fill="#a65a3a" /><rect x="14" y="-5" width="9" height="13" fill="#c9bd9f" /><rect x="-30" y="14" width="7" height="14" fill="#c9a24a" /><rect x="6" y="13" width="6" height="15" fill="#8193a8" /></g>
  </> },
  barrels: { at: [84, 160, 1], draw: () => <>
    {[[-24, 0], [24, 0], [0, -34]].map(([x, y]) => <g transform={`translate(${x} ${y})`}><ellipse cx="0" cy="-14" rx="20" ry="18" fill="#8a6a4a" /><path d="M-19 -20 h38 M-19 -8 h38" stroke="#4f3524" stroke-width="2.5" /><circle cx="0" cy="-14" r="3" fill="#3d2f23" /></g>)}
  </> },
  rug: { at: [160, 172, 1], draw: () => <><path d="M-70 -14 h140 l14 24 h-168 z" fill="#8e3d34" /><path d="M-60 -8 h120 l8 12 h-136 z" fill="none" stroke="#d6a45a" stroke-width="1.5" /><path d="M-18 -4 h36 l3 6 h-42 z" fill="#d6a45a" stroke="none" /></> },
  case: { at: [236, 132, 1], draw: () => <><rect x="-26" y="-70" width="52" height="70" fill="#6b4a32" /><rect x="-19" y="-63" width="38" height="56" fill="#9fc0cc" opacity=".45" /><path d="M-19 -35 h38" /><path d="M-13 -58 l12 14" stroke="#e9f4f8" opacity=".6" /></> },
  stairs: { at: [232, 132, 1], draw: () => <><path d="M-40 0 h80 v-64 h-16 v16 h-16 v16 h-16 v16 h-16 v16 h-16 z" fill="#6f6250" /></> },
  'stairs-down': { at: [160, 176, 1], draw: () => <><path d="M-40 -30 h80 l10 30 h-100 z" fill="#0d0e12" /><path d="M-34 -22 h68 M-30 -14 h60 M-26 -6 h52" stroke="#3a3d46" stroke-width="2" /></> },
  lighthouse: { at: [236, 132, 1], draw: () => <>
    <path d="M-12 0 L-8 -78 H8 L12 0 Z" fill="#e6dcc2" /><path d="M-10.5 -30 h21 M-9.5 -54 h19" stroke="#b84a3a" stroke-width="7" /><path d="M-12 0 L-8 -78 H8 L12 0 Z" fill="none" />
    <rect x="-10" y="-90" width="20" height="12" fill="#f2d68a" /><path d="M-12 -90 L0 -100 L12 -90 Z" fill="#6b5446" /><path d="M10 -84 L60 -96 L60 -72 Z" fill="#ffe9a8" opacity=".25" stroke="none" />
  </> },
  pier: { at: [150, 150, 1], draw: () => <><path d="M-90 0 h170 l12 10 h-194 z" fill="#8a6a4a" /><path d="M-70 10 v26 M-20 10 v30 M40 10 v26 M76 10 v22" stroke-width="5" stroke={INK} /><path d="M-70 10 v26 M-20 10 v30 M40 10 v26 M76 10 v22" stroke="#5d4630" stroke-width="2.5" /></> },
  boat: { at: [70, 150, 1], draw: () => <><path d="M-30 0 Q-22 14 0 14 Q22 14 30 0 Z" fill="#7a4a36" /><path d="M0 0 V-38" /><path d="M2 -36 L24 -6 H2 Z" fill="#ece5d2" /></> },
  rocks: { at: [60, 172, 1], draw: () => <><path d="M-30 0 Q-28 -22 -8 -24 Q8 -30 18 -14 Q34 -10 32 0 Z" fill="#6a6f7a" /><path d="M-12 -20 l6 12 M10 -16 l-4 10" fill="none" stroke="#4d525c" /></> },
  cliff: { at: [0, 0, 1], draw: () => <><path d="M0 70 Q40 60 70 76 Q84 110 74 150 Q66 180 84 200 H0 Z" fill="#6f6a60" /><path d="M20 90 q10 30 0 60 M48 84 q8 40 -4 80" fill="none" stroke="#56524a" /></> },
  canyon: { at: [0, 0, 1], draw: () => <>
    <path d="M0 100 Q60 96 110 110 L128 200 H0 Z" fill="#a8703f" /><path d="M320 96 Q250 96 208 112 L190 200 H320 Z" fill="#96623a" />
    <path d="M128 200 L140 140 Q160 126 180 140 L190 200 Z" fill="#4f86a6" stroke="none" />
    <path d="M30 120 q30 10 60 6 M240 124 q30 -6 60 0 M20 150 q40 8 80 4 M226 154 q40 -4 80 2" fill="none" stroke="#7a4f2c" />
  </> },
  rainbow: { at: [160, 130, 1], draw: () => <g fill="none" stroke-width="5" opacity=".75">
    <path d="M-120 0 A120 96 0 0 1 120 0" stroke="#d65b4f" /><path d="M-113 0 A113 90 0 0 1 113 0" stroke="#e0a03f" /><path d="M-106 0 A106 84 0 0 1 106 0" stroke="#d9cf5a" /><path d="M-99 0 A99 78 0 0 1 99 0" stroke="#6fae6a" /><path d="M-92 0 A92 72 0 0 1 92 0" stroke="#5a8fd0" />
  </g> },
  falls: { at: [230, 60, 1], draw: () => <><path d="M-22 0 h44 v110 h-44 z" fill="#b9d6e3" stroke="none" opacity=".85" /><path d="M-12 6 v96 M0 2 v104 M12 8 v92" stroke="#e9f4f8" stroke-width="2" opacity=".7" /><ellipse cx="0" cy="112" rx="40" ry="8" fill="#e9f4f8" stroke="none" opacity=".6" /></> },
  bridge: { at: [160, 140, 1], draw: () => <><path d="M-150 0 Q0 -30 150 0 v10 Q0 -20 -150 10 z" fill="#8a6a4a" /><path d="M-150 -18 Q0 -48 150 -18" fill="none" /><path d="M-100 -27 v20 M-50 -34 v20 M0 -37 v20 M50 -34 v20 M100 -27 v20" /></> },
  torch: { at: [70, 76, 1], draw: () => <><circle r="26" fill="#ffb347" opacity=".18" stroke="none" /><path d="M-3 8 h6 l-1 22 h-4 z" fill="#5d4630" /><path d="M0 -14 Q9 -2 4 8 H-4 Q-9 -2 0 -14 Z" fill="#ffb347" /><path d="M0 -4 Q4 2 2 8 H-2 Q-4 2 0 -4 Z" fill="#ffe9a8" stroke="none" /></> },
  sign: { at: [70, 150, 1], draw: () => <><rect x="-2.5" y="-30" width="5" height="40" fill="#5d4630" /><rect x="-22" y="-44" width="44" height="18" fill="#c9bd9f" /><path d="M-15 -38 h30 M-15 -32 h20" stroke-width="1.2" /></> },
  fence: { at: [0, 150, 1], draw: () => <g stroke-width="1.6"><path d="M0 -12 H320 M0 -4 H320" stroke="#5d4630" stroke-width="2.5" />{Array.from({ length: 14 }, (_, i) => <rect x={8 + i * 24} y="-20" width="5" height="24" fill="#8a6a4a" />)}</g> },
  stove: { at: [236, 132, 1], draw: () => <><rect x="-28" y="-44" width="56" height="44" fill="#2c2f37" /><rect x="-18" y="-30" width="36" height="20" fill="#14161b" /><path d="M-8 -14 q4 -10 8 0 q4 -8 8 0" fill="#e0703f" stroke="none" /><rect x="-8" y="-96" width="14" height="52" fill="#3a3d46" /></> },
  chimney: { at: [248, 132, 1], draw: () => <><rect x="-30" y="-104" width="60" height="104" fill="#5a4a40" /><rect x="-20" y="-40" width="40" height="40" fill="#14110f" /><g stroke="#463a32" fill="none"><path d="M-30 -84 h60 M-30 -64 h60 M-10 -104 v20 M10 -84 v20" /></g></> },
  crates: { at: [86, 160, 1], draw: () => <><rect x="-30" y="-30" width="34" height="34" fill="#8a6a4a" /><path d="M-30 -30 l34 34 M4 -30 l-34 34" stroke="#5d4630" /><rect x="8" y="-22" width="26" height="26" fill="#7a5b3e" /><rect x="-16" y="-54" width="26" height="24" fill="#96744f" /></> },
  altar: { at: [160, 150, 1], draw: () => <><rect x="-40" y="-30" width="80" height="34" fill="#8d8f98" /><rect x="-46" y="-38" width="92" height="10" fill="#a9abb3" /><path d="M-20 -38 v-16 M20 -38 v-16" stroke-width="3" /><path d="M-20 -60 q4 4 0 8 q-4 -4 0 -8 M20 -60 q4 4 0 8 q-4 -4 0 -8" fill="#ffb347" /></> },
  stars: { at: [0, 0, 1], draw: ({ r }) => <g stroke="none" fill="#fff">{Array.from({ length: 26 }, () => <circle cx={r() * 320} cy={r() * 90} r={0.5 + r() * 0.9} opacity={0.35 + r() * 0.5} />)}</g> },
  grass: { at: [0, 0, 1], draw: ({ r }) => <g stroke="#86a060" stroke-width="1.2" opacity=".6">{Array.from({ length: 14 }, () => { const x = r() * 320, y = 140 + r() * 56; return <path d={`M${x} ${y} l2 -7 M${x + 4} ${y + 1} l1 -8`} /> })}</g> },
  mist: { at: [0, 0, 1], draw: () => <g stroke="none" fill="#dfe6ee" opacity=".16"><ellipse cx="80" cy="132" rx="110" ry="12" /><ellipse cx="240" cy="150" rx="120" ry="14" /><ellipse cx="150" cy="176" rx="150" ry="12" /></g> },
}

// ---- reading a room's name ---------------------------------------------------------
const GUESS: [RegExp, SceneRecipe][] = [
  [/^outside|plaza|street|highway|intersection|skyway/i, { backdrop: 'village', items: ['far-hills', 'clouds', 'cottage', 'shopfront', 'sign'] }],
  [/hilltop|peak|bluff|pasture|mountain|trail/i, { backdrop: 'hill', items: ['far-hills', 'sun', 'clouds', 'oak', 'grass'] }],
  [/wharf|pier|port|dock/i, { backdrop: 'water', items: ['clouds', 'pier', 'boat'] }],
  [/shore|cove|beach|flats|by-the-sea|coast|tidal|sandy/i, { backdrop: 'coast', items: ['sun', 'clouds', 'rocks', 'boat'] }],
  [/lighthouse|lamp room/i, { backdrop: 'coast', items: ['clouds', 'lighthouse', 'rocks'], sky: 'dusk' }],
  [/cellar|basement|vault/i, { backdrop: 'stone', items: ['barrels', 'torch', 'crates'], sky: 'none' }],
  [/pub|lantern|tavern|inn\b|bar\b/i, { backdrop: 'room', items: ['night-window', 'shelf', 'bar'], sky: 'none' }],
  [/kitchen/i, { backdrop: 'room', items: ['window', 'stove', 'table'], sky: 'none' }],
  [/shop|shoppe|boutique|market|store/i, { backdrop: 'room', items: ['shelf', { use: 'shelf', x: 212 }, 'table'], sky: 'none' }],
  [/attic|loft/i, { backdrop: 'room', items: ['crates', 'table'], sky: 'none' }],
  [/living room|parlou?r|lobby|hall\b|chamber|throne|laborator|studio|gallery|library/i, { backdrop: 'room', items: ['window', 'door', 'rug'], sky: 'none' }],
  [/chapel|temple|altar|shrine/i, { backdrop: 'stone', items: ['torch', { use: 'torch', x: 250 }, 'altar'], sky: 'none' }],
  [/stable|farm|house|cottage|outskirts/i, { backdrop: 'field', items: ['far-hills', 'clouds', 'cottage', 'fence', 'grass'] }],
  [/outside|plaza|street|way\b|highway|intersection|road|skyway/i, { backdrop: 'village', items: ['far-hills', 'clouds', 'cottage', 'shopfront', 'sign'] }],
  [/forest|woods|jungle|grove|garden|tree/i, { backdrop: 'forest', items: ['pine', { use: 'pine', x: 262, s: 1.2 }, 'grass'] }],
  [/clearing|savannah|field|meadow|moor|battleground/i, { backdrop: 'field', items: ['far-hills', 'clouds', 'pines', 'grass'] }],
  [/bridge|chasm|ledge|canyon|cliff|wall\b/i, { backdrop: 'sky', items: ['far-hills', 'canyon', 'bridge'] }],
  [/river|brook|stream|reservoir|lake|falls|waterfall|dam\b/i, { backdrop: 'water', items: ['far-hills', 'clouds', 'falls', 'rocks'] }],
  [/glacier|frost|ice/i, { backdrop: 'coast', items: ['clouds', 'rocks', 'mist'], sky: 'storm' }],
  [/storm|mist|fog|gloom|twilight|twilit|desolation|death|void|shadow/i, { backdrop: 'field', items: ['far-hills', 'mist'], sky: 'storm' }],
  [/maze|passage|corridor|tunnel|mine|cave|cavern|grotto|pit|shaft|crawl|room|corner|stack|dead end|rubble/i, { backdrop: 'cave', items: ['torch', 'rocks'], sky: 'none' }],
]
export function guessRecipe(name: string): SceneRecipe {
  for (const [re, recipe] of GUESS) if (re.test(name)) return recipe
  return { backdrop: 'field', items: ['far-hills', 'clouds', 'grass'] }
}

export function SceneArt({ recipe, seed = 1, dark }: { recipe: SceneRecipe; seed?: number; dark?: boolean }) {
  const backdrop = dark ? 'dark' : recipe.backdrop
  const indoor = INDOOR.has(backdrop)
  const skyName: Sky = recipe.sky || (indoor ? 'none' : 'dawn')
  const sky = SKIES[skyName]
  const r = rng(recipe.seed ?? seed * 7919)
  const items = dark ? [] : (recipe.items || [])
  const uid = `s${seed}`
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" class="scene-svg" role="img" aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={sky.top} /><stop offset=".62" stop-color={sky.bottom} /></linearGradient>
        <linearGradient id="grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5d7444" /><stop offset="1" stop-color="#2f3f25" /></linearGradient>
        <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4f86a6" /><stop offset="1" stop-color="#274d68" /></linearGradient>
      </defs>
      {!indoor && <rect width={W} height={H} fill={`url(#${uid}-sky)`} />}
      {!indoor && skyName === 'night' && PIECES.stars.draw({ x: 0, y: 0, s: 1, r })}
      {/* pieces that belong behind the ground */}
      {items.map((it, i) => {
        const o = typeof it === 'string' ? { use: it } : it
        if (!['sun', 'moon', 'clouds', 'far-hills', 'sea', 'rainbow'].includes(o.use)) return null
        const p = PIECES[o.use]; if (!p) return null
        return <g key={`b${i}`}>{g(o.x ?? p.at[0], o.y ?? p.at[1], o.s ?? p.at[2], o.flip, p.draw({ x: 0, y: 0, s: 1, r }))}</g>
      })}
      {(BACKDROPS[backdrop] || BACKDROPS.field)(skyName, r)}
      {items.map((it, i) => {
        const o = typeof it === 'string' ? { use: it } : it
        if (['sun', 'moon', 'clouds', 'far-hills', 'sea', 'rainbow'].includes(o.use)) return null
        const p = PIECES[o.use]; if (!p) return null
        return <g key={`f${i}`}>{g(o.x ?? p.at[0], o.y ?? p.at[1], o.s ?? p.at[2], o.flip, p.draw({ x: 0, y: 0, s: 1, r }))}</g>
      })}
      {sky.shade > 0 && !indoor && <rect width={W} height={H} fill="#0a1020" opacity={sky.shade} />}
    </svg>
  )
}

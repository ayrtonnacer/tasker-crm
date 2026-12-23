import type { ReactNode } from 'react'
import type { BadgeGroup } from '@/lib/badges'
import { grayPalette } from '@/lib/color'

// Las ilustraciones de las insignias: objetos geométricos y planos, sin contorno, con luz arriba a la izquierda y sombra a
// la derecha. Sin caras ni personajes. Los colores van fijos (son un dibujo, no la interfaz) y como atributos, para que
// también salgan en la imagen que se comparte. La versión sin ganar usa la misma paleta en gris, no un filtro.
const COLORS = { blue: '#486cff', navy: '#2d3a8c', sky: '#a9bcff', green: '#2bcf5a', forest: '#00a22c', mint: '#8fe9aa', violet: '#a066ff', plum: '#6a35cc', orange: '#ff8c1e', rust: '#d9620a', peach: '#ffb866', yellow: '#ffc925', gold: '#e89a00', butter: '#ffe27a', cream: '#fff0bf', red: '#ff5c5c', wine: '#cc3340', blush: '#ff9aa0', white: '#ffffff', ice: '#e8eeff', steel: '#c9d0dc', slate: '#8b95a8', ink: '#2b2b33', coal: '#50505c' }
type Palette = typeof COLORS
const GRAYS = grayPalette(COLORS)

/** Forma de atrás: borde claro y centro oscuro, uno por grupo. */
const TONE: Record<BadgeGroup, { rim: string; deep: string; plate: string }> = {
  plata: { rim: '#ffc925', deep: '#a86400', plate: '#8a4f00' },
  plataformas: { rim: '#7f98ff', deep: '#2d3a8c', plate: '#2d3a8c' },
  proceso: { rim: '#b98aff', deep: '#4f2a9e', plate: '#4f2a9e' },
  constancia: { rim: '#ffa04a', deep: '#a83c10', plate: '#a03608' },
  cuidarte: { rim: '#ff9aa0', deep: '#a02a4a', plate: '#9c2546' },
  crecer: { rim: '#5fe085', deep: '#07692a', plate: '#07692a' },
}
const OFF = { rim: '#dcdcd8', deep: '#a9a9a4', plate: '#8b8b86' }
const SHAPE: Record<BadgeGroup, string> = {
  plata: 'M60 14c27 0 48 21 48 48s-21 48-48 48-48-21-48-48 21-48 48-48z',
  plataformas: 'M54 14c4-2 8-2 12 0l34 19c4 2 6 6 6 10v38c0 4-2 8-6 10l-34 19c-4 2-8 2-12 0L20 91c-4-2-6-6-6-10V43c0-4 2-8 6-10z',
  proceso: 'M51 15c5-5 13-5 18 0l38 38c5 5 5 13 0 18l-38 38c-5 5-13 5-18 0L13 71c-5-5-5-13 0-18z',
  constancia: 'M54 14c4-3 8-3 12 0 9 7 19 10 30 10 6 0 10 4 10 10v28c0 22-16 38-40 48-4 2-8 2-12 0C30 100 14 84 14 62V34c0-6 4-10 10-10 11 0 21-3 30-10z',
  cuidarte: 'M60 24c7-8 16-11 24-11 15 0 25 12 25 27 0 27-22 48-43 68-4 3-8 3-12 0C33 88 11 67 11 40c0-15 10-27 25-27 8 0 17 3 24 11z',
  crecer: 'M32 16h56c12 0 20 8 20 20v52c0 12-8 20-20 20H32c-12 0-20-8-20-20V36c0-12 8-20 20-20z',
}

/** Moneda en relieve, la misma de toda la app. */
const coin = (c: Palette, x: number, y: number, r: number) => (
  <g transform={`translate(${x} ${y}) scale(${r / 12})`}>
    <circle cy={1.8} r={12} fill={c.rust} /><circle r={12} fill={c.yellow} /><path d="M0-12A12 12 0 0 0-12 0h2.5A9.5 9.5 0 0 1 0-9.5z" fill={c.butter} />
    <circle r={9} fill={c.gold} />
    <path d="M3-3.3C2.4-4.3 1.4-4.8 0-4.8c-1.8 0-3.1.8-3.1 2.1C-3.1.2 3.2-1.3 3.2 1.6 3.2 3 1.9 3.8 0 3.8c-1.5 0-2.7-.6-3.2-1.6M0-6.4V6" stroke={c.cream} strokeWidth={2.1} strokeLinecap="round" fill="none" />
  </g>
)
/** Cubo en perspectiva: tapa clara, frente medio y costado oscuro. (x, y) = el vértice del medio. */
const cube = (x: number, y: number, s: number, top: string, left: string, right: string) => {
  const w = s * 0.87, h = s / 2
  return <g transform={`translate(${x} ${y})`} strokeWidth={1.5} strokeLinejoin="round"><path d={`M0 0L${-w} ${-h}L0 ${-s}L${w} ${-h}z`} fill={top} stroke={top} /><path d={`M0 0L${-w} ${-h}V${s - h}L0 ${s}z`} fill={left} stroke={left} /><path d={`M0 0L${w} ${-h}V${s - h}L0 ${s}z`} fill={right} stroke={right} /></g>
}
const bar = (x: number, top: number, w: number, front: string, side: string, lid: string) => <><path d={`M${x} ${top}h${w}V88H${x}z`} fill={front} /><path d={`M${x + w} ${top}l7-6V82l-7 6z`} fill={side} /><path d={`M${x} ${top}l7-6h${w}l-7 6z`} fill={lid} /></>
const star = (x: number, y: number, r: number, fill: string) => <path transform={`translate(${x} ${y}) scale(${r})`} d="M0-1L.29-.4.95-.31.48.15.59.81 0 .5-.59.81-.48.15-.95-.31-.29-.4z" fill={fill} stroke={fill} strokeWidth={0.12} strokeLinejoin="round" />

const ART: Record<string, (c: Palette) => ReactNode> = {
  cobrado: (c) => <>{coin(c, 30, 67, 15)}{coin(c, 91, 65, 16)}{coin(c, 60, 48, 33)}</>,
  meta: (c) => <><circle cx={57} cy={57} r={35} fill={c.wine} /><circle cx={57} cy={53} r={35} fill={c.red} /><circle cx={57} cy={53} r={26} fill={c.white} /><circle cx={57} cy={53} r={17.5} fill={c.red} /><circle cx={57} cy={53} r={8.5} fill={c.white} /><path d="M57 53l34-34" stroke={c.ink} strokeWidth={5} strokeLinecap="round" /><path d="M84 26V13L96 1v13z" fill={c.blue} /><path d="M84 26h13l12-12H96z" fill={c.navy} /></>,
  'mejor-mes': (c) => <><path d="M32 28H20c0 18 7 27 20 28M88 28h12c0 18-7 27-20 28" stroke={c.gold} strokeWidth={7} strokeLinecap="round" fill="none" /><path d="M52 62h16v16H52z" fill={c.gold} /><rect x={40} y={76} width={40} height={11} rx={3} fill={c.plum} /><path d="M30 18h60v20c0 18-13 32-30 32S30 56 30 38z" fill={c.yellow} /><path d="M78 18h12v20c0 18-13 32-30 32 12-6 18-18 18-32z" fill={c.gold} /><path d="M37 26h6v14c0 7 2 12 5 17-7-4-11-11-11-19z" fill={c.butter} /><rect x={26} y={13} width={68} height={9} rx={3} fill={c.butter} />{star(60, 42, 11, c.white)}</>,
  excedente: (c) => <><rect x={32} y={80} width={14} height={10} rx={2} fill={c.ink} /><rect x={74} y={80} width={14} height={10} rx={2} fill={c.ink} /><rect x={22} y={16} width={76} height={68} rx={8} fill={c.navy} /><rect x={22} y={13} width={76} height={66} rx={8} fill={c.blue} /><rect x={30} y={21} width={60} height={50} rx={5} fill={c.sky} /><path d="M90 26v40a5 5 0 0 1-5 5H40z" fill={c.steel} /><circle cx={57} cy={46} r={17} fill={c.navy} /><circle cx={57} cy={46} r={12} fill={c.yellow} /><path d="M57 34v24M45 46h24" stroke={c.gold} strokeWidth={4} /><circle cx={57} cy={46} r={5} fill={c.cream} /><rect x={81} y={36} width={5} height={20} rx={2.5} fill={c.navy} /></>,
  'cliente-directo': (c) => <><path d="M46 32v-8c0-4 3-6 6-6h16c3 0 6 2 6 6v8" stroke={c.ink} strokeWidth={6} fill="none" /><rect x={22} y={30} width={76} height={56} rx={8} fill={c.rust} /><rect x={22} y={28} width={76} height={52} rx={8} fill={c.orange} /><path d="M22 36a8 8 0 0 1 8-8h60a8 8 0 0 1 8 8v10L64 57a10 10 0 0 1-8 0L22 46z" fill={c.peach} /><rect x={52} y={49} width={16} height={16} rx={3} fill={c.yellow} /><rect x={57} y={54} width={6} height={6} rx={3} fill={c.rust} />{star(94, 20, 14, c.yellow)}</>,
  plataformas: (c) => <>{cube(60, 32, 24, c.butter, c.yellow, c.gold)}{cube(38, 67, 24, c.mint, c.green, c.forest)}{cube(82, 67, 24, c.blush, c.red, c.wine)}</>,
  'sin-dependencia': (c) => <><path d="M57 59V23a36 36 0 1 0 31 54z" fill={c.forest} /><path d="M57 54V18a36 36 0 1 0 31 54z" fill={c.green} /><path d="M65 48V12a36 36 0 0 1 36 36z" fill={c.yellow} /><path d="M67 56h35c0 7-2 13-5 18z" fill={c.red} /><path d="M28 54a29 29 0 0 1 21-28" stroke={c.mint} strokeWidth={5} strokeLinecap="round" fill="none" /></>,
  'recurrentes-3': (c) => <><path d="M27 60A34 34 0 0 1 82 27M93 48a34 34 0 0 1-55 33" stroke={c.white} strokeWidth={7} strokeLinecap="round" fill="none" /><path d="M77 13l15 16-20 5zM43 95L28 79l20-5z" fill={c.white} /><path d="M60 40c4-6 10-7 14-5 7 3 8 11 4 18-4 7-11 12-18 18-7-6-14-11-18-18-4-7-3-15 4-18 4-2 10-1 14 5z" fill={c.red} /><path d="M60 40c4-6 10-7 14-5 7 3 8 11 4 18-4 7-11 12-18 18z" fill={c.wine} /></>,
  postulaciones: (c) => <><path d="M46 68c-6 9-4 17 1 22 3-3 6-6 13-6s10 3 13 6c5-5 7-13 1-22z" fill={c.orange} /><path d="M53 70c-3 6-1 10 7 16 8-6 10-10 7-16z" fill={c.yellow} /><path d="M42 48L26 66l4 12 16-8z" fill={c.red} /><path d="M78 48l16 18-4 12-16-8z" fill={c.wine} /><path d="M60 4c14 10 21 24 21 40 0 11-3 20-7 28H46c-4-8-7-17-7-28C39 28 46 14 60 4z" fill={c.white} /><path d="M60 4c14 10 21 24 21 40 0 11-3 20-7 28H60z" fill={c.steel} /><path d="M60 4c7 5 12 11 15 18H60z" fill={c.wine} /><path d="M60 4v18H45c3-7 8-13 15-18z" fill={c.red} /><circle cx={60} cy={42} r={11} fill={c.navy} /><circle cx={60} cy={42} r={7.5} fill={c.blue} /><path d="M55 42a5 5 0 0 1 5-5" stroke={c.sky} strokeWidth={3} strokeLinecap="round" fill="none" /></>,
  examenes: (c) => <><path d="M34 34h52v26c-8 8-17 11-26 11s-18-3-26-11z" fill={c.navy} /><path d="M60 34h26v26c-8 8-17 11-26 11z" fill={c.ink} /><path d="M60 14l50 20-50 20-50-20z" fill={c.blue} /><path d="M60 14l50 20-50 20z" fill={c.navy} /><path d="M60 34l36 12v18" stroke={c.yellow} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" fill="none" /><circle cx={96} cy={66} r={5} fill={c.yellow} /><path d="M92 70h8l2 13H90z" fill={c.gold} /></>,
  seguimientos: (c) => <><path d="M56 22h36c7 0 12 5 12 12v17c0 7-5 12-12 12v12L79 63H56z" fill={c.forest} /><path d="M56 20h36c7 0 12 5 12 12v5H56z" fill={c.green} /><path d="M26 35h44c8 0 13 5 13 13v17c0 8-5 13-13 13H47L32 91V78h-6c-8 0-13-5-13-13V48c0-8 5-13 13-13z" fill={c.steel} /><path d="M26 31h44c8 0 13 5 13 13v17c0 8-5 13-13 13H47L32 87V74h-6c-8 0-13-5-13-13V44c0-8 5-13 13-13z" fill={c.white} />{[31, 48, 65].map((x) => <circle key={x} cx={x} cy={52.5} r={5} fill={c.blue} />)}</>,
  arranques: (c) => <><path d="M8 88l32-50 32 50z" fill={c.navy} /><path d="M28 88l40-66 40 66z" fill={c.blue} /><path d="M68 22l40 66H74z" fill={c.navy} /><path d="M68 22l13 21-7 6-7-6-6 7-6-7z" fill={c.white} /><path d="M68 22l13 21-7 6-5-5z" fill={c.steel} /><path d="M68 24V3" stroke={c.cream} strokeWidth={4} strokeLinecap="round" /><path d="M69 2l24 8-24 8z" fill={c.red} /></>,
  racha: (c) => <><path d="M62 6c4 16 27 25 27 50 0 18-13 32-29 32S31 75 31 57c0-11 5-18 11-24 1 6 4 9 8 10-2-14 2-28 12-37z" fill={c.orange} /><path d="M62 6c4 16 27 25 27 50 0 18-13 32-29 32 13-8 18-18 17-31-1-20-18-28-15-51z" fill={c.red} /><path d="M61 42c3 9 16 14 16 28 0 10-7 17-17 17s-17-7-17-17c0-8 4-13 8-17 1 4 3 5 5 6-1-7 1-12 5-17z" fill={c.yellow} /><path d="M61 62c2 5 8 7 8 14 0 6-4 10-9 10s-9-4-9-10c0-5 3-7 5-9 1 2 1 3 2 3 0-3 1-6 3-8z" fill={c.cream} /></>,
  'revisiones-4': (c) => <><rect x={26} y={19} width={60} height={72} rx={7} fill={c.plum} /><rect x={26} y={15} width={60} height={70} rx={7} fill={c.violet} /><rect x={33} y={24} width={46} height={56} rx={3} fill={c.white} /><path d="M79 34v43a3 3 0 0 1-3 3H43z" fill={c.ice} /><rect x={43} y={9} width={26} height={13} rx={4} fill={c.steel} />{[35, 48, 61].map((y) => <g key={y}><path d={`M39 ${y}l3 3 6-6`} stroke={c.forest} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" /><rect x={53} y={y - 2} width={19} height={4.5} rx={2.2} fill={c.steel} /></g>)}<g transform="rotate(24 92 46)"><path d="M86 16h6.5v45H86z" fill={c.yellow} /><path d="M92.5 16H99v45h-6.5z" fill={c.gold} /><path d="M86 9h13v7H86z" fill={c.red} /><path d="M86 61h13l-6.5 13z" fill={c.cream} /><path d="M90 69h5l-2.5 5z" fill={c.ink} /></g></>,
  sana: (c) => <><path d="M78 82C53 91 28 74 28 48 28 28 42 13 61 11 50 24 48 40 56 53c8 13 23 18 37 13-3 7-8 13-15 16z" fill={c.yellow} /><path d="M78 82C53 91 28 74 28 48c0-6 1-11 4-16 1 28 20 48 46 50z" fill={c.gold} /><circle cx={42} cy={38} r={4} fill={c.gold} /><circle cx={47} cy={60} r={5.5} fill={c.gold} /><circle cx={64} cy={73} r={3.5} fill={c.gold} />{star(82, 34, 13, c.white)}{star(100, 54, 7, c.cream)}{star(66, 22, 5, c.cream)}</>,
  tarifa: (c) => <>{bar(16, 64, 17, c.sky, c.blue, c.ice)}{bar(45, 49, 17, c.yellow, c.gold, c.butter)}{bar(74, 33, 17, c.green, c.forest, c.mint)}<path d="M16 48L42 32l12 4 28-23" stroke={c.white} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" fill="none" /><path d="M72 8l19-3-5 18z" fill={c.white} stroke={c.white} strokeWidth={2} strokeLinejoin="round" /></>,
}

/** Una insignia ilustrada. Sin ganar, en gris. El número va en una placa que se ensancha con el texto: nunca se escapa. */
export function BadgeArt({ id, group, mark, on, size = 96, x, y, className = '' }: { id: string; group: BadgeGroup; mark?: string; on: boolean; size?: number | string; x?: number; y?: number; className?: string }) {
  const t = on ? TONE[group] : OFF
  const w = mark ? Math.max(38, 20 + mark.length * 14.5) : 0
  return (
    <svg viewBox="0 0 120 126" width={size} height={typeof size === 'number' ? size * 1.05 : undefined} x={x} y={y} className={`badge-art ${on ? 'on' : ''} ${className}`} aria-hidden="true">
      <path d={SHAPE[group]} fill={t.deep} transform="translate(0 5)" />
      <path d={SHAPE[group]} fill={t.rim} />
      <path d={SHAPE[group]} fill={t.deep} transform="translate(8.4 8.7) scale(.86)" />
      {(ART[id] ?? ART['mejor-mes'])(on ? COLORS : GRAYS)}
      {mark && <g>
        <rect x={60 - w / 2} y={86} width={w} height={34} rx={17} fill={on ? '#ffffff' : '#f1f1ee'} />
        <rect x={60 - w / 2 + 4} y={90} width={w - 8} height={26} rx={13} fill={t.plate} />
        <text x={60} y={110.5} textAnchor="middle" fontSize={21} fontWeight={800} fill="#ffffff" fontFamily="inherit">{mark}</text>
      </g>}
    </svg>
  )
}

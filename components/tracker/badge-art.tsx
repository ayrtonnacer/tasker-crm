import type { ReactNode } from 'react'
import type { BadgeGroup } from '@/lib/badges'

// Las ilustraciones de los logros: planas, sin contornos, dos tonos por color y objetos con cara. Los colores van fijos
// (son un dibujo, no la interfaz) y como atributos, para que también salgan en la imagen que se comparte.
const C = { blue: '#486cff', navy: '#2d3a8c', sky: '#a9bcff', green: '#2bcf5a', forest: '#00a22c', violet: '#a066ff', plum: '#6a35cc', orange: '#ff8c1e', rust: '#d9620a', pink: '#ff8fd0', rose: '#e05aa8', yellow: '#ffc925', gold: '#e89a00', cream: '#fff0bf', red: '#ff5c5c', wine: '#cc3340', white: '#ffffff', ice: '#e8eeff', ink: '#2b2b33', gray: '#c9d0dc' }

/** Forma de atrás: borde claro y centro oscuro, uno por grupo. */
const TONE: Record<BadgeGroup, { rim: string; deep: string; plate: string }> = {
  plata: { rim: '#ffc925', deep: '#a86400', plate: '#8a4f00' },
  plataformas: { rim: '#7f98ff', deep: '#2d3a8c', plate: '#2d3a8c' },
  proceso: { rim: '#b98aff', deep: '#4f2a9e', plate: '#4f2a9e' },
  constancia: { rim: '#ffa04a', deep: '#a83c10', plate: '#a03608' },
  cuidarte: { rim: '#ff9aa0', deep: '#a02a4a', plate: '#9c2546' },
  crecer: { rim: '#5fe085', deep: '#07692a', plate: '#07692a' },
}
const SHAPE: Record<BadgeGroup, string> = {
  plata: 'M60 14c27 0 48 21 48 48s-21 48-48 48-48-21-48-48 21-48 48-48z',
  plataformas: 'M54 14c4-2 8-2 12 0l34 19c4 2 6 6 6 10v38c0 4-2 8-6 10l-34 19c-4 2-8 2-12 0L20 91c-4-2-6-6-6-10V43c0-4 2-8 6-10z',
  proceso: 'M51 15c5-5 13-5 18 0l38 38c5 5 5 13 0 18l-38 38c-5 5-13 5-18 0L13 71c-5-5-5-13 0-18z',
  constancia: 'M54 14c4-3 8-3 12 0 9 7 19 10 30 10 6 0 10 4 10 10v28c0 22-16 38-40 48-4 2-8 2-12 0C30 100 14 84 14 62V34c0-6 4-10 10-10 11 0 21-3 30-10z',
  cuidarte: 'M60 24c7-8 16-11 24-11 15 0 25 12 25 27 0 27-22 48-43 68-4 3-8 3-12 0C33 88 11 67 11 40c0-15 10-27 25-27 8 0 17 3 24 11z',
  crecer: 'M32 16h56c12 0 20 8 20 20v52c0 12-8 20-20 20H32c-12 0-20-8-20-20V36c0-12 8-20 20-20z',
}

type Mood = 'feliz' | 'decidido' | 'dormido' | 'guiño'
/** La cara: lo que hace que todos parezcan de la misma familia. */
function Face({ x, y, s = 1, mood = 'feliz' }: { x: number; y: number; s?: number; mood?: Mood }) {
  const eye = (cx: number) => <g key={cx}><ellipse cx={cx} cy={0} rx={4.6} ry={5.6} fill={C.white} /><ellipse cx={cx + 0.9} cy={0.8} rx={2.6} ry={3.4} fill={C.ink} /><circle cx={cx + 1.8} cy={-1} r={1} fill={C.white} /></g>
  const shut = (cx: number) => <path key={cx} d={`M${cx - 4} 0q4 4 8 0`} stroke={C.ink} strokeWidth={2.2} strokeLinecap="round" fill="none" />
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {mood === 'dormido' ? <>{shut(-7)}{shut(7)}</> : mood === 'guiño' ? <>{eye(-7)}{shut(7)}</> : <>{eye(-7)}{eye(7)}</>}
      {mood === 'decidido' && <path d="M-13 -8l9 3M13 -8l-9 3" stroke={C.ink} strokeWidth={2.6} strokeLinecap="round" />}
      {mood === 'dormido' ? <ellipse cx={0} cy={8} rx={2} ry={2.4} fill={C.ink} /> : <path d="M-5 7q5 7 10 0z" fill={C.ink} />}
    </g>
  )
}

const coin = (x: number, y: number, r: number) => <><circle cx={x} cy={y + r * 0.14} r={r} fill={C.gold} /><circle cx={x} cy={y} r={r} fill={C.yellow} /><circle cx={x} cy={y} r={r * 0.78} fill="#ffdc6b" /></>
const bar = (x: number, top: number, w: number, fill: string, side: string) => <><rect x={x} y={top} width={w} height={88 - top} rx={4} fill={fill} /><path d={`M${x + w - 5} ${top}h1a4 4 0 0 1 4 4v${80 - top}a4 4 0 0 1-4 4h-1z`} fill={side} /></>

const ART: Record<string, ReactNode> = {
  cobrado: <>{coin(33, 68, 15)}{coin(88, 66, 16)}{coin(60, 50, 31)}<path d="M41 37a24 24 0 0 1 12-9" stroke={C.white} strokeWidth={5} strokeLinecap="round" fill="none" opacity={0.8} /><Face x={60} y={48} s={1.35} /></>,
  meta: <><circle cx={58} cy={56} r={34} fill={C.wine} /><circle cx={58} cy={53} r={34} fill={C.red} /><circle cx={58} cy={53} r={25} fill={C.white} /><circle cx={58} cy={53} r={16} fill={C.red} /><Face x={58} y={51} s={1.1} mood="decidido" /><path d="M76 34l18-18" stroke={C.gold} strokeWidth={5} strokeLinecap="round" /><path d="M90 20l1-12 9-6 2 11 11 2-7 9-12 1z" fill={C.blue} /></>,
  'mejor-mes': <><path d="M32 28H20c0 18 7 27 20 28M88 28h12c0 18-7 27-20 28" stroke={C.gold} strokeWidth={7} strokeLinecap="round" fill="none" /><path d="M52 62h16v16H52z" fill={C.gold} /><rect x={40} y={76} width={40} height={11} rx={4} fill={C.plum} /><path d="M30 18h60v20c0 18-13 32-30 32S30 56 30 38z" fill={C.yellow} /><path d="M78 18h12v20c0 18-13 32-30 32 12-6 18-18 18-32z" fill={C.gold} opacity={0.55} /><rect x={26} y={13} width={68} height={10} rx={5} fill="#ffdc6b" /><Face x={59} y={41} s={1.25} /></>,
  excedente: <><path d="M92 60c9 0 12-6 8-12" stroke={C.rose} strokeWidth={4.5} strokeLinecap="round" fill="none" /><rect x={36} y={74} width={11} height={15} rx={4} fill={C.rose} /><rect x={72} y={74} width={11} height={15} rx={4} fill={C.rose} /><ellipse cx={60} cy={58} rx={35} ry={27} fill={C.pink} /><path d="M34 40l-2-16 16 8z" fill={C.rose} /><path d="M30 72c8 10 40 18 60 0-4 9-15 13-30 13s-26-4-30-13z" fill={C.rose} opacity={0.6} />{coin(66, 20, 13)}<rect x={54} y={33} width={24} height={5} rx={2.5} fill={C.wine} /><ellipse cx={46} cy={65} rx={10} ry={7} fill={C.rose} /><circle cx={43} cy={65} r={1.8} fill={C.ink} /><circle cx={49} cy={65} r={1.8} fill={C.ink} /><g transform="translate(46 50)"><ellipse cx={-7} rx={4.6} ry={5.6} fill={C.white} /><ellipse cx={8} rx={4.6} ry={5.6} fill={C.white} /><ellipse cx={-6} cy={0.6} rx={2.6} ry={3.4} fill={C.ink} /><ellipse cx={9} cy={0.6} rx={2.6} ry={3.4} fill={C.ink} /></g></>,
  'cliente-directo': <><path d="M46 32v-8c0-4 3-6 6-6h16c3 0 6 2 6 6v8" stroke={C.ink} strokeWidth={6} fill="none" /><rect x={24} y={30} width={72} height={56} rx={10} fill={C.rust} /><rect x={24} y={28} width={72} height={52} rx={10} fill={C.orange} /><path d="M24 44h72v8H24z" fill={C.rust} opacity={0.5} /><rect x={53} y={39} width={14} height={13} rx={3} fill={C.yellow} /><Face x={60} y={62} s={1.2} mood="guiño" /><path d="M92 8l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" fill={C.yellow} /></>,
  plataformas: <><rect x={18} y={54} width={40} height={34} rx={7} fill={C.forest} /><rect x={18} y={52} width={40} height={29} rx={7} fill={C.green} /><rect x={62} y={54} width={40} height={34} rx={7} fill={C.wine} /><rect x={62} y={52} width={40} height={29} rx={7} fill={C.red} /><rect x={36} y={16} width={48} height={39} rx={8} fill={C.gold} /><rect x={36} y={14} width={48} height={36} rx={8} fill={C.yellow} /><Face x={60} y={30} s={1.25} /></>,
  'sin-dependencia': <><path d="M57 58V22a36 36 0 1 0 31 54z" fill={C.forest} /><path d="M57 55V19a36 36 0 1 0 31 54z" fill={C.green} /><path d="M64 50V13a37 37 0 0 1 36 37z" fill={C.yellow} /><path d="M66 57h36c0 6-2 12-5 17z" fill={C.red} /><Face x={43} y={56} s={1.2} /></>,
  'recurrentes-3': <><path d="M27 60A34 34 0 0 1 82 27M93 48a34 34 0 0 1-55 33" stroke={C.white} strokeWidth={7} strokeLinecap="round" fill="none" /><path d="M77 13l15 16-20 5zM43 95L28 79l20-5z" fill={C.white} /><path d="M60 40c4-6 10-7 14-5 7 3 8 11 4 18-4 7-11 12-18 18-7-6-14-11-18-18-4-7-3-15 4-18 4-2 10-1 14 5z" fill={C.red} /><Face x={60} y={49} s={0.95} /></>,
  postulaciones: <><path d="M46 68c-6 9-4 17 1 22 3-3 6-6 13-6s10 3 13 6c5-5 7-13 1-22z" fill={C.orange} /><path d="M53 70c-3 6-1 10 7 16 8-6 10-10 7-16z" fill={C.yellow} /><path d="M42 48L26 66l4 12 16-8zM78 48l16 18-4 12-16-8z" fill={C.wine} /><path d="M60 4c14 10 21 24 21 40 0 11-3 20-7 28H46c-4-8-7-17-7-28C39 28 46 14 60 4z" fill={C.ice} /><path d="M60 4c14 10 21 24 21 40 0 11-3 20-7 28h-9c5-26 5-48-5-68z" fill={C.sky} /><path d="M60 4c7 5 12 11 15 18H45c3-7 8-13 15-18z" fill={C.red} /><Face x={59} y={45} s={1.3} mood="decidido" /></>,
  examenes: <><rect x={26} y={34} width={68} height={54} rx={8} fill={C.navy} /><rect x={26} y={32} width={68} height={48} rx={8} fill={C.blue} /><rect x={26} y={32} width={11} height={48} rx={5} fill={C.navy} /><Face x={66} y={58} s={1.35} /><path d="M60 6l44 17-44 17-44-17z" fill={C.ink} /><path d="M60 6l44 17-44 7-44-7z" fill="#50505c" /><path d="M97 24v18" stroke={C.yellow} strokeWidth={4} strokeLinecap="round" /><circle cx={97} cy={46} r={5} fill={C.yellow} /></>,
  seguimientos: <><path d="M56 22h36c7 0 12 5 12 12v17c0 7-5 12-12 12v12L79 63H56z" fill={C.green} /><path d="M26 34h44c8 0 13 5 13 13v17c0 8-5 13-13 13H47L32 90V77h-6c-8 0-13-5-13-13V47c0-8 5-13 13-13z" fill={C.gray} /><path d="M26 31h44c8 0 13 5 13 13v17c0 8-5 13-13 13H47L32 87V74h-6c-8 0-13-5-13-13V44c0-8 5-13 13-13z" fill={C.white} /><Face x={48} y={49} s={1.35} /></>,
  arranques: <><path d="M12 86l31-52c3-5 8-5 11 0l31 52z" fill={C.navy} /><path d="M34 86l28-58c3-6 9-6 12 0l32 58z" fill={C.blue} /><path d="M68 23c3 0 5 2 6 5l9 17-8 5-7-6-7 6-8-4 9-18c1-3 3-5 6-5z" fill={C.white} /><path d="M68 25V4" stroke={C.cream} strokeWidth={4} strokeLinecap="round" /><path d="M69 3l22 7-22 8z" fill={C.red} /><Face x={69} y={63} s={1.3} mood="decidido" /></>,
  racha: <><path d="M62 6c4 16 27 25 27 50 0 18-13 32-29 32S31 75 31 57c0-11 5-18 11-24 1 6 4 9 8 10-2-14 2-28 12-37z" fill={C.orange} /><path d="M62 6c4 16 27 25 27 50 0 18-13 32-29 32 13-8 18-18 17-31-1-20-18-28-15-51z" fill={C.red} opacity={0.65} /><path d="M61 42c3 9 16 14 16 28 0 10-7 17-17 17s-17-7-17-17c0-8 4-13 8-17 1 4 3 5 5 6-1-7 1-12 5-17z" fill={C.yellow} /><Face x={60} y={66} s={1.2} mood="decidido" /></>,
  'revisiones-4': <><rect x={26} y={18} width={60} height={72} rx={9} fill={C.rust} /><rect x={26} y={16} width={60} height={68} rx={9} fill="#c98a4b" /><rect x={33} y={25} width={46} height={53} rx={4} fill={C.white} /><rect x={43} y={10} width={26} height={13} rx={5} fill={C.gray} /><Face x={56} y={40} s={1.15} /><path d="M39 60l3 3 6-6" stroke={C.forest} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" /><rect x={53} y={58} width={20} height={5} rx={2.5} fill={C.gray} /><g transform="rotate(20 90 46)"><rect x={84} y={16} width={13} height={45} rx={3} fill={C.yellow} /><rect x={84} y={12} width={13} height={9} rx={3} fill={C.pink} /><path d="M84 60h13l-6.5 14z" fill={C.cream} /></g></>,
  sana: <><path d="M76 82C52 90 28 74 28 48 28 28 42 14 60 12 50 24 48 40 56 53c8 13 22 17 35 13-3 7-8 13-15 16z" fill={C.yellow} /><path d="M76 82C52 90 28 74 28 48c0-6 1-11 4-16 1 28 20 46 50 46z" fill={C.gold} opacity={0.6} /><Face x={43} y={52} s={0.9} mood="dormido" /><path d="M72 20h15L73 36h16M92 39h10l-9 11h11" stroke={C.white} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" /><circle cx={98} cy={22} r={3} fill={C.cream} /><circle cx={24} cy={24} r={3} fill={C.cream} /></>,
  tarifa: <>{bar(20, 62, 22, C.sky, C.blue)}{bar(46, 46, 24, C.yellow, C.gold)}{bar(74, 28, 27, C.white, C.gray)}<Face x={86} y={47} s={1} /><path d="M18 46C34 44 46 34 60 16" stroke={C.red} strokeWidth={7} strokeLinecap="round" fill="none" /><path d="M46 11l22-5-2 23z" fill={C.red} /></>,
}

/** Un logro ilustrado. Sin ganar, en gris. El número va en una placa que se ensancha con el texto: nunca se escapa. */
export function BadgeArt({ id, group, mark, on, size = 96, x, y, className = '' }: { id: string; group: BadgeGroup; mark?: string; on: boolean; size?: number | string; x?: number; y?: number; className?: string }) {
  const t = on ? TONE[group] : { rim: '#dcdcd8', deep: '#a9a9a4', plate: '#8b8b86' }
  const w = mark ? Math.max(38, 20 + mark.length * 14.5) : 0
  return (
    <svg viewBox="0 0 120 126" width={size} height={typeof size === 'number' ? size * 1.05 : undefined} x={x} y={y} className={`badge-art ${on ? 'on' : ''} ${className}`} aria-hidden="true">
      <path d={SHAPE[group]} fill={t.deep} transform="translate(0 5)" />
      <path d={SHAPE[group]} fill={t.rim} />
      <path d={SHAPE[group]} fill={t.deep} transform="translate(8.4 8.7) scale(.86)" />
      <g className="badge-art-toy" style={on ? undefined : { filter: 'grayscale(1) contrast(.45) brightness(1.3)' }}>{ART[id] ?? ART['mejor-mes']}</g>
      {mark && <g>
        <rect x={60 - w / 2} y={86} width={w} height={34} rx={17} fill={on ? '#ffffff' : '#f1f1ee'} />
        <rect x={60 - w / 2 + 4} y={90} width={w - 8} height={26} rx={13} fill={t.plate} />
        <text x={60} y={110.5} textAnchor="middle" fontSize={21} fontWeight={800} fill="#ffffff" fontFamily="inherit">{mark}</text>
      </g>}
    </svg>
  )
}

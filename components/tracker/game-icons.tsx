import { Banknote, CalendarCheck, Flame, GraduationCap, HeartPulse, Layers, Send, Target, TrendingUp, Trophy, Wallet, type LucideIcon } from 'lucide-react'
import type { BadgeGroup, BadgeIcon } from '@/lib/badges'

// Íconos del juego en el mismo estilo que la llama de la racha: trazo redondeado de 2 px y relleno de color
// (nada de pixel art). Los colores salen de las variables del tema (ver .gi-* en globals.css).
// Todos tienen vida: la moneda gira, la gema destella, el protector respira y el logro brilla (se apagan con
// prefers-reduced-motion).
type Props = { size?: number; className?: string; spin?: boolean; /** Animación de reposo (destello, respiración). */ idle?: boolean }

const cls = (kind: string, p: Props) => `gi gi-${kind}${p.spin ? ' gi-spin' : ''}${p.idle ? ' gi-idle' : ''}${p.className ? ` ${p.className}` : ''}`
const DOLLAR = 'M14.6 9.4c-.5-.7-1.5-1.1-2.6-1.1-1.5 0-2.6.8-2.6 1.8s1.1 1.5 2.6 1.8 2.6.8 2.6 1.8-1.1 1.9-2.6 1.9c-1.1 0-2.1-.4-2.6-1.1M12 6.8v10.4'

/** Moneda: 1 moneda = 1 dólar cobrado. `spin` la hace girar sobre su eje; `idle` le da una vuelta cada tanto. */
export function CoinIcon({ size = 20, ...p }: Props) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={cls('coin', p)} aria-hidden="true">
      <circle cx="12" cy="12" r="10" className="gi-fill" />
      <path d={DOLLAR} className="gi-line" />
    </svg>
  )
}

/** Bolsa de dinero: los hitos de la barra del mes y el total de monedas. */
export function BagIcon({ size = 20, ...p }: Props) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={cls('bag', p)} aria-hidden="true">
      <path d="M8.6 2.6h6.8l-2 3.8h-2.8z" className="gi-fill" />
      <path d="M10.4 6.4C6.4 8.2 3.8 12 3.8 15.6c0 3.4 2.5 5.8 6 5.8h4.4c3.5 0 6-2.4 6-5.8 0-3.6-2.6-7.4-6.6-9.2z" className="gi-fill" />
      <path d="M14.2 12c-.4-.5-1.2-.8-2.1-.8-1.2 0-2.1.6-2.1 1.4s.9 1.2 2.1 1.4 2.1.6 2.1 1.4-.9 1.5-2.1 1.5c-.9 0-1.7-.3-2.1-.8M12.1 10v8" className="gi-line" />
    </svg>
  )
}

/** Gema: la moneda blanda de los buenos hábitos. Con `idle` destella cada tanto. */
export function GemIcon({ size = 20, ...p }: Props) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={cls('gem', p)} aria-hidden="true">
      <path d="M6 3h12l4 6-10 12L2 9z" className="gi-fill" />
      <path d="M11 3 8 9l4 12 4-12-3-6M2 9h20" className="gi-line" />
      <path d="M19.6 0.6l.7 1.7 1.7.7-1.7.7-.7 1.7-.7-1.7-1.7-.7 1.7-.7z" className="gi-glint" />
    </svg>
  )
}

/** Escudo: el protector de racha. Con `idle` respira. */
export function ShieldIcon({ size = 20, ...p }: Props) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={cls('shield', p)} aria-hidden="true">
      <path d="M12 2.6l7.6 2.8v6c0 4.9-3.2 8.4-7.6 9.9-4.4-1.5-7.6-5-7.6-9.9v-6z" className="gi-fill" />
      <path d="M8.5 12.2l2.5 2.5 4.6-5" className="gi-line" />
    </svg>
  )
}

/** Llama de la racha, con el mismo trazo que el resto. `lit` = ya registraste hoy (tiembla como fuego). */
export function FlameIcon({ size = 20, lit, className }: { size?: number; lit?: boolean; className?: string }) {
  return <Flame width={size} height={size} className={`gi gi-flame${lit ? ' lit' : ''}${className ? ` ${className}` : ''}`} aria-hidden="true" />
}

const BADGE_ICONS: Record<BadgeIcon, LucideIcon> = {
  wallet: Wallet, banknote: Banknote, target: Target, send: Send, graduation: GraduationCap, layers: Layers,
  flame: Flame, calendar: CalendarCheck, heart: HeartPulse, trend: TrendingUp, trophy: Trophy,
}

/** El dibujo de un logro (se dibuja con el color del texto del contenedor). */
export function BadgeGlyph({ icon, size = 26 }: { icon: BadgeIcon; size?: number }) {
  const Icon = BADGE_ICONS[icon] ?? Trophy
  return <Icon width={size} height={size} strokeWidth={2.2} aria-hidden="true" />
}

/** Cofre de la semana: cerrado, con la gema en el cierre. */
export function ChestIcon({ size = 24, ...p }: Props) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={cls('chest', p)} aria-hidden="true">
      <path d="M3 11V9a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v2z" className="gi-fill gi-lid" />
      <path d="M3 11h18v8a1.6 1.6 0 0 1-1.6 1.6H4.6A1.6 1.6 0 0 1 3 19z" className="gi-fill" />
      <path d="M7 4.2v16.2M17 4.2v16.2" className="gi-line" />
      <path d="M12 8.6l2.8 3-2.8 3.6-2.8-3.6z" className="gi-lock" />
    </svg>
  )
}

// Una forma por grupo, para reconocer de qué es la medalla sin leer.
const SHAPES: Record<BadgeGroup, string> = {
  plata: 'M50 6c24 0 44 20 44 44S74 94 50 94 6 74 6 50 26 6 50 6z',
  plataformas: 'M50 5l36 20c3 2 4 4 4 7v36c0 3-1 5-4 7L50 95 14 75c-3-2-4-4-4-7V32c0-3 1-5 4-7z',
  proceso: 'M50 5c4 0 7 2 9 5l32 32c5 5 5 11 0 16L58 91c-5 5-11 5-16 0L9 58c-5-5-5-11 0-16l32-32c2-3 5-5 9-5z',
  constancia: 'M50 4c5 9 14 12 24 12h10c5 0 8 3 8 8v22c0 24-16 41-42 50C24 87 8 70 8 46V24c0-5 3-8 8-8h10c10 0 19-3 24-12z',
  cuidarte: 'M50 93C24 76 6 58 6 36 6 19 18 8 31 8c8 0 15 4 19 10 4-6 11-10 19-10 13 0 25 11 25 28 0 22-18 40-44 57z',
  crecer: 'M43 10c3-6 11-6 14 0l37 68c3 7-1 14-8 14H14c-7 0-11-7-8-14z',
}

/** Medalla de un logro: forma y color por grupo, el dibujo adentro y el número del nivel abajo. Apagada si todavía no la ganaste. */
export function MedalIcon({ group, icon, mark, on, size = 88 }: { group: BadgeGroup; icon: BadgeIcon; mark?: string; on: boolean; size?: number }) {
  const Icon = BADGE_ICONS[icon] ?? Trophy
  return (
    <span className={`medal medal-${group} ${on ? 'on' : ''}`} style={{ width: size }} aria-hidden="true">
      <svg viewBox="-3 -3 106 110" width={size}>
        <path d={SHAPES[group]} className="medal-edge" transform="translate(0 6)" />
        <path d={SHAPES[group]} className="medal-face" />
        <path d={SHAPES[group]} className="medal-inner" transform="translate(11 11) scale(.78)" />
        <Icon x={31} y={group === 'crecer' ? 40 : 25} width={38} height={38} strokeWidth={2.3} className="medal-glyph" />
        {mark && <text x="50" y="92" textAnchor="middle" className="medal-mark" style={{ fontSize: mark.length > 4 ? 23 : 30 }}>{mark}</text>}
      </svg>
    </span>
  )
}

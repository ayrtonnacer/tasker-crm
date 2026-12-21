import { Banknote, CalendarCheck, Flame, GraduationCap, HeartPulse, Layers, Send, Target, TrendingUp, Trophy, Wallet, type LucideIcon } from 'lucide-react'
import type { BadgeIcon } from '@/lib/badges'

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

/** Oso: la mascota que acompaña a las monedas. `idle` le hace mover la cabeza cada tanto. */
export function BearIcon({ size = 20, ...p }: Props) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={cls('bear', p)} aria-hidden="true">
      <circle cx="5.6" cy="5.8" r="2.9" className="gi-fill" />
      <circle cx="18.4" cy="5.8" r="2.9" className="gi-fill" />
      <circle cx="12" cy="13" r="9" className="gi-fill" />
      <circle cx="5.6" cy="5.8" r="1.2" className="gi-nose" />
      <circle cx="18.4" cy="5.8" r="1.2" className="gi-nose" />
      <ellipse cx="12" cy="16.2" rx="3.3" ry="2.6" className="gi-muzzle" />
      <ellipse cx="12" cy="15.2" rx="1.3" ry=".9" className="gi-nose" />
      <circle cx="8.7" cy="11.2" r=".9" className="gi-nose" />
      <circle cx="15.3" cy="11.2" r=".9" className="gi-nose" />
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

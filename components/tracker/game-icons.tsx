import { Gem, Star } from 'lucide-react'

// Íconos del juego en el mismo estilo que la llama de la racha: trazo redondeado de 2 px y relleno de color
// (nada de pixel art). Los colores salen de las variables del tema (ver .gi-* en globals.css).
type Props = { size?: number; className?: string; spin?: boolean }

const cls = (kind: string, className = '', spin = false) => `gi gi-${kind}${spin ? ' gi-spin' : ''}${className ? ` ${className}` : ''}`
const DOLLAR = 'M14.6 9.4c-.5-.7-1.5-1.1-2.6-1.1-1.5 0-2.6.8-2.6 1.8s1.1 1.5 2.6 1.8 2.6.8 2.6 1.8-1.1 1.9-2.6 1.9c-1.1 0-2.1-.4-2.6-1.1M12 6.8v10.4'

/** Moneda: 1 moneda = 1 dólar ganado. `spin` la hace girar sobre su eje. */
export function CoinIcon({ size = 20, className, spin }: Props) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={cls('coin', className, spin)} aria-hidden="true">
      <circle cx="12" cy="12" r="10" className="gi-fill" />
      <path d={DOLLAR} className="gi-line" />
    </svg>
  )
}

/** Bolsa de dinero: los hitos de la barra del mes y el total de monedas. */
export function BagIcon({ size = 20, className }: Props) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={cls('bag', className)} aria-hidden="true">
      <path d="M8.6 2.6h6.8l-2 3.8h-2.8z" className="gi-fill" />
      <path d="M10.4 6.4C6.4 8.2 3.8 12 3.8 15.6c0 3.4 2.5 5.8 6 5.8h4.4c3.5 0 6-2.4 6-5.8 0-3.6-2.6-7.4-6.6-9.2z" className="gi-fill" />
      <path d="M14.2 12c-.4-.5-1.2-.8-2.1-.8-1.2 0-2.1.6-2.1 1.4s.9 1.2 2.1 1.4 2.1.6 2.1 1.4-.9 1.5-2.1 1.5c-.9 0-1.7-.3-2.1-.8M12.1 10v8" className="gi-line" />
    </svg>
  )
}

/** Gema: protector de racha. */
export function GemIcon({ size = 20, className }: Props) {
  return <Gem width={size} height={size} className={cls('gem', className)} aria-hidden="true" />
}

/** Estrella: una por misión reclamada. */
export function StarIcon({ size = 20, className }: Props) {
  return <Star width={size} height={size} className={cls('star', className)} aria-hidden="true" />
}

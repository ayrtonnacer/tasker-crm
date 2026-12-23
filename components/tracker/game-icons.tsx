import type { ReactNode } from 'react'

// Íconos del juego y del menú: planos y sin contorno, dos o tres tonos por color, como las ilustraciones de los logros
// (components/tracker/badge-art.tsx). Tienen vida: la moneda gira, la gema destella, el cofre salta y se abre
// (se apagan con prefers-reduced-motion).
type Props = { size?: number; className?: string; spin?: boolean; /** Animación de reposo. */ idle?: boolean }

const cls = (kind: string, p: Props) => `gi gi-${kind}${p.spin ? ' gi-spin' : ''}${p.idle ? ' gi-idle' : ''}${p.className ? ` ${p.className}` : ''}`

/** Moneda: 1 moneda = 1 dólar cobrado. `spin` la hace girar sobre su eje; `idle` le da una vuelta cada tanto. */
export function CoinIcon({ size = 20, ...p }: Props) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={cls('coin', p)} aria-hidden="true">
      <circle cx="12" cy="12.8" r="10.7" fill="#e08a00" /><circle cx="12" cy="11.6" r="10.7" fill="#ffc925" /><circle cx="12" cy="11.6" r="7.9" fill="#ffb000" />
      <path d="M14.8 9.300c-.5-.9-1.5-1.3-2.8-1.3-1.6 0-2.8.7-2.8 1.8 0 2.5 5.7 1.2 5.7 3.7 0 1.2-1.2 1.9-2.9 1.9-1.3 0-2.4-.5-2.9-1.400M12 6.500v10.2" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      <path d="M4.7 8.200a8.6 8.6 0 0 1 3.7-4" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" opacity=".85" />
    </svg>
  )
}

/** Bolsa de dinero: los hitos de la barra del mes. */
export function BagIcon({ size = 20, ...p }: Props) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={cls('bag', p)} aria-hidden="true">
      <path d="M7.8 1.800c2.8 1 5.6 1 8.4 0l-2.2 5h-4z" fill="#e08a00" />
      <path d="M9.8 6.200h4.400c4.2 2 7 5.9 7 9.8 0 4-2.8 6.4-6.6 6.400H9.400C5.6 22.4 2.8 20 2.8 16c0-3.9 2.8-7.8 7-9.800z" fill="#ffc925" />
      <path d="M2.9 17.200c.5 3.3 3.1 5.2 6.5 5.200h5.200c3.4 0 6-1.9 6.5-5.2-2 2-4.3 2.7-6.5 2.700H9.400c-2.2 0-4.5-.7-6.5-2.700z" fill="#e08a00" />
      <rect x="8.6" y="5.4" width="6.8" height="2.4" rx="1.2" fill="#a86400" />
      <path d="M14 11.700c-.4-.7-1.1-1-2-1-1.2 0-2.1.5-2.1 1.4 0 1.9 4.2.9 4.2 2.8 0 .9-.9 1.5-2.1 1.5-1 0-1.8-.4-2.2-1.100M12 9.500v8.1" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}

/** Gema: la moneda blanda. Con `idle` destella cada tanto. */
export function GemIcon({ size = 20, ...p }: Props) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={cls('gem', p)} aria-hidden="true">
      <path d="M6.5 3h11c.6 0 1.1.3 1.5.8l3.5 5c.5.7.4 1.5-.1 2.100L13.5 21c-.8.9-2.2.9-3 0L1.6 10.900c-.5-.6-.6-1.4-.1-2.100l3.5-5c.4-.5.9-.8 1.5-.8z" className="gem-a" />
      <path d="M7.7 9.400h8.600L12 21.700c-.6 0-1.1-.2-1.5-.7z" className="gem-b" /><path d="M16.3 9.400h6.500c0 .5-.1 1-.4 1.500L13.5 21c-.4.5-.9.7-1.5.7z" className="gem-c" />
      <path d="M8.9 3h6.200l1.2 6.400H7.700z" className="gem-d" />
      <path d="M19.6.6l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8z" className="gi-glint" />
    </svg>
  )
}

/** Escudo: el protector de racha. Con `idle` respira. */
export function ShieldIcon({ size = 20, ...p }: Props) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={cls('shield', p)} aria-hidden="true">
      <path d="M12 1.800c2.5 1.8 5.2 2.6 8 2.7.6 0 1 .5 1 1v5.700c0 5.3-3.3 9.2-8.3 11.1-.5.2-1 .2-1.4 0C6.3 20.4 3 16.5 3 11.200V5.500c0-.5.4-1 1-1 2.8-.1 5.5-.9 8-2.700z" fill="#5fa8ff" />
      <path d="M12 1.800c2.5 1.8 5.2 2.6 8 2.7.6 0 1 .5 1 1v5.700c0 5.3-3.3 9.2-8.3 11.1-.2.1-.5.1-.7.100z" fill="#2f7bea" />
      <path d="M8 12.100l2.9 2.9 5.2-5.8" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** Llama de la racha. `lit` = ya registraste hoy (tiembla como fuego); si no, apagada en gris. */
export function FlameIcon({ size = 20, lit, className }: { size?: number; lit?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={`gi gi-flame${lit ? ' lit' : ''}${className ? ` ${className}` : ''}`} aria-hidden="true">
      <path d="M12.3 1.200c.7-.5 1.5-.3 1.9.4 1.1 2.5 6.6 5.6 6.6 12 0 5-3.9 8.9-8.8 8.900s-8.8-3.9-8.8-8.900c0-3 1.2-5.3 2.8-7 .5-.5 1.3-.3 1.5.3.3.9.7 1.5 1.4 1.9.3-3 1.3-5.8 3.4-7.600z" className="flame-a" />
      <path d="M11.9 11c.3-.3.8-.3 1.1.1 1 1.3 3.4 2.5 3.4 5.3 0 2.5-1.9 4.4-4.4 4.400s-4.4-1.9-4.4-4.400c0-2.6 2.7-3.7 4.3-5.400z" className="flame-b" />
    </svg>
  )
}

/** Cofre. `open` = abierto y vacío; `off` = todavía cerrado, en gris; `opening` = la animación de abrirse. */
export function ChestIcon({ size = 24, open, off, opening, ...p }: Props & { open?: boolean; off?: boolean; opening?: boolean }) {
  return (
    <svg viewBox="0 0 48 44" width={size} height={size * 0.92} className={`${cls('chest', p)}${off ? ' off' : ''}${opening ? ' opening' : ''}`} aria-hidden="true">
      {(open || opening) && <g className="chest-inside"><rect x="6" y="15" width="36" height="10" fill="#7a3d00" />{[[13, 17], [35, 17], [24, 14]].map(([x, y]) => <g key={x} transform={`translate(${x} ${y})`}><path d="M-5-6H5l4 5L0 9l-9-10z" fill="#486cff" /><path d="M-5-6H5l-2 5h-6z" fill="#b9c8ff" /><path d="M-3-1h6L0 9z" fill="#2c48cf" /></g>)}</g>}
      <g className={open ? 'chest-lid-up' : 'chest-lid'}>
        <path d="M5 20v-6C5 7 10 3 16 3h16c6 0 11 4 11 11v6z" fill="#ff8c1e" /><path d="M13 4c1-.6 2-1 3-1h16c1 0 2 .4 3 1l-1.5 16h-19z" fill="#ffa84d" />
        <path d="M5 14C5 7 10 3 16 3l-2.5 17H5zM43 14c0-7-5-11-11-11l2.5 17H43z" fill="#ffc925" /><rect x="3" y="17" width="42" height="6" rx="2" fill="#ffdc6b" />
      </g>
      <path d="M5 23h38v14a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z" fill="#d9620a" /><path d="M5 23h9v18H9a4 4 0 0 1-4-4zM34 23h9v14a4 4 0 0 1-4 4h-5z" fill="#ffc925" /><path d="M5 34h9v7H9a4 4 0 0 1-4-4zM34 34h9v3a4 4 0 0 1-4 4h-5z" fill="#e89a00" />
      {!open && <g className="chest-lock"><path d="M18 18h12v8c0 3-3 5-6 6-3-1-6-3-6-6z" fill="#ffc925" /><path d="M24 20.500l3.6 3.600L24 28.500l-3.6-4.400z" fill="#486cff" /></g>}
    </svg>
  )
}

// ---- menú ----

const NAV_ART: Record<string, ReactNode> = {
  Inicio: <><path d="M7 14h18v12a2.5 2.5 0 0 1-2.5 2.500h-13A2.5 2.5 0 0 1 7 26z" fill="#ffc925" /><path d="M7 14h18v4H7z" fill="#e89a00" /><path d="M14.3 3.700a2.6 2.6 0 0 1 3.4 0l11 9.500c1.7 1.5.7 4-1.4 4H4.700c-2.1 0-3.1-2.5-1.4-4z" fill="#ff5c5c" /><path d="M13 28.500V23a3 3 0 0 1 6 0v5.500z" fill="#a83c10" /></>,
  Tareas: <><rect x="5" y="5" width="22" height="24" rx="4" fill="#486cff" /><rect x="8.5" y="9" width="15" height="16.5" rx="1.5" fill="#fff" /><rect x="11" y="2.5" width="10" height="6" rx="2.5" fill="#2d3a8c" /><path d="M11.5 17.500l3.2 3.2 6-6.5" fill="none" stroke="#2bcf5a" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" /></>,
  Finanzas: <><path d="M5 9.500C5 7.6 6.3 6.3 8 6l13-2.500c1.7-.3 3 .8 3 2.500v4z" fill="#6a35cc" /><rect x="3" y="8.5" width="26" height="19.5" rx="4.5" fill="#a066ff" /><path d="M3 22h26v1.500a4.5 4.5 0 0 1-4.5 4.500h-17A4.5 4.5 0 0 1 3 23.500z" fill="#8a4dff" /><path d="M21.5 14H29v8.500h-7.500a4.250 4.250 0 0 1 0-8.500z" fill="#ffc925" /><circle cx="22" cy="18.2" r="1.7" fill="#a86400" /></>,
  Wiki: <><path d="M3 8.500C3 7 4 6 5.5 6 10 6 13.5 7 16 9.5 18.5 7 22 6 26.5 6 28 6 29 7 29 8.500V24c0 1.5-1 2.5-2.5 2.5-4 0-7.5.6-10.5 2.5-3-1.9-6.5-2.5-10.5-2.500C4 26.5 3 25.5 3 24z" fill="#00a22c" /><path d="M6 8.500c4 0 7.5 1 10 3.200V26C13 24.2 9.5 23.5 6 23.500z" fill="#fff" /><path d="M26 8.500c-4 0-7.5 1-10 3.200V26c3-1.8 6.5-2.5 10-2.500z" fill="#d9f7e2" /><path d="M9 13.500c1.5.2 2.8.6 4 1.200M9 17.500c1.5.2 2.8.6 4 1.200M23 13.500c-1.5.2-2.8.6-4 1.2" stroke="#2bcf5a" strokeWidth="1.8" strokeLinecap="round" fill="none" /></>,
}

/** El ícono de una sección, a color como en Duolingo. */
export function NavIcon({ id, size = 28 }: { id: string; size?: number }) {
  return <svg viewBox="0 0 32 32" width={size} height={size} className="nav-art" aria-hidden="true">{NAV_ART[id]}</svg>
}

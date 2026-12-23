import type { CSSProperties, ReactNode } from 'react'
import { grayPalette } from '@/lib/color'

// Íconos del juego y del menú: planos y sin contorno, dos o tres tonos por color, como las ilustraciones de las insignias
// (components/tracker/badge-art.tsx). Sin caras ni personajes. Tienen vida: la moneda gira con su canto, la gema destella,
// el cofre salta y se abre (se apagan con prefers-reduced-motion). Lo apagado usa una paleta gris, nunca `filter`.
type Props = { size?: number; className?: string; spin?: boolean; /** Animación de reposo. */ idle?: boolean }

const cls = (kind: string, p: Props) => `gi gi-${kind}${p.spin ? ' gi-spin' : ''}${p.idle ? ' gi-idle' : ''}${p.className ? ` ${p.className}` : ''}`

const COIN = { edge: '#c97a00', rim: '#ffc925', light: '#ffe27a', field: '#ffb400', deep: '#d98a00', mark: '#fff3c4' }
const COIN_OFF = grayPalette(COIN)
type CoinColors = typeof COIN

/** Una cara de la moneda: borde en relieve, campo hundido y el signo grabado. Ocupa un círculo de radio 12. */
function CoinFace({ c }: { c: CoinColors }) {
  const sign = 'M15 8.7c-.6-1-1.6-1.5-3-1.5-1.8 0-3.1.8-3.1 2.1 0 2.9 6.3 1.4 6.3 4.3 0 1.4-1.3 2.2-3.2 2.2-1.5 0-2.7-.6-3.2-1.6M12 5.6v12.5'
  return (
    <>
      <circle cx="12" cy="12" r="12" fill={c.rim} /><path d="M12 0a12 12 0 0 0-12 12h2.3A9.7 9.7 0 0 1 12 2.3z" fill={c.light} />
      <circle cx="12" cy="12" r="9.3" fill={c.deep} /><circle cx="12" cy="12.5" r="8.8" fill={c.field} />
      <g fill="none" strokeWidth="2" strokeLinecap="round"><path d={sign} stroke={c.deep} transform="translate(.6 .8)" /><path d={sign} stroke={c.mark} /></g>
    </>
  )
}

/**
 * Moneda: 1 moneda = 1 dólar cobrado. `spin` la hace girar e `idle` le da una vuelta cada tanto: ahí es un cuerpo de
 * verdad (dos caras y el canto, armado con discos apilados). Quieta es un dibujo con el canto abajo; `flat` gira ese
 * dibujo, para cuando hay muchas a la vez. `ghost` = todavía no la cobraste.
 */
export function CoinIcon({ size = 20, flat, ghost, ...p }: Props & { flat?: boolean; ghost?: boolean }) {
  if (flat || !(p.spin || p.idle)) {
    const c = ghost ? COIN_OFF : COIN
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={cls('coin', p)} aria-hidden="true">
        <circle cx="12" cy="12.9" r="11" fill={c.edge} /><g transform="translate(1 .1) scale(.9167)"><CoinFace c={c} /></g>
      </svg>
    )
  }
  const depth = Math.max(3, Math.round(size * 0.15))
  const discs = Math.max(2, Math.ceil(depth / 1.3))
  return (
    <span className={cls('coin3d', p)} style={{ width: size, height: size, ['--depth' as string]: `${depth}px` } as CSSProperties} aria-hidden="true">
      <span className="coin-body">
        {Array.from({ length: discs }, (_, i) => <i key={i} className="coin-disc" style={{ transform: `translateZ(${((i + 0.5) / discs - 0.5) * depth}px)` }} />)}
        <i className="coin-edge" />
        <svg viewBox="0 0 24 24" className="coin-side"><CoinFace c={COIN} /></svg>
        <svg viewBox="0 0 24 24" className="coin-side coin-back"><CoinFace c={COIN} /></svg>
      </span>
    </span>
  )
}

/** Gema: la moneda blanda. Con `idle` destella cada tanto. */
export function GemIcon({ size = 20, ...p }: Props) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={cls('gem', p)} aria-hidden="true">
      <path d="M6.5 3h11c.6 0 1.1.3 1.5.8l3.5 5c.5.7.4 1.5-.1 2.1L13.5 21c-.8.9-2.2.9-3 0L1.6 10.9c-.5-.6-.6-1.4-.1-2.1l3.5-5c.4-.5.9-.8 1.5-.8z" className="gem-a" />
      <path d="M7.7 9.4h8.6L12 21.7c-.6 0-1.1-.2-1.5-.7z" className="gem-b" /><path d="M16.3 9.4h6.5c0 .5-.1 1-.4 1.5L13.5 21c-.4.5-.9.7-1.5.7z" className="gem-c" />
      <path d="M8.9 3h6.2l1.2 6.4H7.7z" className="gem-d" />
      <path d="M19.6.6l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8z" className="gi-glint" />
    </svg>
  )
}

/** Escudo: el protector de racha. Con `idle` respira. */
export function ShieldIcon({ size = 20, off, ...p }: Props & { off?: boolean }) {
  const [light, dark] = off ? ['#d5d7da', '#bcbfc4'] : ['#5fa8ff', '#2f7bea']
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={cls('shield', p)} aria-hidden="true">
      <path d="M12 1.8c2.5 1.8 5.2 2.6 8 2.7.6 0 1 .5 1 1v5.7c0 5.3-3.3 9.2-8.3 11.1-.5.2-1 .2-1.4 0C6.3 20.4 3 16.5 3 11.2V5.5c0-.5.4-1 1-1 2.8-.1 5.5-.9 8-2.7z" fill="#5fa8ff" />
      <path d="M12 1.8c2.5 1.8 5.2 2.6 8 2.7.6 0 1 .5 1 1v5.7c0 5.3-3.3 9.2-8.3 11.1-.2.1-.5.1-.7.1z" fill={dark} />
      <path d="M8 12.1l2.9 2.9 5.2-5.8" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** Llama de la racha. `lit` = ya registraste hoy (tiembla como fuego); si no, apagada en gris. */
export function FlameIcon({ size = 20, lit, className }: { size?: number; lit?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={`gi gi-flame${lit ? ' lit' : ''}${className ? ` ${className}` : ''}`} aria-hidden="true">
      <path d="M12.3 1.2c.7-.5 1.5-.3 1.9.4 1.1 2.5 6.6 5.6 6.6 12 0 5-3.9 8.9-8.8 8.9s-8.8-3.9-8.8-8.9c0-3 1.2-5.3 2.8-7 .5-.5 1.3-.3 1.5.3.3.9.7 1.5 1.4 1.9.3-3 1.3-5.8 3.4-7.6z" className="flame-a" />
      <path d="M11.9 11c.3-.3.8-.3 1.1.1 1 1.3 3.4 2.5 3.4 5.3 0 2.5-1.9 4.4-4.4 4.4s-4.4-1.9-4.4-4.4c0-2.6 2.7-3.7 4.3-5.4z" className="flame-b" />
    </svg>
  )
}

const CHEST = { lid: '#ff8c1e', lidLight: '#ffa84d', metal: '#ffc925', metalLight: '#ffdc6b', metalDark: '#e89a00', wood: '#d9620a', gem: '#486cff', inside: '#7a3d00' }
const CHEST_OFF = grayPalette(CHEST)

/** Cofre. `open` = abierto y vacío; `off` = todavía cerrado, en gris; `opening` = la animación de abrirse. */
export function ChestIcon({ size = 24, open, off, opening, ...p }: Props & { open?: boolean; off?: boolean; opening?: boolean }) {
  const c = off ? CHEST_OFF : CHEST
  return (
    <svg viewBox="0 0 48 44" width={size} height={size * 0.92} className={`${cls('chest', p)}${opening ? ' opening' : ''}`} aria-hidden="true">
      {(open || opening) && <g className="chest-inside"><rect x="6" y="15" width="36" height="10" fill={c.inside} />{[[13, 17], [35, 17], [24, 14]].map(([x, y]) => <g key={x} transform={`translate(${x} ${y})`}><path d="M-5-6H5l4 5L0 9l-9-10z" fill="#486cff" /><path d="M-5-6H5l-2 5h-6z" fill="#b9c8ff" /><path d="M-3-1h6L0 9z" fill="#2c48cf" /></g>)}</g>}
      <g className={open ? 'chest-lid-up' : 'chest-lid'}>
        <path d="M5 20v-6C5 7 10 3 16 3h16c6 0 11 4 11 11v6z" fill={c.lid} /><path d="M13 4c1-.6 2-1 3-1h16c1 0 2 .4 3 1l-1.5 16h-19z" fill={c.lidLight} />
        <path d="M5 14C5 7 10 3 16 3l-2.5 17H5zM43 14c0-7-5-11-11-11l2.5 17H43z" fill={c.metal} /><rect x="3" y="17" width="42" height="6" rx="2" fill={c.metalLight} />
      </g>
      <path d="M5 23h38v14a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z" fill={c.wood} /><path d="M5 23h9v18H9a4 4 0 0 1-4-4zM34 23h9v14a4 4 0 0 1-4 4h-5z" fill={c.metal} /><path d="M5 34h9v7H9a4 4 0 0 1-4-4zM34 34h9v3a4 4 0 0 1-4 4h-5z" fill={c.metalDark} />
      {!open && <g className="chest-lock"><path d="M18 18h12v8c0 3-3 5-6 6-3-1-6-3-6-6z" fill={c.metal} /><path d="M24 20.5l3.6 3.6L24 28.5l-3.6-4.4z" fill={c.gem} /></g>}
    </svg>
  )
}

// ---- menú ----

const NAV_ART: Record<string, ReactNode> = {
  Inicio: <><path d="M7 14h18v12a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 7 26z" fill="#ffc925" /><path d="M7 14h18v4H7z" fill="#e89a00" /><path d="M14.3 3.7a2.6 2.6 0 0 1 3.4 0l11 9.5c1.7 1.5.7 4-1.4 4H4.7c-2.1 0-3.1-2.5-1.4-4z" fill="#ff5c5c" /><path d="M13 28.5V23a3 3 0 0 1 6 0v5.5z" fill="#a83c10" /></>,
  Tareas: <><rect x="5" y="5" width="22" height="24" rx="4" fill="#486cff" /><rect x="8.5" y="9" width="15" height="16.5" rx="1.5" fill="#fff" /><rect x="11" y="2.5" width="10" height="6" rx="2.5" fill="#2d3a8c" /><path d="M11.5 17.5l3.2 3.2 6-6.5" fill="none" stroke="#2bcf5a" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" /></>,
  Finanzas: <><path d="M5 9.5C5 7.6 6.3 6.3 8 6l13-2.5c1.7-.3 3 .8 3 2.5v4z" fill="#6a35cc" /><rect x="3" y="8.5" width="26" height="19.5" rx="4.5" fill="#a066ff" /><path d="M3 22h26v1.5a4.5 4.5 0 0 1-4.5 4.5h-17A4.5 4.5 0 0 1 3 23.5z" fill="#8a4dff" /><path d="M21.5 14H29v8.5h-7.5a4.25 4.25 0 0 1 0-8.5z" fill="#ffc925" /><circle cx="22" cy="18.2" r="1.7" fill="#a86400" /></>,
  Wiki: <><path d="M3 8.5C3 7 4 6 5.5 6 10 6 13.5 7 16 9.5 18.5 7 22 6 26.5 6 28 6 29 7 29 8.5V24c0 1.5-1 2.5-2.5 2.5-4 0-7.5.6-10.5 2.5-3-1.9-6.5-2.5-10.5-2.5C4 26.5 3 25.5 3 24z" fill="#00a22c" /><path d="M6 8.5c4 0 7.5 1 10 3.2V26C13 24.2 9.5 23.5 6 23.5z" fill="#fff" /><path d="M26 8.5c-4 0-7.5 1-10 3.2V26c3-1.8 6.5-2.5 10-2.5z" fill="#d9f7e2" /><path d="M9 13.5c1.5.2 2.8.6 4 1.2M9 17.5c1.5.2 2.8.6 4 1.2M23 13.5c-1.5.2-2.8.6-4 1.2" stroke="#2bcf5a" strokeWidth="1.8" strokeLinecap="round" fill="none" /></>,
}

/** El ícono de una sección, a color como en Duolingo. */
export function NavIcon({ id, size = 28 }: { id: string; size?: number }) {
  return <svg viewBox="0 0 32 32" width={size} height={size} className="nav-art" aria-hidden="true">{NAV_ART[id]}</svg>
}

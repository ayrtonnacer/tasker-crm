'use client'

import { GemIcon, ShieldIcon } from '@/components/tracker/game-icons'
import { GEM_RULES, MAX_PROTECTORS, PROTECTOR_COST } from '@/lib/loot'

/** Cómo se ganan las gemas: la misma tabla en el popover de la gema y en la pestaña Juego. */
export function GemRules() {
  const rows: [string, string][] = [
    ['Un día con tareas registradas', `+${GEM_RULES.day}`],
    ['Cada misión del día cumplida', `+${GEM_RULES.quest}`],
    [`Cada pago cargado (hasta ${GEM_RULES.paymentsPerDay} por día)`, `+${GEM_RULES.payment}`],
    ['La revisión del sprint', `+${GEM_RULES.review}`],
    ['Cada logro nuevo', `+${GEM_RULES.badge}`],
  ]
  return (
    <ul className="gem-rules">
      {rows.map(([text, n]) => <li key={text}><span>{text}</span><b><GemIcon size={16} />{n}</b></li>)}
    </ul>
  )
}

type Props = { gems: number; owned: number; onBuy: () => void }

/** Tienda: por ahora una sola cosa, el protector de racha. Las monedas no se gastan: son tus dólares. */
export function ProtectorShop({ gems, owned, onBuy }: Props) {
  const full = owned >= MAX_PROTECTORS
  const missing = PROTECTOR_COST - gems
  const why = full ? `Ya tenés ${MAX_PROTECTORS}` : missing > 0 ? `Te ${missing === 1 ? 'falta 1 gema' : `faltan ${missing} gemas`}` : ''
  return (
    <div className="shop-item">
      <span className="shop-ico"><ShieldIcon size={34} idle={owned > 0} /></span>
      <span className="shop-text">
        <b>Protector de racha</b>
        <small>Si un día no registrás nada, se usa solo y la racha sigue. Tenés {owned} de {MAX_PROTECTORS}.</small>
        <span className="shop-slots" aria-hidden="true">{Array.from({ length: MAX_PROTECTORS }, (_, i) => <ShieldIcon key={i} size={18} className={i < owned ? 'on' : 'off'} />)}</span>
      </span>
      <button className="shop-buy" onClick={onBuy} disabled={!!why} title={why || `Comprar por ${PROTECTOR_COST} gemas`}>
        {why ? <span>{why}</span> : <><span>Comprar</span><b><GemIcon size={16} />{PROTECTOR_COST}</b></>}
      </button>
    </div>
  )
}

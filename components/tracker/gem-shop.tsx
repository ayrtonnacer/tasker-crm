'use client'

import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { GemIcon, ShieldIcon } from '@/components/tracker/game-icons'
import { GEM_RULES, IDLE_GEMS, MAX_PROTECTORS, MAX_TREAT_COST, PROTECTOR_COST, TASK_GEMS_PER_DAY, TREAT_SIZES, activeTreats, type LootState, type Treat } from '@/lib/loot'
import { ACTIVE_WEEK_GEMS, MONTH_GOAL_GEMS, MONTH_STEPS_GEMS, QUESTS_PER_CHEST_GEM, RETURN_GEMS } from '@/lib/season'

/** Cómo se ganan las gemas, en el popover de la gema. En el Perfil está la tabla completa, con la XP (lib/points.ts). */
export function GemRules() {
  const rows: [string, string][] = [
    [`Registrar una tarea (hasta ${TASK_GEMS_PER_DAY} por día)`, `+${GEM_RULES.task}`],
    ['Cada misión del día cumplida', `+${GEM_RULES.quest}`],
    ['Las 3 misiones del día', `+${GEM_RULES.allQuests}`],
    ['La revisión del sprint', `+${GEM_RULES.review}`],
    ['El premio de cada día, al azar', '+1 a 10'],
    ['Cada nivel nuevo', `+${GEM_RULES.level}`],
    ['Cada insignia nueva (las grandes, el doble)', `+${GEM_RULES.badge}`],
    ['Cofre de una semana activa', `+${ACTIVE_WEEK_GEMS}`],
    [`Cada ${QUESTS_PER_CHEST_GEM} misiones de la semana (en el cofre)`, '+1'],
    ['Los micro objetivos del mes, entre todos', `+${MONTH_STEPS_GEMS}`],
    ['Llegar a la meta del mes', `+${MONTH_GOAL_GEMS}`],
    ['Volver después de unos días', `+${RETURN_GEMS}`],
  ]
  return (
    <ul className="gem-rules">
      {rows.map(([text, n]) => <li key={text}><span>{text}</span><b><GemIcon size={16} />{n}</b></li>)}
    </ul>
  )
}

const missingText = (n: number) => `Te ${n === 1 ? 'falta 1 gema' : `faltan ${n} gemas`}`

type Props = { gems: number; owned: number; onBuy: () => void }

/** El protector de racha. Las monedas no se gastan: son tus dólares. */
export function ProtectorShop({ gems, owned, onBuy }: Props) {
  const full = owned >= MAX_PROTECTORS
  const missing = PROTECTOR_COST - gems
  const why = full ? `Ya tenés ${MAX_PROTECTORS}` : missing > 0 ? missingText(missing) : ''
  return (
    <div className="shop-item">
      <span className="shop-ico"><ShieldIcon size={34} idle={owned > 0} /></span>
      <span className="shop-text">
        <b>Protector de racha</b>
        <small>Si un día no registrás nada, se usa solo y la racha sigue. Tenés {owned} de {MAX_PROTECTORS}.</small>
        <span className="shop-slots" aria-hidden="true">{Array.from({ length: MAX_PROTECTORS }, (_, i) => <ShieldIcon key={i} size={18} off={i >= owned} />)}</span>
      </span>
      <button className="shop-buy" onClick={onBuy} disabled={!!why} title={why || `Comprar por ${PROTECTOR_COST} gemas`}>
        {why ? <span>{why}</span> : <><span>Comprar</span><b><GemIcon size={16} />{PROTECTOR_COST}</b></>}
      </button>
    </div>
  )
}

export type TreatActions = { onRedeem: (t: Treat) => void; onAdd: (name: string, cost: number) => void; onRemove: (t: Treat) => void }

/** Tienda de antojos: premios de verdad que definís vos y pagás con gemas. */
export function TreatShop({ gems, loot, onRedeem, onAdd, onRemove }: TreatActions & { gems: number; loot: LootState }) {
  const treats = activeTreats(loot)
  const last = (loot.redeemed ?? []).at(-1)
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [cost, setCost] = useState(String(TREAT_SIZES[0].cost))
  const price = Math.round(Number(cost)) || 0
  const valid = name.trim().length > 0 && price > 0 && price <= MAX_TREAT_COST
  return (
    <div className="treats">
      <div className="treats-head"><b>Tus antojos</b>{!open && <button className="text-button" onClick={() => setOpen(true)}><Plus /> Agregar</button>}</div>
      {treats.length === 0 && !open && <small className="quests-note">Premios de verdad que te das vos: un café especial, una salida, una hora de juego sin culpa. Poneles precio y canjealos con gemas.</small>}
      {gems > IDLE_GEMS && treats.length > 0 && <small className="quests-note">Tenés {gems} gemas guardadas. Date un gusto o agregá un antojo que te tiente más.</small>}
      {treats.length > 0 && <ul className="treat-list">
        {treats.map((t) => (
          <li key={t.id}>
            <span className="treat-text"><span>{t.name}</span>{gems < t.cost && <small>{missingText(t.cost - gems)}</small>}</span>
            <button className="shop-buy treat-buy" onClick={() => onRedeem(t)} disabled={gems < t.cost} aria-label={`Canjear “${t.name}” por ${t.cost} gemas`}><b><GemIcon size={16} />{t.cost}</b></button>
            <button className="icon-button" onClick={() => onRemove(t)} aria-label={`Quitar “${t.name}”`} title="Quitar de la tienda"><X /></button>
          </li>
        ))}
      </ul>}
      {open && <form className="treat-form" onSubmit={(e) => { e.preventDefault(); if (!valid) return; onAdd(name, price); setName(''); setOpen(false) }}>
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="¿Qué te querés dar?" aria-label="Antojo" />
        <div className="treat-sizes">
          {TREAT_SIZES.map((s) => <button type="button" key={s.label} className={price === s.cost ? 'preset-on' : ''} aria-pressed={price === s.cost} onClick={() => setCost(String(s.cost))} title={s.help}>{s.label}</button>)}
          <label><GemIcon size={16} /><input type="number" min={1} max={MAX_TREAT_COST} value={cost} onChange={(e) => setCost(e.target.value)} aria-label="Precio en gemas" /></label>
        </div>
        <div className="treat-actions"><button type="button" className="ghost-button" onClick={() => setOpen(false)}>Cancelar</button><button className="primary-button" disabled={!valid}>Agregar</button></div>
      </form>}
      {last && <small className="quests-note">Último canje: {last.name} ({Number(last.date.slice(8, 10))}/{Number(last.date.slice(5, 7))}).</small>}
    </div>
  )
}

'use client'

import { ArrowLeftRight, Check, Moon } from 'lucide-react'
import { GemIcon } from '@/components/tracker/game-icons'
import { useGain } from '@/components/tracker/game-hud'
import { STAGES } from '@/lib/constraint'
import { GEM_RULES, type LootState, type Quest } from '@/lib/loot'
import { BundleBox } from '@/components/tracker/season-cards'
import { PITY_DAYS, PITY_XP } from '@/lib/season'
import { RANKS, RANK_XP, XP_RULES, type Oficio } from '@/lib/oficio'

type Props = {
  quests: Quest[]
  oficio: Oficio
  /** Ya usaste el cambio de hoy. */
  swapped: boolean
  onSwap: (slot: number) => void
  /** Ya te pasaste de tus horas de hoy: trabajar más no suma. */
  overtime: boolean
  loot: LootState
  today: string
  /** Postulaciones sin respuesta que piden revisar el perfil (0 = nada). */
  stalled: number
  onProfileChecked: () => void
  onBundle: (name: string, url: string) => void
}

/** Las 3 misiones del día y el rango del mes. Vive en Tareas, donde trabajás: el premio llega al hacer, no semanas después al cobrar. */
export function MissionsCard({ quests, oficio, swapped, onSwap, overtime, loot, today: date, stalled, onProfileChecked, onBundle }: Props) {
  const { rank, stage, today, todayXp } = oficio
  const gain = useGain(rank.xp, 400)
  const done = quests.filter((q) => q.done).length
  const all = quests.length > 0 && done === quests.length
  // Una línea chica por misión: por qué está y cuánto llevás.
  const hint = (q: Quest) => [
    q.focus && stage && `${STAGES[stage].label}: lo que hoy más frena`,
    !q.done && q.target > 1 && q.progress > 0 && `llevás ${q.unit ? q.unit(q.progress) : q.progress} de ${q.unit ? q.unit(q.target) : q.target}`,
  ].filter(Boolean).join(' · ')
  return (
    <section className="panel missions-card" aria-label="Misiones de hoy">
      <div className="missions-head">
        <h3>Misiones de hoy <small>{done} de {quests.length}</small></h3>
        <span className="missions-rank" title={`${rank.xp} XP de oficio este mes. Cada rango son ${RANK_XP} XP y el mes que viene vuelve a empezar.`}>
          <span>Rango <b>{rank.n}</b></span>
          <span className="xp-track" aria-label={rank.full ? `Rango ${RANKS}, el último` : `${rank.into} de ${RANK_XP} XP para el rango ${rank.n + 1}`}><i style={{ width: `${rank.pct}%` }} /></span>
          <small>{rank.full ? 'completo' : `${rank.into}/${RANK_XP} XP`}</small>
          {gain && <i className="missions-plus" key={gain.key}>+{gain.n} XP</i>}
        </span>
      </div>
      <ul className="missions-list">
        {quests.map((q, i) => (
          <li key={q.key} className={q.done ? 'done' : ''}>
            <span className="quest-check">{q.done && <Check />}</span>
            <span className="missions-text">{q.label}{hint(q) && <small>{hint(q)}</small>}</span>
            {!q.done && !swapped && <button className="icon-button" onClick={() => onSwap(i)} aria-label={`Cambiar “${q.label}” por otra`} title="Cambiarla por otra (una vez por día)"><ArrowLeftRight /></button>}
            <span className={`quest-reward ${q.done ? 'got' : ''}`} title={`${GEM_RULES.quest} gema`}><GemIcon size={18} />+{GEM_RULES.quest}</span>
          </li>
        ))}
      </ul>
      {all && <p className="missions-foot">¡Las 3! +{GEM_RULES.allQuests} gemas de regalo.</p>}
      {overtime && <p className="missions-foot missions-over"><Moon className="inline-icon" /> Ya cumpliste tus horas de hoy. De acá en más, trabajar no suma XP: descansar también cuenta.</p>}
      {stalled > 0 && <div className="repair">
        <b>{stalled} postulaciones sin respuesta en {PITY_DAYS} días</b>
        <small>Antes de mandar más, revisá tu perfil o tu propuesta: probá con otra plantilla.</small>
        <button className="ghost-button" onClick={onProfileChecked}>Ya lo revisé · +{PITY_XP} XP</button>
      </div>}
      <BundleBox loot={loot} today={date} onSave={onBundle} />
      <details className="missions-how">
        <summary>{todayXp > 0 ? `Hoy sumaste ${todayXp} XP` : 'Cómo se suma XP'}</summary>
        {today.length > 0 && <ul className="xp-lines">{today.map((l) => <li key={l.id}><span>{l.label}{l.id !== 'cobrado' && l.n > 1 ? ` ×${l.n}` : ''}{l.double && <b className="xp-double">×2</b>}</span><b>+{l.xp}</b></li>)}</ul>}
        <p className="xp-note">La XP premia lo que trae plata, aunque el cobro llegue después.{stage && stage !== 'cuidado' ? ` Hoy vale doble lo de “${STAGES[stage].label}”.` : ''}</p>
        <ul className="xp-lines xp-table">{XP_RULES.map((r) => <li key={r.id}><span>{r.label}{r.note && <small> · {r.note}</small>}{r.stage && r.stage === stage && <b className="xp-double">×2</b>}</span><b>+{r.xp}</b></li>)}</ul>
      </details>
    </section>
  )
}

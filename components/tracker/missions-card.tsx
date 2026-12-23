'use client'

import { ArrowLeftRight, Moon } from 'lucide-react'
import { ChestIcon, GemIcon } from '@/components/tracker/game-icons'
import { useGain } from '@/components/tracker/game-hud'
import { STAGES } from '@/lib/constraint'
import { GEM_RULES, type Level, type LootState, type Quest } from '@/lib/loot'
import { BundleBox } from '@/components/tracker/season-cards'
import { TimeLeft } from '@/components/tracker/time-left'
import { PITY_DAYS, PITY_XP } from '@/lib/season'
import { XP_RULES, type Oficio } from '@/lib/oficio'

type Props = {
  quests: Quest[]
  oficio: Oficio
  level: Level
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

/** Las 3 misiones del día, como los desafíos de Duolingo (barra gruesa con el avance adentro y un cofre), y tu nivel. Vive en Tareas, donde trabajás. */
export function MissionsCard({ quests, oficio, level, swapped, onSwap, overtime, loot, today: date, stalled, onProfileChecked, onBundle }: Props) {
  const { stage, today, todayXp, xp } = oficio
  const gain = useGain(xp, 400)
  const done = quests.filter((q) => q.done).length
  const all = quests.length > 0 && done === quests.length
  const amount = (q: Quest) => { const n = Math.min(q.progress, q.target); return q.unit ? `${q.unit(n)} / ${q.unit(q.target)}` : `${n} / ${q.target}` }
  return (
    <section className="panel missions-card" aria-label="Misiones de hoy">
      <div className="missions-head">
        <h3>Misiones de hoy</h3>
        <TimeLeft prefix="quedan " />
      </div>
      <ul className="missions-list">
        {quests.map((q, i) => {
          const pct = q.done ? 100 : q.target > 0 ? Math.min(100, Math.round((q.progress / q.target) * 100)) : 0
          return (
            <li key={q.key} className={q.done ? 'done' : ''}>
              <span className="missions-text">
                <b>{q.label}</b>
                {q.focus && stage && <small>{STAGES[stage].label}: lo que hoy más frena</small>}
                <span className="fat-bar" role="img" aria-label={q.done ? 'Cumplida' : `Llevás ${amount(q)}`}><i style={{ width: `${pct}%` }} /><em>{q.done ? '¡Hecha!' : amount(q)}</em></span>
              </span>
              {!q.done && !swapped && <button className="icon-button" onClick={() => onSwap(i)} aria-label={`Cambiar “${q.label}” por otra`} title="Cambiarla por otra (una vez por día)"><ArrowLeftRight /></button>}
              <span className={`quest-chest ${q.done ? 'got' : ''}`} title={`${GEM_RULES.quest} gema`}><ChestIcon size={44} open={q.done} off={!q.done} /><small>+{GEM_RULES.quest}<GemIcon size={14} /></small></span>
            </li>
          )
        })}
      </ul>
      <p className="missions-foot">{all ? `¡Las 3! +${GEM_RULES.allQuests} gemas de regalo.` : `Cumplí las 3 y sumás ${GEM_RULES.allQuests} gemas más.`}</p>
      {overtime && <p className="missions-foot missions-over"><Moon className="inline-icon" /> Ya cumpliste tus horas de hoy. De acá en más, trabajar no suma XP: descansar también cuenta.</p>}
      {stalled > 0 && <div className="repair">
        <b>{stalled} postulaciones sin respuesta en {PITY_DAYS} días</b>
        <small>Antes de mandar más, revisá tu perfil o tu propuesta: probá con otra plantilla.</small>
        <button className="ghost-button" onClick={onProfileChecked}>Ya lo revisé · +{PITY_XP} XP</button>
      </div>}
      <BundleBox loot={loot} today={date} onSave={onBundle} />
      <div className="missions-level">
        <span className="level-badge">{level.n}</span>
        <span className="level-text">
          <span><b>Nivel {level.n}</b> <small>{level.title}</small></span>
          <span className="xp-track" aria-label={`Faltan ${level.to - level.xp} XP para el nivel ${level.n + 1}`}><i style={{ width: `${level.pct}%` }} /></span>
        </span>
        <small>{level.xp - level.from}/{level.to - level.from} XP</small>
        {gain && <i className="missions-plus" key={gain.key}>+{gain.n} XP</i>}
      </div>
      <details className="missions-how">
        <summary>{todayXp > 0 ? `Hoy sumaste ${todayXp} XP` : 'Cómo se suma XP'}</summary>
        {today.length > 0 && <ul className="xp-lines">{today.map((l) => <li key={l.id}><span>{l.label}{l.id !== 'cobrado' && l.n > 1 ? ` ×${l.n}` : ''}{l.double && <b className="xp-double">×2</b>}</span><b>+{l.xp}</b></li>)}</ul>}
        <p className="xp-note">La XP es lo que hacés y te sube de nivel, aunque el cobro llegue después.{stage && stage !== 'cuidado' ? ` Hoy vale doble lo de “${STAGES[stage].label}”.` : ''}</p>
        <ul className="xp-lines xp-table">{XP_RULES.map((r) => <li key={r.id}><span>{r.label}{r.note && <small> · {r.note}</small>}{r.stage && r.stage === stage && <b className="xp-double">×2</b>}</span><b>+{r.xp}</b></li>)}</ul>
      </details>
    </section>
  )
}

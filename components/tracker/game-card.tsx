'use client'

import { ChevronRight } from 'lucide-react'
import { BagIcon } from '@/components/tracker/game-icons'
import { fmtMoney, fmtShort } from '@/lib/game'
import type { LootSummary, Milestone } from '@/lib/loot'
import { monthPace } from '@/lib/pace'

type Props = {
  today: string
  hourRate: number
  monthName: string
  monthLive: number
  monthTarget: number
  barTarget: number
  marks: Milestone[]
  steps: number[]
  todayGold: number
  collected: number | null
  monthEarned: number
  summary: LootSummary
  onDefineGoal: () => void
  /** Abre la pestaña Juego. Sin ella (Juego fuera del menú), la línea de nivel y misiones no se muestra. */
  onOpenGame?: () => void
}


/** Tarjeta del mes: lo ganado con su barra de hitos, y una línea con nivel y misiones que lleva a Juego. */
export function GameCard(p: Props) {
  const doneCount = p.summary.quests.filter((q) => q.done).length
  const cobrado = p.collected ?? 0
  const pace = p.monthTarget > 0 ? monthPace(p.monthTarget, cobrado, p.today, p.hourRate) : null
  const porCobrar = Math.max(0, p.monthEarned - cobrado)
  const hours = pace && pace.hoursPerDay > 0 ? ` (≈ ${(Math.round(pace.hoursPerDay * 10) / 10).toString().replace('.', ',')} h)` : ''
  return (
    <section className="card game-card" aria-label="Tu mes y tu juego">
      <div className="game-top">
        <div className="game-money">
          <div className="card-label"><span>Cobrado en {p.monthName}</span>{p.monthTarget ? <span>Meta US$ {fmtShort(p.monthTarget)}</span> : <button className="text-button" onClick={p.onDefineGoal}>Definir meta</button>}</div>
          <div className="hero-number">US$ {fmtMoney(cobrado)}</div>
          <div className="carrot-track">
            <div className="carrot-fill" style={{ width: `${Math.min(100, (cobrado / p.barTarget) * 100)}%` }} />
            {p.marks.map((m, i) => {
              const done = cobrado >= m.value
              const name = m.goal ? 'Meta del mes' : `Micro objetivo ${i + 1}`
              return <span key={m.value} className={`track-chest ${done ? 'done' : ''}`} style={{ left: `${Math.min(100, (m.value / p.barTarget) * 100)}%` }}><BagIcon size={20} /><em className="step-tip">{name}: US$ {fmtShort(m.value)}{done ? ' · cumplido' : ''}</em></span>
            })}
          </div>
          <div className="card-foot">
            <span title="Horas × tarifa más cobros y bonus: lo que ya trabajaste, cobrado o no.">Estimado <b>US$ {fmtMoney(p.monthEarned)}</b></span>
            <span>{porCobrar > 0 ? <>Por cobrar <b>US$ {fmtShort(Math.round(porCobrar))}</b></> : p.monthEarned > 0 ? 'Al día' : ''}</span>
          </div>
          {pace && <div className="card-foot pace-line">{pace.done ? <span><b>¡Meta del mes cumplida!</b></span> : <><span>Para la meta: <b>US$ {fmtShort(Math.ceil(pace.perDay))}/día</b>{hours}</span><span>quedan {pace.daysLeft} día{pace.daysLeft === 1 ? '' : 's'}</span></>}</div>}
        </div>
      </div>
      {p.onOpenGame && <button className="game-strip" onClick={p.onOpenGame}>
        <span className="game-strip-level"><b>Nivel {p.summary.level.n}</b> · {p.summary.level.title}</span>
        <span className="game-strip-missions">Misiones {doneCount}/{p.summary.quests.length}</span>
        <ChevronRight />
      </button>}
    </section>
  )
}

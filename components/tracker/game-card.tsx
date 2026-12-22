'use client'

import { ChevronRight } from 'lucide-react'
import { BagIcon, CoinIcon } from '@/components/tracker/game-icons'
import { fmtMoney, fmtShort } from '@/lib/game'
import type { LootSummary, Milestone } from '@/lib/loot'
import { monthPace } from '@/lib/pace'
import type { OnTheWay } from '@/lib/stack'
import type { PathNode } from '@/lib/season'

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
  /** Trabajado y sin cobrar, de cualquier mes. */
  way: OnTheWay
  summary: LootSummary
  onDefineGoal: () => void
  /** Camino del mes (vacío sin meta) y premios sin elegir. */
  path: PathNode[]
  picks: number
  onPicks: () => void
  /** Abre la pestaña Juego. Sin ella (Juego fuera del menú), la línea de nivel y misiones no se muestra. */
  onOpenGame?: () => void
}


/** Tarjeta del mes: lo ganado con su barra de hitos, y una línea con nivel y misiones que lleva a Juego. */
export function GameCard(p: Props) {
  const doneCount = p.summary.quests.filter((q) => q.done).length
  const cobrado = p.collected ?? 0
  const pace = p.monthTarget > 0 ? monthPace(p.monthTarget, cobrado, p.today, p.hourRate) : null
  const pctOf = (n: number) => Math.min(100, (n / p.barTarget) * 100)
  const hours = pace && pace.hoursPerDay > 0 ? ` (≈ ${(Math.round(pace.hoursPerDay * 10) / 10).toString().replace('.', ',')} h)` : ''
  return (
    <section className="card game-card" aria-label="Tu mes y tu juego">
      <div className="game-top">
        <div className="game-money">
          <div className="card-label"><span>Cobrado en {p.monthName}</span>{p.monthTarget ? <span>Meta US$ {fmtShort(p.monthTarget)}</span> : <button className="text-button" onClick={p.onDefineGoal}>Definir meta</button>}</div>
          <div className="hero-number">US$ {fmtMoney(cobrado)}</div>
          <div className="carrot-track">
            {/* En camino: fantasma, atrás de lo cobrado. Sólo lo cobrado cumple un hito. */}
            {p.way.total > 0 && <div className="carrot-ghost" style={{ width: `${pctOf(cobrado + p.way.total)}%` }} />}
            <div className="carrot-fill" style={{ width: `${pctOf(cobrado)}%` }} />
            {p.marks.map((m, i) => {
              const done = cobrado >= m.value
              const name = m.goal ? 'Meta del mes' : `Micro objetivo ${i + 1}`
              return <span key={m.value} className={`track-chest ${done ? 'done' : ''}`} style={{ left: `${Math.min(100, (m.value / p.barTarget) * 100)}%` }}><BagIcon size={20} /><em className="step-tip">{name}: US$ {fmtShort(m.value)}{done ? ' · cumplido' : ''}</em></span>
            })}
          </div>
          {p.path.length > 0 && (() => {
            const next = p.path.find((n) => !n.done)
            return <div className="month-path" aria-label="Camino del mes">
              <ol>{p.path.map((n) => <li key={n.pct} className={n.done ? 'done' : ''} title={`${n.label}${n.pct ? ` · US$ ${fmtShort(n.value)}` : ''}${n.done ? ' · cumplido' : ''}`}><i />{n.pct === 0 ? 'Plan' : n.pct === 100 ? 'Meta' : `${n.pct}%`}</li>)}</ol>
              <small><span>{next ? <>Próximo: <b>US$ {fmtShort(Math.ceil(next.value))}</b>{next.cap ? ' y elegís un premio' : ' · lo que pase la meta, al colchón'}</> : '¡Camino completo!'}</span>{p.picks > 0 && <button className="text-button" onClick={p.onPicks}>Elegir premio ({p.picks})</button>}</small>
            </div>
          })()}
          <div className="card-foot">
            <span title="Horas × tarifa más cobros y bonus: lo que ya trabajaste, cobrado o no.">Estimado <b>US$ {fmtMoney(p.monthEarned)}</b></span>
            <span className="way-foot" title="Lo que ya trabajaste y todavía no cobraste, de cualquier mes. Es un pronóstico: no cumple hitos hasta que lo cobres.">{p.way.total > 0 ? <><CoinIcon size={18} className="gi-ghost" /> En camino <b>US$ {fmtShort(Math.round(p.way.total))}</b></> : p.monthEarned > 0 ? 'Al día' : ''}</span>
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

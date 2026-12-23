'use client'

import { useState } from 'react'
import { ArrowRight, Check, Circle, Plus, X } from 'lucide-react'
import type { PlanItem } from '@/lib/game'
import type { ReviewStep, StepAction } from '@/lib/review'
import { WEEKDAYS, reportItems } from '@/lib/review'
import { STAGES, type Constraint } from '@/lib/constraint'
import { sprintEnd } from '@/lib/sprint'
import type { Levers } from '@/lib/oficio'
import { ChestList } from '@/components/tracker/season-cards'
import type { WaitingChest } from '@/lib/season'

type Props = {
  /** El sprint que se muestra: el que termina (si toca la revisión) o el que está en curso. */
  sprint: { id: string; open: PlanItem[]; done: PlanItem[] }
  /** Toca la revisión: se cierra el sprint de arriba y se arma `next`. */
  due: boolean
  /** Cómo queda el sprint nuevo al terminar (vacío = no se toca el que está). */
  next: PlanItem[]
  constraint: Constraint | null
  steps: ReviewStep[]
  /** Acciones que traen plata: los últimos 7 días contra los 7 anteriores. */
  levers: { now: Levers; before: Levers }
  reviewDay: number
  setReviewDay: (day: number) => void
  /** Manda algo al sprint en curso (y al backlog). */
  onTodo: (text: string) => void
  onDone: (i: PlanItem) => void
  onGo: (where: StepAction) => void
  onFinish: (summary: { todos: number }) => void
  onClose: () => void
  chests: WaitingChest[]
  onOpenChest: (c: WaitingChest) => void
}

const short = (day: string) => `${Number(day.slice(8, 10))}/${Number(day.slice(5, 7))}`
const GO_LABEL: Record<StepAction, string> = { semaforo: 'Ver', radar: 'Radar', postulaciones: 'Ver', pagos: 'Pagos', tareas: 'Backlog' }

// Informe del sprint: cómo vas, dónde está el foco, qué pide atención y cómo queda el próximo. Corto, una línea por cosa.
export function ReviewModal({ sprint, due, next, constraint, steps, levers, reviewDay, setReviewDay, onTodo, onDone, onGo, onFinish, onClose, chests, onOpenChest }: Props) {
  const [todos, setTodos] = useState(0)
  const [sent, setSent] = useState<Set<string>>(new Set())
  const [extra, setExtra] = useState('')
  const send = (key: string, text: string) => { onTodo(text); setTodos((n) => n + 1); setSent((cur) => new Set(cur).add(key)) }
  const { alerts, calm } = reportItems(steps, constraint ? [constraint.signal.title] : [])
  const total = sprint.open.length + sprint.done.length
  const pct = total ? Math.round((sprint.done.length / total) * 100) : 0
  const add = (key: string, todo?: string) => todo && (
    <button className="report-add" disabled={sent.has(key)} onClick={() => send(key, todo)} title={todo}>{sent.has(key) ? <><Check /> En el sprint</> : <><Plus /> Sprint</>}</button>
  )

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card wide report" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Cerrar"><X /></button>
        <h2>Sprint <small>{short(sprint.id)} al {short(sprintEnd(sprint.id))}</small></h2>
        <p className="report-lead">{due ? 'Terminó la semana: mirá cómo te fue y armá el próximo.' : 'Lo que te comprometiste a hacer hasta la próxima revisión.'}</p>

        <section className="report-block">
          <div className="report-head"><h3>Cómo vas</h3>{total > 0 && <b>{sprint.done.length} de {total}</b>}</div>
          {total > 0 ? <>
            <span className="thin-track big"><span style={{ width: `${pct}%` }} /></span>
            {sprint.open.length > 0 && <ul className="report-list">
              {sprint.open.map((i) => <li key={i.id}><button className="report-check" onClick={() => onDone(i)} aria-label={`Marcar “${i.text}” como hecha`} title="Marcar como hecha"><Circle /></button><span>{i.text}</span></li>)}
            </ul>}
            {sprint.done.length > 0 && <p className="report-muted"><Check className="inline-icon" /> {sprint.done.map((i) => i.text).join(' · ')}</p>}
            {sprint.open.length === 0 && <p className="report-muted">¡Hiciste todo lo del sprint!</p>}
          </> : <p className="report-muted">No hay sprint armado. Al terminar la revisión se arma solo con lo que vence y lo más prioritario.</p>}
          <p className="report-muted" title="Entre paréntesis, los 7 días anteriores">En 7 días: {([['postulaciones', 'applied'], ['exámenes', 'exams'], ['seguimientos', 'follow']] as const).map(([label, k], i) => <span key={k}>{i > 0 && ' · '}{label} <b>{levers.now[k]}</b> (antes {levers.before[k]})</span>)}</p>
        </section>

        <ChestList chests={chests} onOpen={onOpenChest} />

        <section className="report-block">
          <div className="report-head"><h3>Dónde poner el foco</h3></div>
          {constraint ? <div className={`report-focus chip-${constraint.signal.level}`}>
            <p><i className="health-dot" /> <b>{STAGES[constraint.stage].label}:</b> {constraint.signal.title}</p>
            <small>{constraint.signal.detail}</small>
            {add('foco', constraint.signal.todo)}
          </div> : <p className="report-muted">Nada frena tus ingresos ahora. Usá el tiempo en lo que más paga.</p>}
        </section>

        {alerts.length > 0 && <section className="report-block">
          <div className="report-head"><h3>Pide atención</h3><b>{alerts.length}</b></div>
          <ul className="report-list">
            {alerts.map((a) => <li key={a.key}>
              <span><small>{a.step}</small>{a.text}</span>
              {add(a.key, a.todo) || (a.go && <button className="report-go" onClick={() => onGo(a.go!)}>{GO_LABEL[a.go]} <ArrowRight /></button>)}
            </li>)}
          </ul>
        </section>}
        {calm.length > 0 && <p className="report-muted report-calm"><Check className="inline-icon" /> En orden: {calm.join(', ')}</p>}

        {next.length > 0 && <section className="report-block">
          <div className="report-head"><h3>Próximo sprint</h3><b>{next.length}</b></div>
          <ol className="report-next">{next.map((i) => <li key={i.id}>{i.text}</li>)}</ol>
        </section>}

        <form className="review-extra" onSubmit={(e) => { e.preventDefault(); if (extra.trim()) { send(`x${todos}`, extra.trim()); setExtra('') } }}>
          <input value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="Algo más para el sprint… (Enter)" aria-label="Agregar al sprint" />
        </form>
        <div className="modal-actions review-actions">
          <label className="review-day">Revisión los<select value={reviewDay} onChange={(e) => setReviewDay(Number(e.target.value))}>{WEEKDAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></label>
          <button className="primary-button" onClick={() => onFinish({ todos })}><Check /> {next.length ? 'Listo: arrancar el sprint' : 'Listo'}</button>
        </div>
      </div>
    </div>
  )
}

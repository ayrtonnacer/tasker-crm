'use client'

import { useState } from 'react'
import { CalendarClock, Check, Flag, Play, Plus, Undo2 } from 'lucide-react'
import type { PlanItem, Project } from '@/lib/game'
import { CAPTURE_HELP } from '@/lib/capture'
import { WIP_TODAY, doneTodayCount, dueLabel, fmtMinutes, nextTask, prioritized, rank, todayList } from '@/lib/plan'

type Props = {
  plan: PlanItem[]
  projects: Project[]
  today: string
  running: boolean
  onStart: (i: PlanItem) => void
  onDone: (i: PlanItem) => void
  onSetToday: (i: PlanItem, on: boolean) => void
  onAdd: (text: string, toToday: boolean) => void
  onOpenBacklog: () => void
  /** Avance del sprint en curso, si hay uno armado. */
  sprint?: { done: number; total: number }
  /** La próxima tarea ya está en el botón grande de arriba: acá no se repite. */
  hideNext?: boolean
}

/** Id del campo de captura rápida: la tecla N lo enfoca desde cualquier pestaña. */
export const QUICK_ADD_ID = 'quick-add'

// Inicio: el backlog de hoy con límite WIP (tu próxima tarea y, como mucho, WIP_TODAY en total) y dónde anotar un pendiente.
// El resto del backlog vive en Tareas y aparece en la caja del timer: acá no se repite.
export function RemindersPanel({ plan, projects, today, running, onStart, onDone, onSetToday, onAdd, onOpenBacklog, sprint, hideNext }: Props) {
  const [text, setText] = useState('')
  const list = todayList(plan, today)
  const next = nextTask(plan, today)
  const rest = list.filter((i) => i.id !== next?.id).slice(0, Math.max(0, WIP_TODAY - 1))
  const extra = list.length - (next && list.some((i) => i.id === next.id) ? 1 : 0) - rest.length
  const waiting = prioritized(plan, today).filter((i) => rank(i, today) > 2).length - (next && rank(next, today) > 2 ? 1 : 0)
  const done = doneTodayCount(plan, today)
  const meta = (i: PlanItem) => {
    const p = projects.find((x) => x.id === i.projectId)
    return [p?.name, i.due && dueLabel(i.due, today), i.hours > 0 && fmtMinutes(Math.round(i.hours * 60))].filter(Boolean).join(' · ')
  }
  const flag = (i: PlanItem) => (i.priority === 'alta' ? <Flag className="prio-flag prio-alta" aria-label="Prioridad alta" /> : null)
  const toneOf = (i: PlanItem) => (rank(i, today) === 0 ? 'late' : rank(i, today) <= 2 ? 'today' : 'later')

  function submit(toToday: boolean) {
    const t = text.trim()
    if (!t) return
    onAdd(t, toToday)
    setText('')
  }

  return (
    <section className="reminders" aria-label="Backlog">
      <h3><CalendarClock /> Backlog
        <small>{[list.length ? `${list.length} para hoy` : '', done ? `${done} hecha${done === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ') || 'nada para hoy'}</small>
      </h3>
      {sprint && <button className="sprint-line" onClick={onOpenBacklog} title="Ver el sprint en Tareas"><span className="thin-track"><span style={{ width: `${Math.round((sprint.done / sprint.total) * 100)}%` }} /></span><span>Sprint: <b>{sprint.done} de {sprint.total}</b> hechas</span></button>}

      {next && !hideNext && (
        <div className={`next-task reminder-${toneOf(next)}`}>
          <div className="next-main">
            <small>Tu próxima tarea</small>
            <strong>{flag(next)}{next.text}</strong>
            {meta(next) && <span>{meta(next)}</span>}
          </div>
          <button className="icon-button" onClick={() => onDone(next)} aria-label={`Marcar “${next.text}” como hecha`} title="Hecha, sin cronometrar"><Check /></button>
          <button className="play-button" onClick={() => onStart(next)} disabled={running} aria-label={`Empezar “${next.text}”`} title={running ? 'Ya hay una tarea en curso' : 'Empezar'}><Play /></button>
        </div>
      )}


      {rest.length > 0 && (
        <>
        <p className="reminders-sub">Para hoy</p>
        <ul>
          {rest.map((i) => (
            <li key={i.id} className={`reminder-${toneOf(i)}`}>
              <button className="reminder-main" onClick={() => onStart(i)} disabled={running} title={running ? 'Ya hay una tarea en curso' : 'Empezar'}>
                <span>{flag(i)}{i.text}</span>
                {meta(i) && <small>{meta(i)}</small>}
              </button>
              <button className="icon-button" onClick={() => onDone(i)} aria-label={`Marcar “${i.text}” como hecha`} title="Hecha, sin cronometrar"><Check /></button>
              {i.date && i.date <= today && !(i.due && i.due <= today) && <button className="icon-button" onClick={() => onSetToday(i, false)} aria-label={`Sacar “${i.text}” de hoy`} title="Sacar de hoy"><Undo2 /></button>}
            </li>
          ))}
        </ul>
        </>
      )}
      {extra > 0 && <p className="wip-note">Hay {extra} más para hoy. Con {WIP_TODAY} a la vez alcanza: terminá una o pasá alguna a otro día en <button className="text-button" onClick={onOpenBacklog}>Tareas</button>.</p>}

      <form className="quick-add" onSubmit={(e) => { e.preventDefault(); submit(false) }}>
        <Plus />
        <input id={QUICK_ADD_ID} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit(true) } if (e.key === 'Escape') (e.target as HTMLInputElement).blur() }} maxLength={400} title={`Enter: backlog · Ctrl+Enter: hoy · "!" al principio: prioridad alta · ${CAPTURE_HELP}`} placeholder="Anotar un pendiente… (Enter: backlog · Ctrl+Enter: hoy · ! urgente · s: señal · g: persona)" aria-label="Anotar un pendiente" autoComplete="off" />
        {text.trim() && <button type="button" className="text-button" onClick={() => submit(true)}>Para hoy</button>}
      </form>

      {waiting > 0 && <button className="reminders-more text-button" onClick={onOpenBacklog}>{waiting} en el backlog, sin fecha para hoy →</button>}
    </section>
  )
}

'use client'

import { useState } from 'react'
import { CalendarClock, CalendarPlus, Check, Play, Plus, Undo2 } from 'lucide-react'
import { DAILY_GOAL_HOURS, type PlanItem, type Project } from '@/lib/game'
import { CAPTURE_HELP } from '@/lib/capture'
import { doneTodayCount, dueLabel, fmtMinutes, nextTask, plannedMinutes, prioritized, rank, todayList } from '@/lib/plan'

type Props = {
  plan: PlanItem[]
  projects: Project[]
  today: string
  running: boolean
  onStart: (i: PlanItem) => void
  onDone: (i: PlanItem) => void
  onSetToday: (i: PlanItem, on: boolean) => void
  onAdd: (text: string, toToday: boolean) => void
}

/** Id del campo de captura rápida: la tecla N lo enfoca desde cualquier pestaña. */
export const QUICK_ADD_ID = 'quick-add'

// Inicio: el backlog: tu próxima tarea, la lista de Hoy con cuánto planeaste, y dónde anotar un pendiente sin cortar lo que hacés.
export function RemindersPanel({ plan, projects, today, running, onStart, onDone, onSetToday, onAdd }: Props) {
  const [text, setText] = useState('')
  const list = todayList(plan, today)
  const next = nextTask(plan, today)
  const rest = list.filter((i) => i.id !== next?.id)
  const later = prioritized(plan, today).filter((i) => rank(i, today) > 2 && i.id !== next?.id)
  const minutes = plannedMinutes(list)
  const goal = DAILY_GOAL_HOURS * 60
  const done = doneTodayCount(plan, today)
  const meta = (i: PlanItem) => {
    const p = projects.find((x) => x.id === i.projectId)
    return [p?.name, i.due && dueLabel(i.due, today), i.hours > 0 && fmtMinutes(Math.round(i.hours * 60))].filter(Boolean).join(' · ')
  }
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

      {next && (
        <div className={`next-task reminder-${toneOf(next)}`}>
          <div className="next-main">
            <small>Tu próxima tarea</small>
            <strong>{next.text}</strong>
            {meta(next) && <span>{meta(next)}</span>}
          </div>
          <button className="icon-button" onClick={() => onDone(next)} aria-label={`Marcar “${next.text}” como hecha`} title="Hecha, sin cronometrar"><Check /></button>
          <button className="play-button" onClick={() => onStart(next)} disabled={running} aria-label={`Empezar “${next.text}”`} title={running ? 'Ya hay una tarea en curso' : 'Empezar'}><Play /></button>
        </div>
      )}

      {minutes > 0 && (
        <div className="capacity" title={`Estimaste ${fmtMinutes(minutes)} para hoy; tu meta diaria es ${DAILY_GOAL_HOURS}h`}>
          <div className="capacity-track"><div className={minutes > goal ? 'over' : ''} style={{ width: `${Math.min(100, (minutes / goal) * 100)}%` }} /></div>
          <small>{fmtMinutes(minutes)} planeadas de {DAILY_GOAL_HOURS}h{minutes > goal ? ' · es mucho para un día' : ''}</small>
        </div>
      )}

      {rest.length > 0 && (
        <>
        <p className="reminders-sub">Para hoy</p>
        <ul>
          {rest.map((i) => (
            <li key={i.id} className={`reminder-${toneOf(i)}`}>
              <button className="reminder-main" onClick={() => onStart(i)} disabled={running} title={running ? 'Ya hay una tarea en curso' : 'Empezar'}>
                <span>{i.text}</span>
                {meta(i) && <small>{meta(i)}</small>}
              </button>
              <button className="icon-button" onClick={() => onDone(i)} aria-label={`Marcar “${i.text}” como hecha`} title="Hecha, sin cronometrar"><Check /></button>
              {i.date && i.date <= today && !(i.due && i.due <= today) && <button className="icon-button" onClick={() => onSetToday(i, false)} aria-label={`Sacar “${i.text}” de hoy`} title="Sacar de hoy"><Undo2 /></button>}
            </li>
          ))}
        </ul>
        </>
      )}

      <form className="quick-add" onSubmit={(e) => { e.preventDefault(); submit(false) }}>
        <Plus />
        <input id={QUICK_ADD_ID} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit(true) } if (e.key === 'Escape') (e.target as HTMLInputElement).blur() }} maxLength={400} title={`Enter: backlog · Ctrl+Enter: hoy · ${CAPTURE_HELP}`} placeholder="Anotar un pendiente… (Enter: backlog · Ctrl+Enter: hoy · s: señal · g: persona)" aria-label="Anotar un pendiente" autoComplete="off" />
        {text.trim() && <button type="button" className="text-button" onClick={() => submit(true)}>Para hoy</button>}
      </form>

      {later.length > 0 && (
        <>
          <p className="reminders-sub">Resto del backlog</p>
          <ul>
            {later.slice(0, 4).map((i) => (
              <li key={i.id} className={`reminder-${toneOf(i)}`}>
                <span className="reminder-main static"><span>{i.text}</span>{meta(i) && <small>{meta(i)}</small>}</span>
                <button className="icon-button" onClick={() => onSetToday(i, true)} aria-label={`Pasar “${i.text}” a hoy`} title="Pasar a hoy"><CalendarPlus /></button>
              </li>
            ))}
          </ul>
          {later.length > 4 && <p className="reminders-more">y {later.length - 4} más en Tareas</p>}
        </>
      )}
    </section>
  )
}

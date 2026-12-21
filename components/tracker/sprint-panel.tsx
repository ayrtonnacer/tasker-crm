'use client'

import { Check, Flag, Play, RefreshCw, Rocket, X } from 'lucide-react'
import type { PlanItem, Project } from '@/lib/game'
import { dueLabel, fmtMinutes } from '@/lib/plan'
import { sprintEnd } from '@/lib/sprint'

type Props = {
  id: string
  today: string
  /** Pendientes del sprint (sin hacer, en orden) y los ya hechos. */
  open: PlanItem[]
  done: PlanItem[]
  /** Lo que la app propone si todavía no armaste el sprint. */
  proposal: PlanItem[]
  projects: Project[]
  running: boolean
  onCommit: (ids: string[]) => void
  onRemove: (i: PlanItem) => void
  onStart: (i: PlanItem) => void
  onDone: (i: PlanItem) => void
  onReview: () => void
}

const short = (day: string) => `${Number(day.slice(8, 10))}/${Number(day.slice(5, 7))}`

/** El sprint de la semana: lo que te comprometiste a hacer del backlog hasta la próxima revisión. */
export function SprintPanel({ id, today, open, done, proposal, projects, running, onCommit, onRemove, onStart, onDone, onReview }: Props) {
  const total = open.length + done.length
  const meta = (i: PlanItem) => [projects.find((p) => p.id === i.projectId)?.name, i.due && dueLabel(i.due, today), i.hours > 0 && fmtMinutes(Math.round(i.hours * 60))].filter(Boolean).join(' · ')
  const flag = (i: PlanItem) => (i.priority === 'alta' ? <Flag className="prio-flag prio-alta" aria-label="Prioridad alta" /> : null)

  return (
    <section className="panel sprint-panel" aria-label="Sprint de la semana">
      <div className="panel-heading">
        <h3><Rocket className="inline-icon" /> Sprint <small>del {short(id)} al {short(sprintEnd(id))}</small></h3>
        <span className="panel-links">
          {total > 0 && <button className="text-button" onClick={() => onCommit(proposal.map((i) => i.id))} title="Vuelve a armarlo con lo que vence y lo más prioritario del backlog"><RefreshCw /> Rearmar</button>}
          <button className="text-button" onClick={onReview}>Revisión del sprint</button>
        </span>
      </div>

      {total === 0 ? (
        proposal.length === 0 ? <p className="muted-line">Backlog vacío: anotá lo que tenés que hacer y la app arma el sprint sola.</p> : <>
          <p className="muted-line">La app te propone esto: lo que vence esta semana y lo más prioritario del backlog. Confirmalo o ajustalo desde el backlog con <Rocket className="inline-icon" />.</p>
          <ol className="sprint-list is-proposal">{proposal.map((i) => <li key={i.id}><span>{flag(i)}{i.text}</span>{meta(i) && <small>{meta(i)}</small>}</li>)}</ol>
          <button className="primary-button" onClick={() => onCommit(proposal.map((i) => i.id))}><Rocket /> Arrancar sprint con {proposal.length}</button>
        </>
      ) : <>
        <div className="sprint-progress"><span className="thin-track big"><span style={{ width: `${Math.round((done.length / total) * 100)}%` }} /></span><b>{done.length} de {total}</b></div>
        <ol className="sprint-list">
          {open.map((i) => (
            <li key={i.id}>
              <button className="sprint-main" onClick={() => onStart(i)} disabled={running} title={running ? 'Ya hay una tarea en curso' : 'Empezar'}><span>{flag(i)}{i.text}</span>{meta(i) && <small>{meta(i)}</small>}</button>
              <button className="icon-button" onClick={() => onDone(i)} aria-label={`Marcar “${i.text}” como hecha`} title="Hecha, sin cronometrar"><Check /></button>
              <button className="icon-button" onClick={() => onStart(i)} disabled={running} aria-label={`Empezar “${i.text}”`} title="Empezar"><Play /></button>
              <button className="icon-button" onClick={() => onRemove(i)} aria-label={`Sacar “${i.text}” del sprint`} title="Sacar del sprint (vuelve al backlog)"><X /></button>
            </li>
          ))}
          {done.map((i) => <li key={i.id} className="is-done"><span className="sprint-main"><span><Check className="inline-icon" /> {i.text}</span></span></li>)}
        </ol>
        {open.length === 0 && <p className="muted-line">¡Sprint completo! Sumá algo del backlog con <Rocket className="inline-icon" /> o esperá a la revisión.</p>}
      </>}
    </section>
  )
}

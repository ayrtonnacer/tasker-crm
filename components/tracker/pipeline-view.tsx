'use client'

import { Check, Pencil, Plus, X } from 'lucide-react'
import { PIPELINE, PROJECT_STAGES, fmtHours, type Client, type Project, type ProjectStatus, type Task } from '@/lib/game'
import { daysInStage, entrySeconds, funnel } from '@/lib/pipeline'
import { projectStatus } from '@/lib/game'

type Props = {
  projects: Project[]
  clients: Client[]
  tasks: Task[]
  today: string
  onMove: (p: Project, status: ProjectStatus) => void
  onEdit: (p: Project) => void
  onNew: () => void
}

// Tablero de postulaciones: los proyectos que todavía no son tuyos, por etapa (como los deals de un CRM).
export function PipelineView({ projects, clients, tasks, today, onMove, onEdit, onNew }: Props) {
  const f = funnel(projects)
  const label = (id: ProjectStatus) => PROJECT_STAGES.find((s) => s.id === id)!.label
  const next: Partial<Record<ProjectStatus, ProjectStatus>> = { postulado: 'examen', examen: 'espera' }

  return (
    <div className="pipeline">
      <div className="pipeline-head">
        <span>
          {f.applied === 0 ? 'Todavía no cargaste postulaciones.' : <>Te postulaste a <b>{f.applied}</b> · <b>{f.waiting}</b> esperando · <b>{f.accepted}</b> aceptada{f.accepted === 1 ? '' : 's'} · <b>{f.rejected}</b> rechazada{f.rejected === 1 ? '' : 's'}{f.avgDays !== null && <> · responden en <b>{f.avgDays}</b> día{f.avgDays === 1 ? '' : 's'}</>}</>}
        </span>
        <button className="primary-button" onClick={onNew}><Plus /> Postulación</button>
      </div>
      <div className="pipeline-board">
        {PIPELINE.map((stage) => {
          const items = projects.filter((p) => projectStatus(p) === stage)
          return (
            <div className="pipeline-col" key={stage}>
              <h4>{label(stage)} <small>{items.length}</small></h4>
              {items.length === 0 && <p className="muted-line">Vacío</p>}
              {items.map((p) => {
                const owner = clients.find((c) => c.id === p.clientId)
                const days = daysInStage(p, today)
                const cost = entrySeconds(p, tasks)
                const to = next[stage]
                return (
                  <div className="pipeline-card" key={p.id}>
                    <div className="pipeline-card-top"><i className="dot" style={{ background: p.color }} /><strong>{p.name}</strong><button className="icon-button" onClick={() => onEdit(p)} aria-label={`Editar ${p.name}`} title="Editar"><Pencil /></button></div>
                    <small>{owner?.name ?? 'Sin plataforma'}{days !== null && ` · hace ${days} día${days === 1 ? '' : 's'}`}{cost > 0 && ` · ${fmtHours(cost)} de examen`}</small>
                    <div className="pipeline-actions">
                      {to && <button className="ghost-button" onClick={() => onMove(p, to)}>{to === 'examen' ? 'Hacer examen' : 'Ya lo hice'}</button>}
                      <button className="ghost-button ok" onClick={() => onMove(p, 'activo')} title="Te aceptaron: pasa a Activo"><Check /> Entré</button>
                      <button className="ghost-button danger-text" onClick={() => onMove(p, 'rechazado')} title="No pasaste o no te aceptaron"><X /> Rechazado</button>
                    </div>
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>
    </div>
  )
}

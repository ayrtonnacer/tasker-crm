'use client'

import { BookOpen, CircleSlash, ExternalLink, Play } from 'lucide-react'
import { AI_POLICIES, OTHERS_POLICIES, PLATFORM_ROLES, fmtShort } from '@/lib/game'
import type { TodayRow } from '@/lib/stack'

type Props = {
  rows: TodayRow[]
  running: boolean
  onToggleEmpty: (clientId: string) => void
  onPick: (projectId: string) => void
  /** Guía "Mi rutina de trabajo" de la wiki, si la escribiste. */
  guide: { id: string; title: string } | null
  onOpenGuide: (id: string) => void
}

// Rutina de la mañana: tus plataformas activas de la que mejor paga a la que menos. Entrás, y si no hay tareas la marcás y pasás a la siguiente.
export function TodayPlatforms({ rows, running, onToggleEmpty, onPick, guide, onOpenGuide }: Props) {
  if (!rows.length) return null
  const allEmpty = rows.every((r) => r.empty)
  const next = rows.find((r) => !r.empty)
  return (
    <section className="today-platforms" aria-label="Por dónde empezar hoy">
      <div className="panel-heading">
        <h3>Por dónde empezar hoy</h3>
        <span className="panel-links">{guide && <button className="text-button" onClick={() => onOpenGuide(guide.id)} title={guide.title}><BookOpen /> Mi rutina</button>}</span>
      </div>
      <ol>
        {rows.map((r) => {
          const role = PLATFORM_ROLES.find((x) => x.id === r.client.role)
          const rules = [r.client.ai && r.client.ai !== 'si' ? AI_POLICIES.find((a) => a.id === r.client.ai)!.label : '', r.client.others && r.client.others !== 'si' ? OTHERS_POLICIES.find((a) => a.id === r.client.others)!.label : '', r.client.tracker ?? ''].filter(Boolean)
          return (
            <li key={r.client.id} className={`${r.empty ? 'is-empty' : ''} ${r === next ? 'is-next' : ''}`}>
              <i className="dot" style={{ background: r.client.color }} />
              <span className="tp-name">
                <b>{r.client.name}</b>
                {role && <span className="role-pill" title={role.help}>{role.label}</span>}
                {r.rate > 0 && <small>US$ {fmtShort(r.rate)}/h</small>}
                {r.workedToday && <small className="tp-ok">ya trabajaste hoy</small>}
                {rules.length > 0 && <small className="tp-rules" title="Reglas del contrato (editalas en la ficha)">{rules.join(' · ')}</small>}
              </span>
              {r.client.url && <a className="ghost-button" href={r.client.url} target="_blank" rel="noreferrer noopener" title={r.client.url}><ExternalLink /> Entrar</a>}
              {r.projectId && !r.empty && <button className="ghost-button" disabled={running} onClick={() => onPick(r.projectId!)} title="Elegir su proyecto en el timer"><Play /> Taskear</button>}
              <button className={`ghost-button ${r.empty ? 'seg-on' : ''}`} onClick={() => onToggleEmpty(r.client.id)} aria-pressed={r.empty} title={r.empty ? 'Desmarcar: sí hay tareas' : 'Entraste y no hay tareas hoy: pasá a la siguiente'}><CircleSlash /> {r.empty ? 'Sin tareas hoy' : 'Sin tareas'}</button>
            </li>
          )
        })}
      </ol>
      {allEmpty && <p className="muted-line">Ninguna tiene tareas hoy. Usá el bloque para aprender (Python, un assessment pendiente) o descansá: no te quedes refrescando la cola.</p>}
    </section>
  )
}

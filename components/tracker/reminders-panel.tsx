import { CalendarClock, Play } from 'lucide-react'
import type { PlanItem, Project } from '@/lib/game'
import { dueLabel, reminders } from '@/lib/plan'

type Props = { plan: PlanItem[]; projects: Project[]; today: string; onPick: (i: PlanItem) => void }

// Recordatorio en Inicio: lo vencido y lo de hoy arriba, después lo próximo y un poco del resto del backlog.
export function RemindersPanel({ plan, projects, today, onPick }: Props) {
  const r = reminders(plan, today)
  const rows = [
    ...r.overdue.map((i) => ({ i, tone: 'late' })),
    ...r.today.map((i) => ({ i, tone: 'today' })),
    ...r.soon.map((i) => ({ i, tone: 'soon' })),
    ...r.later.slice(0, Math.max(0, 5 - r.overdue.length - r.today.length - r.soon.length)).map((i) => ({ i, tone: 'later' })),
  ].slice(0, 8)
  if (!rows.length) return null
  const hidden = r.overdue.length + r.today.length + r.soon.length + r.later.length - rows.length
  return (
    <section className="reminders" aria-label="Pendientes">
      <h3><CalendarClock /> Pendientes{r.overdue.length + r.today.length > 0 && <small>{r.overdue.length + r.today.length} para hoy</small>}</h3>
      <ul>
        {rows.map(({ i, tone }) => {
          const p = projects.find((x) => x.id === i.projectId)
          return (
            <li key={i.id} className={`reminder-${tone}`}>
              <button className="reminder-main" onClick={() => onPick(i)} title="Cargar en el timer">
                <span>{i.text}</span>
                <small>{[p?.name, i.due && dueLabel(i.due, today)].filter(Boolean).join(' · ')}</small>
              </button>
              <button className="icon-button" onClick={() => onPick(i)} aria-label={`Cargar “${i.text}” en el timer`} title="Cargar en el timer"><Play /></button>
            </li>
          )
        })}
      </ul>
      {hidden > 0 && <p className="reminders-more">y {hidden} más en Tareas</p>}
    </section>
  )
}

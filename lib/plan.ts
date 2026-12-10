import type { PlanItem } from './game'

const DAY = /^\d{4}-\d{2}-\d{2}$/

const dayDiff = (a: string, b: string) => Math.round((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 86_400_000)

/** Pendientes por fecha límite: primero lo vencido, después lo de más cerca; lo que no tiene fecha va al final. */
export function byDue(a: PlanItem, b: PlanItem): number {
  const da = a.due && DAY.test(a.due) ? a.due : '9999-99-99'
  const db = b.due && DAY.test(b.due) ? b.due : '9999-99-99'
  return da.localeCompare(db)
}

export type Reminders = { overdue: PlanItem[]; today: PlanItem[]; soon: PlanItem[]; later: PlanItem[] }

/** Qué mostrar en Inicio: vencidas, de hoy, próximas (hasta `horizon` días) y el resto del backlog. */
export function reminders(plan: PlanItem[], today: string, horizon = 7): Reminders {
  const out: Reminders = { overdue: [], today: [], soon: [], later: [] }
  for (const i of plan.filter((p) => !p.done).sort(byDue)) {
    if (!i.due || !DAY.test(i.due)) out.later.push(i)
    else if (i.due < today) out.overdue.push(i)
    else if (i.due === today) out.today.push(i)
    else if (dayDiff(i.due, today) <= horizon) out.soon.push(i)
    else out.later.push(i)
  }
  return out
}

/** "vence hoy", "venció ayer", "vence en 3 días", "vence el 12/12". */
export function dueLabel(due: string, today: string): string {
  const d = dayDiff(due, today)
  if (d === 0) return 'vence hoy'
  if (d === 1) return 'vence mañana'
  if (d === -1) return 'venció ayer'
  if (d < 0) return `venció hace ${-d} días`
  if (d <= 7) return `vence en ${d} días`
  const [, m, day] = due.split('-')
  return `vence el ${+day}/${+m}`
}

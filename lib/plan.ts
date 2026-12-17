import type { PlanItem, Priority } from './game'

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

// ---- Hoy y "tu próxima tarea" ----

type Plannable = { date?: string; due?: string; done?: boolean; priority?: Priority }
const validDay = (d?: string) => (d && DAY.test(d) ? d : '')

/** 0 vencida · 1 vence hoy · 2 planeada para hoy (o de un día anterior que no se hizo) · 3 con fecha límite futura · 4 sin fecha. */
export function rank(i: Plannable, today: string): number {
  const due = validDay(i.due)
  if (due && due < today) return 0
  if (due && due === today) return 1
  const date = validDay(i.date)
  if (date && date <= today) return 2
  return due ? 3 : 4
}

/** alta 0 · normal 1 · baja 2. */
export const priorityWeight = (p?: Priority): number => (p === 'alta' ? 0 : p === 'baja' ? 2 : 1)

/** Normal → alta → baja → normal (el botón de la bandera). */
export const nextPriority = (p?: Priority): Priority | undefined => (p === undefined ? 'alta' : p === 'alta' ? 'baja' : undefined)

export const PRIORITY_LABEL: Record<Priority | 'normal', string> = { alta: 'Prioridad alta', normal: 'Prioridad normal', baja: 'Prioridad baja' }

/**
 * Los pendientes en el orden en que conviene hacerlos. Lo que vence (o venció) primero, porque una fecha límite no espera;
 * después la prioridad; a igual prioridad, lo planeado para hoy, la fecha límite más cercana y lo anotado primero.
 */
export function prioritized<T extends Plannable>(plan: T[], today: string): T[] {
  return plan
    .filter((i) => !i.done)
    .map((item, n) => ({ item, n, r: rank(item, today), w: priorityWeight(item.priority), due: validDay(item.due) || '9999-99-99' }))
    .sort((a, b) => Number(a.r > 1) - Number(b.r > 1) || a.w - b.w || a.r - b.r || a.due.localeCompare(b.due) || a.n - b.n)
    .map((x) => x.item)
}

/** Límite WIP: cuántas cosas conviene tener para hoy a la vez. Más que esto se ve en Inicio como aviso, no se bloquea. */
export const WIP_TODAY = 3

/** "!" al principio o al final marca el pendiente como prioridad alta: "!mandar el examen" o "mandar el examen !". */
export function parsePriority(raw: string): { text: string; priority?: Priority } {
  const t = raw.trim()
  const m = t.match(/^!+\s*(.+)$/) ?? t.match(/^(.+?)\s+!+$/)
  return m ? { text: m[1].trim(), priority: 'alta' } : { text: t }
}

/** Lo de Hoy: vencido, con fecha límite hoy o planeado para hoy. */
export const todayList = <T extends Plannable>(plan: T[], today: string): T[] => prioritized(plan, today).filter((i) => rank(i, today) <= 2)

/** Lo que conviene hacer ahora: el primero de Hoy o, si no hay nada, el primero del backlog. */
export const nextTask = <T extends Plannable>(plan: T[], today: string): T | null => todayList(plan, today)[0] ?? prioritized(plan, today)[0] ?? null

/** Minutos estimados de una lista de pendientes. */
export const plannedMinutes = (list: { hours?: number }[]): number => Math.round(list.reduce((s, i) => s + Math.max(0, i.hours || 0), 0) * 60)

export function fmtMinutes(m: number): string {
  if (m < 60) return `${m}m`
  return m % 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m / 60}h`
}

/** Marca como hecho sin cronometrar: queda el día en que se hizo. */
export const markDone = (i: PlanItem, today: string): PlanItem => ({ ...i, done: true, doneAt: today })

/** Cuántos pendientes se marcaron como hechos hoy. */
export const doneTodayCount = (plan: PlanItem[], today: string): number => plan.filter((i) => i.done && i.doneAt === today).length

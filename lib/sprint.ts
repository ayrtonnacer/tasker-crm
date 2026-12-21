// Sprint: lo que te comprometés a hacer del backlog hasta la próxima revisión (la "revisión del sprint").
// La app lo arma sola (`proposeSprint`) y vos lo confirmás o lo ajustás. Se guarda en cada pendiente (`PlanItem.sprint`
// = día en que arranca el sprint), así viaja en metas.md sin un archivo nuevo y los datos viejos se siguen leyendo.
import type { PlanItem } from './game'
import { lastReviewDay } from './review'
import { prioritized } from './plan'

/** Cuántos pendientes entran en un sprint si no hay fechas límite que obliguen a más. */
export const SPRINT_SIZE = 5

const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** Id del sprint en curso: el último día de revisión en o antes de hoy. */
export const sprintId = (today: string, reviewDay?: number) => lastReviewDay(today, reviewDay)

/** Último día del sprint (el día antes de la próxima revisión). */
export const sprintEnd = (id: string) => addDays(id, 6)

/** Los pendientes del sprint (hechos y por hacer), en el orden en que conviene hacerlos. */
export function sprintItems(plan: PlanItem[], id: string, today: string): { open: PlanItem[]; done: PlanItem[] } {
  const mine = plan.filter((i) => i.sprint === id)
  return { open: prioritized(mine, today), done: mine.filter((i) => i.done) }
}

/**
 * Propuesta de sprint: todo lo que vence antes de que termine (una fecha límite no espera) y, después, lo que sigue en
 * el orden del backlog (vencido, prioridad, fecha) hasta `SPRINT_SIZE`. Lo que quedó sin hacer del sprint anterior
 * sigue en el backlog, así que vuelve a entrar con su prioridad.
 */
export function proposeSprint(plan: PlanItem[], id: string, today: string, size = SPRINT_SIZE): PlanItem[] {
  const end = sprintEnd(id)
  const ordered = prioritized(plan, today)
  const forced = ordered.filter((i) => i.due && i.due <= end)
  const rest = ordered.filter((i) => !forced.includes(i)).slice(0, Math.max(0, size - forced.length))
  return [...forced, ...rest]
}

/** Arma el sprint `id` con esos pendientes: los marca y saca del sprint a los que no están (sólo los no hechos). */
export function commitSprint(plan: PlanItem[], id: string, ids: string[]): PlanItem[] {
  const pick = new Set(ids)
  return plan.map((i) => {
    if (pick.has(i.id) && !i.done) return { ...i, sprint: id }
    if (i.sprint === id && !i.done && !pick.has(i.id)) { const { sprint: _s, ...rest } = i; return rest }
    return i
  })
}

/** Mete o saca un pendiente del sprint. */
export function toggleSprint(i: PlanItem, id: string): PlanItem {
  if (i.sprint === id) { const { sprint: _s, ...rest } = i; return rest }
  return { ...i, sprint: id }
}

/** El sprint anterior (una semana antes). */
export const prevSprintId = (id: string) => addDays(id, -7)

/**
 * Cómo queda el sprint al cerrar la revisión: lo que ya metiste a mano se queda y se completa con la propuesta
 * (lo que vence y lo más prioritario) hasta `size`. Las fechas límite entran igual aunque se pase.
 */
export function fillSprint(plan: PlanItem[], id: string, today: string, size = SPRINT_SIZE): PlanItem[] {
  const mine = prioritized(plan.filter((i) => i.sprint === id), today)
  const rest = proposeSprint(plan.filter((i) => i.sprint !== id), id, today, Math.max(0, size - mine.length))
  return [...mine, ...rest]
}

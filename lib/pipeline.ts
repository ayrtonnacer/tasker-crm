// Embudo de proyectos: postulaciones, exámenes y cuánto tardan en responder. Funciones puras.
import { PIPELINE, clientStatus, isPipeline, projectStatus, type Client, type PlanItem, type Project, type ProjectStatus, type Task } from './game'

/** Días hasta el recordatorio de "ver el resultado" cuando un proyecto pasa a Esperando resultado. */
export const FOLLOW_UP_DAYS = 5

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export const daysBetween = (a: string, b: string): number => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000)

/** Pendiente para el backlog: acordarse de ver el resultado de una postulación. */
export function followUpItem(project: Pick<Project, 'id' | 'name'>, clientName: string | null, today: string, id: string): PlanItem {
  return { id, date: '', text: `Ver resultado: ${project.name}${clientName ? ` (${clientName})` : ''}`, projectId: project.id, hours: 0, done: false, due: addDays(today, FOLLOW_UP_DAYS) }
}

/** Fecha en que el proyecto entró por última vez a esa etapa ('' si no hay registro). */
export function statusDate(p: Project, status: ProjectStatus): string {
  const h = [...(p.history ?? [])].reverse().find((x) => x.status === status)
  return h?.date ?? ''
}

/** Días que lleva en la etapa actual (null si no hay fecha registrada). */
export function daysInStage(p: Project, today: string): number | null {
  const d = statusDate(p, projectStatus(p))
  return d ? Math.max(0, daysBetween(d, today)) : null
}

const ENTERED: ProjectStatus[] = ['activo', 'sin_tareas', 'pausado', 'terminado']

/** ¿Pasó por el proceso de entrada? Sí si está o estuvo en una etapa de pipeline, o si lo rechazaron. */
export function wentThroughPipeline(p: Project): boolean {
  return isPipeline(p) || projectStatus(p) === 'rechazado' || (p.history ?? []).some((h) => PIPELINE.includes(h.status))
}

export type Funnel = { applied: number; waiting: number; accepted: number; rejected: number; avgDays: number | null }

/** Postulaciones: cuántas, cuántas esperan, cuántas te aceptaron o rechazaron y cuántos días tardan en responder. */
export function funnel(projects: Project[]): Funnel {
  const mine = projects.filter(wentThroughPipeline)
  const waiting = mine.filter(isPipeline).length
  const rejected = mine.filter((p) => projectStatus(p) === 'rechazado').length
  const accepted = mine.filter((p) => !isPipeline(p) && projectStatus(p) !== 'rechazado').length
  const waits: number[] = []
  for (const p of mine) {
    const h = p.history ?? []
    const start = h.find((x) => PIPELINE.includes(x.status))
    const end = h.find((x) => (ENTERED.includes(x.status) || x.status === 'rechazado') && (!start || x.date >= start.date))
    if (start && end && start.date && end.date) waits.push(daysBetween(start.date, end.date))
  }
  return { applied: mine.length, waiting, accepted, rejected, avgDays: waits.length ? Math.round(waits.reduce((s, n) => s + n, 0) / waits.length) : null }
}

/** El día en que entraste a trabajar en el proyecto ('' si todavía no). */
const enteredDate = (p: Project): string => (p.history ?? []).find((h) => ENTERED.includes(h.status))?.date ?? ''

/**
 * Tus postulaciones con fecha: una por proyecto (la primera vez que entró al embudo) y una por plataforma a la que
 * aplicaste, salvo que ese mismo día ya cuente un proyecto suyo (es la misma postulación).
 */
export function applicationDates(projects: Project[], clients: Client[]): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const p of projects) {
    const date = (p.history ?? []).find((h) => PIPELINE.includes(h.status))?.date
    if (!date) continue
    out.push(date)
    if (p.clientId) seen.add(`${p.clientId}:${date}`)
  }
  for (const c of clients) {
    const date = (c.history ?? []).find((h) => h.status === 'aplicado')?.date
    if (date && !seen.has(`${c.id}:${date}`)) out.push(date)
  }
  return out.sort()
}

/** Exámenes con fecha: `done` = lo rendiste (pasó a esperando resultado, o directo a un resultado); `passed` = te aceptaron. */
export function examDates(projects: Project[]): { done: string[]; passed: string[] } {
  const done: string[] = []
  const passed: string[] = []
  for (const p of projects) {
    const h = p.history ?? []
    const exam = h.findIndex((x) => x.status === 'examen')
    const wait = h.findIndex((x) => x.status === 'espera')
    if (exam < 0 && wait < 0) continue
    const sent = wait >= 0 ? h[wait] : h.slice(exam + 1).find((x) => ENTERED.includes(x.status) || x.status === 'rechazado')
    if (sent?.date) done.push(sent.date)
    const start = exam >= 0 && wait >= 0 ? Math.min(exam, wait) : Math.max(exam, wait)
    const ok = h.slice(start + 1).find((x) => ENTERED.includes(x.status))
    if (ok?.date) passed.push(ok.date)
  }
  return { done, passed }
}

/** ¿Lo registrado ese día en el proyecto fue para entrar (examen, onboarding) y no trabajo pago? */
export function isEntryWork(p: Project, date: string): boolean {
  const entered = enteredDate(p)
  return wentThroughPipeline(p) && (!entered || date < entered)
}

/**
 * Segundos que te costó entrar a un proyecto: lo registrado antes de que pasara a activo (exámenes, onboarding).
 * Un proyecto que arrancó directo en activo no tiene costo de entrada.
 */
export function entrySeconds(p: Project, tasks: Pick<Task, 'projectId' | 'date' | 'seconds'>[]): number {
  const own = tasks.filter((t) => t.projectId === p.id)
  const active = (p.history ?? []).find((h) => ENTERED.includes(h.status))
  if (active?.date) return own.filter((t) => t.date < active.date).reduce((s, t) => s + t.seconds, 0)
  return wentThroughPipeline(p) && !active ? own.reduce((s, t) => s + t.seconds, 0) : 0
}

/**
 * Procesos abiertos: proyectos postulados, en examen o esperando resultado, más plataformas donde aplicaste y no te
 * respondieron todavía. "En vista" no cuenta: todavía no hiciste nada.
 */
export const openProcesses = (clients: Client[], projects: Project[]) =>
  projects.filter(isPipeline).length + clients.filter((c) => ['aplicado', 'evaluacion', 'onboarding'].includes(clientStatus(c))).length

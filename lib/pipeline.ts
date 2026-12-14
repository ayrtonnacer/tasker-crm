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

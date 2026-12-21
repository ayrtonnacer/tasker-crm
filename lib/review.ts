// Revisión semanal: 20-30 minutos para mirar todo el negocio y dejar el backlog de la semana armado. Funciones puras.
import { isPipeline, projectStatus, type Client, type Contact, type Payment, type PlanItem, type Project, type Settings, type Signal } from './game'
import type { Health } from './health'
import { rank } from './plan'
import { daysInStage, openProcesses } from './pipeline'
import { radarRanking, recentSignals, staleContacts } from './radar'

export const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
/** Domingo por defecto. */
export const DEFAULT_REVIEW_DAY = 0

const weekday = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay()

/** Último día de revisión (el día elegido de la semana) en o antes de hoy. */
export function lastReviewDay(today: string, day = DEFAULT_REVIEW_DAY): string {
  const d = new Date(`${today}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - ((weekday(today) - day + 7) % 7))
  return d.toISOString().slice(0, 10)
}

/** Toca revisar si nunca revisaste o si la última fue antes del último día de revisión. */
export const reviewDue = (last: string | null | undefined, today: string, day = DEFAULT_REVIEW_DAY) => !last || last < lastReviewDay(today, day)

export type StepAction = 'semaforo' | 'radar' | 'postulaciones' | 'pagos' | 'tareas'
export type ReviewStep = {
  id: string
  title: string
  detail: string
  /** Cosas que piden atención en este paso (0 = está todo en orden). */
  count: number
  items?: string[]
  /** Para los ítems que se pueden mandar al backlog: ítem → texto del pendiente. */
  todos?: Record<string, string>
  todo?: string
  go?: StepAction
}

type Input = { health: Health; clients: Client[]; projects: Project[]; payments: Payment[]; plan: PlanItem[]; contacts: Contact[]; signals: Signal[]; settings: Settings; today: string }

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export function weeklyReview({ health, clients, projects, payments, plan, contacts, signals, settings, today }: Input): ReviewStep[] {
  const alerts = health.signals.filter((s) => s.level !== 'info')
  const stale = staleContacts(contacts, today)
  const week = recentSignals(signals, today, 7)
  const top = radarRanking({ clients, contacts, signals, today }).filter((r) => !r.mine && r.score > 0).slice(0, 3)
  const open = projects.filter(isPipeline)
  const slow = open.filter((p) => (daysInStage(p, today) ?? 0) >= 5)
  const unpaid = payments.filter((p) => !p.paid && p.amount > 0)
  const pending = plan.filter((p) => !p.done)
  const overdue = pending.filter((p) => rank(p, today) === 0)
  const processes = openProcesses(clients, projects)
  const missing = Math.max(0, (settings.minProcesses ?? 0) - processes)

  return [
    {
      id: 'semaforo', title: 'Semáforo', go: 'semaforo',
      detail: alerts.length ? `${health.headline}. Mandá al backlog lo que vayas a hacer esta semana.` : 'Sin alertas: tus cuentas tienen trabajo y la tarifa está bien.',
      count: alerts.length, items: alerts.map((s) => s.title), todos: Object.fromEntries(alerts.filter((s) => s.todo).map((s) => [s.title, s.todo!])),
    },
    {
      id: 'gente', title: 'Gente', go: 'radar',
      detail: stale.length ? 'Abrí sus perfiles de LinkedIn: ¿siguen en la misma plataforma? Marcá “Revisé” o “Se mudó”.' : contacts.length ? 'Ya revisaste a todos este mes.' : 'Todavía no anotaste a nadie. Sumá ex compañeros y AI trainers que sigas.',
      count: stale.length, items: stale.slice(0, 6).map((c) => `${c.name}${c.platform ? ` (${c.platform})` : ''}`),
    },
    {
      id: 'mercado', title: 'Mercado', go: 'radar',
      detail: `Leé tus fuentes (newsletters, subreddits, Discord) y anotá como señal lo que te diga algo. Esta semana anotaste ${plural(week.length, 'señal', 'señales')}.`,
      count: 0, items: top.map((r) => `Para mirar: ${r.name}`),
    },
    {
      id: 'postulaciones', title: 'Postulaciones', go: 'postulaciones',
      detail: missing > 0 ? `Tenés ${plural(processes, 'proceso abierto', 'procesos abiertos')}: te faltan ${missing} para el mínimo de ${settings.minProcesses}.` : `Tenés ${plural(processes, 'proceso abierto', 'procesos abiertos')}.${slow.length ? ' Seguí las que llevan días quietas.' : ''}`,
      count: missing + slow.length, items: slow.map((p) => `${p.name}: ${daysInStage(p, today)} días en ${projectStatus(p) === 'examen' ? 'examen' : projectStatus(p) === 'espera' ? 'espera' : 'postulado'}`),
      todo: missing > 0 ? `Postularme a ${missing} proyectos o plataformas` : undefined,
    },
    {
      id: 'pagos', title: 'Pagos', go: 'pagos',
      detail: `${unpaid.length ? 'Confirmá cuáles llegaron y reclamá los atrasados.' : 'No hay pagos pendientes.'} Retirá el saldo de las billeteras y pasá los dólares a tu cuenta en USD (hay 20 días hábiles para ingresarlos).`,
      count: unpaid.length, items: unpaid.slice(0, 5).map((p) => `${p.label} · US$ ${p.amount}`),
    },
    {
      id: 'backlog', title: 'Backlog', go: 'tareas',
      detail: overdue.length ? 'Hay tareas vencidas: hacelas, cambiales la fecha o borralas.' : `${plural(pending.length, 'tarea pendiente', 'tareas pendientes')}. Elegí las 3 más importantes de la semana.`,
      count: overdue.length, items: overdue.slice(0, 5).map((p) => p.text),
    },
  ]
}

/** Una línea del informe: algo que pide atención, con su tarea para el sprint o a dónde ir a verlo. */
export type ReportItem = { key: string; step: string; text: string; todo?: string; go?: StepAction }

/**
 * El informe del sprint en una lista corta: cada cosa que pide atención en una línea (no un paso con su explicación),
 * y los pasos que están en orden juntos en una sola línea (`calm`). `skip` saca textos que ya se muestran aparte
 * (la restricción, arriba de todo).
 */
export function reportItems(steps: ReviewStep[], skip: string[] = []): { alerts: ReportItem[]; calm: string[] } {
  const alerts: ReportItem[] = []
  const calm: string[] = []
  for (const s of steps) {
    if (s.count <= 0) { calm.push(s.title); continue }
    const items = (s.items ?? []).filter((it) => !skip.includes(it))
    let usedTodo = false
    items.forEach((it) => {
      const todo = s.todos?.[it] ?? (items.length === 1 && !s.todos ? s.todo : undefined)
      if (todo && todo === s.todo) usedTodo = true
      alerts.push({ key: `${s.id}:${it}`, step: s.title, text: it, todo, go: s.go })
    })
    // Lo que el paso pide sin un ítem propio (por ejemplo, postulaciones que faltan para el mínimo).
    if (s.todo && !usedTodo) alerts.push({ key: s.id, step: s.title, text: s.detail.split(/(?<=\.)\s/)[0], todo: s.todo, go: s.go })
    else if (!items.length && !s.todo && !(s.items ?? []).length) alerts.push({ key: s.id, step: s.title, text: s.detail.split(/(?<=\.)\s/)[0], go: s.go })
  }
  return { alerts, calm }
}

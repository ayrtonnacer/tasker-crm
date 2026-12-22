// Tu stack de plataformas: rol de cada una, por dónde empezar el día, qué tan confiable es su volumen y las reglas
// que protegen las cuentas (un solo timer a la vez, techo de horas, fecha de salida). Funciones puras.
import { billingOf, clientStatus, paymentClientId, paymentKind, projectStatus, type Client, type Payment, type PlatformRole, type Project, type Task } from './game'
import { clientTasks, concentration, type Share } from './finance'
import { addDays, daysBetween } from './pipeline'

const r1 = (n: number) => Math.round(n * 10) / 10
const r2 = (n: number) => Math.round(n * 100) / 100

/** Días marcados como "sin tareas" que se guardan: más viejos no se usan para nada. */
export const EMPTY_KEEP_DAYS = 90

/** Marca (o desmarca) que hoy entraste a la plataforma y no había tareas. Poda las marcas viejas. */
export function toggleEmpty(c: Client, today: string): Client {
  const from = addDays(today, -(EMPTY_KEEP_DAYS - 1))
  const cur = (c.emptyDays ?? []).filter((d) => d >= from)
  return { ...c, emptyDays: cur.includes(today) ? cur.filter((d) => d !== today) : [...cur, today].sort() }
}

/** El proyecto andando que mejor paga por hora en la plataforma (null si no hay ninguno por hora). */
export function bestProject(c: Client, projects: Project[]): Project | null {
  return projects
    .filter((p) => p.clientId === c.id && billingOf(p) === 'hora' && ['activo', 'sin_tareas'].includes(projectStatus(p)))
    .reduce<Project | null>((m, p) => (!m || p.rate > m.rate ? p : m), null)
}

const ROLE_ORDER: Record<PlatformRole, number> = { earner: 0, directo: 0, unicornio: 1, ancla: 2 }

export type TodayRow = { client: Client; projectId: string | null; rate: number; empty: boolean; workedToday: boolean }

/**
 * Por dónde empezar hoy: las plataformas activas, de la que mejor paga a la que menos (a igual tarifa, Earner antes
 * que Unicornio y Ancla). Las que ya marcaste sin tareas hoy van al final.
 */
export function todayOrder(clients: Client[], projects: Project[], tasks: Task[], today: string): TodayRow[] {
  return clients
    .filter((c) => clientStatus(c) === 'activo')
    .map((c) => ({
      client: c,
      projectId: bestProject(c, projects)?.id ?? null,
      rate: bestProject(c, projects)?.rate ?? 0,
      empty: (c.emptyDays ?? []).includes(today),
      workedToday: clientTasks(c, projects, tasks).some((t) => t.date === today),
    }))
    .sort((a, b) => Number(a.empty) - Number(b.empty) || b.rate - a.rate || ROLE_ORDER[a.client.role ?? 'earner'] - ROLE_ORDER[b.client.role ?? 'earner'] || a.client.name.localeCompare(b.client.name))
}

export type Availability = { worked: number; empty: number; pct: number | null }

/** De los días que fuiste a buscar tareas en los últimos `days`, en cuántos había. */
export function availability(c: Client, ts: Task[], today: string, days = 30): Availability {
  const from = addDays(today, -(days - 1))
  const worked = new Set(ts.filter((t) => t.date >= from && t.date <= today).map((t) => t.date))
  const empty = new Set((c.emptyDays ?? []).filter((d) => d >= from && d <= today && !worked.has(d)))
  const total = worked.size + empty.size
  return { worked: worked.size, empty: empty.size, pct: total ? Math.round((worked.size / total) * 100) : null }
}

/** Semanas sin ninguna tarea en las últimas `weeks` (sólo cuentan las semanas desde que estás en la plataforma). */
export function emptyWeeks(ts: Task[], start: string, today: string, weeks = 13): { empty: number; total: number } {
  let empty = 0
  let total = 0
  for (let w = 0; w < weeks; w++) {
    const to = addDays(today, -7 * w)
    const from = addDays(to, -6)
    if (start && to < start) break
    total++
    if (!ts.some((t) => t.date >= from && t.date <= to)) empty++
  }
  return { empty, total }
}

export type Overlap = { date: string; a: Task; b: Task; minutes: number }

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

/**
 * Tareas facturables que se pisan en el tiempo: la misma hora cobrada dos veces. Es causa de descuentos y de baja en
 * las plataformas (todas piden que la hora registrada sea trabajo activo en esa tarea). Sólo mira las que tienen hora de inicio.
 */
export function overlaps(tasks: Task[], from: string, today: string, minMinutes = 2): Overlap[] {
  const byDay = new Map<string, Task[]>()
  for (const t of tasks) {
    if (!t.billable || !t.start || t.date < from || t.date > today || t.seconds <= 0) continue
    byDay.set(t.date, [...(byDay.get(t.date) ?? []), t])
  }
  const out: Overlap[] = []
  for (const [date, ts] of byDay) {
    const sorted = [...ts].sort((x, y) => toMin(x.start!) - toMin(y.start!))
    for (let i = 0; i < sorted.length; i++) {
      const endI = toMin(sorted[i].start!) + sorted[i].seconds / 60
      for (let j = i + 1; j < sorted.length; j++) {
        const sj = toMin(sorted[j].start!)
        if (sj >= endI) break
        const minutes = Math.round(Math.min(endI, sj + sorted[j].seconds / 60) - sj)
        if (minutes >= minMinutes) out.push({ date, a: sorted[i], b: sorted[j], minutes })
      }
    }
  }
  return out.sort((x, y) => y.date.localeCompare(x.date))
}

/** Horas registradas en los últimos 7 días (hoy incluido). */
export function lastWeekHours(tasks: Task[], today: string): number {
  const from = addDays(today, -6)
  return r1(tasks.filter((t) => t.date >= from && t.date <= today).reduce((s, t) => s + t.seconds, 0) / 3600)
}

export type Survival = { top: Share; monthlyRest: number; covers: boolean | null }

/**
 * Prueba de supervivencia: si perdés la plataforma que más te da, ¿lo que queda (promedio por mes de los últimos 90 días)
 * cubre tus gastos fijos? Más útil que un porcentaje máximo, que con 3 o 4 plataformas no se puede cumplir.
 */
export function survival(clients: Client[], projects: Project[], tasks: Task[], payments: Payment[], today: string, fixedCosts: number): Survival | null {
  const shares = concentration(clients, projects, tasks, payments, today, 90)
  if (!shares.length) return null
  const total = shares.reduce((s, x) => s + x.amount, 0)
  const monthlyRest = r2((total - shares[0].amount) / 3)
  return { top: shares[0], monthlyRest, covers: fixedCosts > 0 ? monthlyRest >= fixedCosts : null }
}

export type Trial = { due: boolean; daysLeft: number; avg: number; minHours: number; met: boolean }

/** Cómo va la plataforma contra el objetivo que le pusiste antes de sumarla (horas por semana promedio hasta la fecha). */
export function trialStatus(c: Client, ts: Task[], today: string): Trial | null {
  if (!c.trial?.until || !(c.trial.minHours > 0)) return null
  const until = c.trial.until
  const end = today < until ? today : until
  const first = ts.reduce((m, t) => (!m || t.date < m ? t.date : m), '')
  const start = c.since || first || addDays(until, -55)
  const days = Math.max(7, daysBetween(start, end) + 1)
  const secs = ts.filter((t) => t.date >= start && t.date <= end).reduce((s, t) => s + t.seconds, 0)
  const avg = r1(secs / 3600 / (days / 7))
  return { due: today >= until, daysLeft: Math.max(0, daysBetween(today, until)), avg, minHours: c.trial.minHours, met: avg >= c.trial.minHours }
}

export type Unpaid = { amount: number; since: string; days: number }

/**
 * Lo trabajado después del último pago por horas que registraste (sólo si ya registraste alguno: si no, no se sabe qué
 * está cobrado). Si te desactivan la cuenta, el saldo sin cobrar es lo primero que se pierde.
 */
export function unpaidWork(c: Client, projects: Project[], tasks: Task[], payments: Payment[], today: string): Unpaid | null {
  const payouts = payments.filter((p) => p.paid && paymentKind(p) === 'payout' && paymentClientId(p, projects) === c.id)
  if (!payouts.length) return null
  const lastTo = payouts.reduce((m, p) => ((p.to ?? p.date) > m ? (p.to ?? p.date) : m), '')
  const ts = clientTasks(c, projects, tasks).filter((t) => t.date > lastTo && t.date <= today && t.amount > 0)
  if (!ts.length) return null
  const since = ts.reduce((m, t) => (t.date < m ? t.date : m), ts[0].date)
  return { amount: r2(ts.reduce((s, t) => s + t.amount, 0)), since, days: daysBetween(since, today) }
}

/** Días sin cobrar a partir de los que lo que está en camino pasa a "en riesgo". También es hasta dónde se mira si nunca cargaste un pago. */
export const AT_RISK_DAYS = 60

export type OnTheWay = { total: number; atRisk: number }

/**
 * Plata en camino: lo que ya trabajaste y todavía no cobraste, de cualquier mes. Es un pronóstico: nunca suma a lo
 * cobrado, ni al nivel, ni a los logros. Suma los pagos cargados sin cobrar y las horas posteriores al último pago por
 * horas de cada plataforma (cobrado o pendiente, para no contar dos veces lo mismo). Si de una plataforma nunca cargaste
 * un pago no se sabe qué está cobrado: cuentan sólo los últimos AT_RISK_DAYS días.
 */
export function onTheWay(clients: Client[], projects: Project[], tasks: Task[], payments: Payment[], today: string): OnTheWay {
  let total = 0
  let atRisk = 0
  const riskFrom = addDays(today, -AT_RISK_DAYS)
  const add = (amount: number, date: string) => { total += amount; if (date && date < riskFrom) atRisk += amount }
  for (const p of payments) if (!p.paid && p.amount > 0) add(p.amount, p.date)
  for (const c of clients) {
    const payouts = payments.filter((p) => paymentKind(p) === 'payout' && paymentClientId(p, projects) === c.id)
    const lastTo = payouts.reduce((m, p) => ((p.to || p.date) > m ? p.to || p.date : m), '')
    const after = lastTo || addDays(riskFrom, -1)
    for (const t of clientTasks(c, projects, tasks)) if (t.amount > 0 && t.date > after && t.date <= today) add(t.amount, t.date)
  }
  return { total: r2(total), atRisk: r2(atRisk) }
}

/**
 * Lo facturado en los últimos 12 meses, para compararlo con el tope de tu categoría impositiva.
 * Si registrás pagos, cuenta lo cobrado; si no, lo estimado por horas.
 */
export function yearIncome(tasks: Task[], payments: Payment[], today: string): { amount: number; real: boolean } {
  const from = addDays(today, -364)
  const paid = payments.filter((p) => p.paid && p.date >= from && p.date <= today)
  if (paid.length) return { amount: r2(paid.reduce((s, p) => s + p.amount, 0)), real: true }
  return { amount: r2(tasks.filter((t) => t.date >= from && t.date <= today).reduce((s, t) => s + t.amount, 0)), real: false }
}

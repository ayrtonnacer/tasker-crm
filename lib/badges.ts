// Logros: hitos de carrera, uno por cada cosa que pide el norte (cobrar, no depender de una plataforma, constancia,
// cuidarte, crecer). Funciones puras: cada logro mira tus datos y dice si ya lo cumpliste y cuánto te falta.
// Lo único que se guarda es cuáles ya festejaste (`LootState.badges`), para no repetir el "¡Logro nuevo!" en otro dispositivo.
import { addMonths, goalTarget, monthCollected, type Client, type Goal, type Payment, type Project, type Settings, type Task } from './game'
import { effectiveRate } from './finance'
import { wentThroughPipeline } from './pipeline'
import { addDays, collectedDollars, weekStart, type LootState } from './loot'

export type BadgeGroup = 'plata' | 'plataformas' | 'constancia' | 'cuidarte' | 'crecer'
export const BADGE_GROUPS: { id: BadgeGroup; label: string }[] = [
  { id: 'plata', label: 'Plata' },
  { id: 'plataformas', label: 'No depender de una sola' },
  { id: 'constancia', label: 'Constancia' },
  { id: 'cuidarte', label: 'Cuidarte' },
  { id: 'crecer', label: 'Crecer' },
]

/** Nombres de íconos (la vista los traduce a lucide). */
export type BadgeIcon = 'wallet' | 'banknote' | 'target' | 'send' | 'graduation' | 'layers' | 'flame' | 'calendar' | 'heart' | 'trend' | 'trophy'

export type BadgeInput = {
  tasks: Task[]
  payments: Payment[]
  projects: Project[]
  clients: Client[]
  settings: Settings
  goal: Goal | null
  /** Días en que hiciste la revisión semanal. */
  reviews: string[]
  /** Racha más larga (con protectores). */
  bestStreak: number
  today: string
}

/** Un logro con su avance. `now`/`goal` son el progreso ("72/100"); en los de una sola vez, 0/1 o 1/1. */
export type Badge = { id: string; group: BadgeGroup; icon: BadgeIcon; title: string; desc: string; now: number; goal: number; done: boolean }

const ENTERED = ['activo', 'sin_tareas', 'pausado', 'terminado']
const usd = (n: number) => `US$ ${n.toLocaleString('es-AR')}`

/** Tu mejor racha de meses seguidos cumpliendo la meta (cobrado ≥ meta). Los meses sin meta cargada cortan la racha. */
export function goalMonthsRun(goal: Goal | null, payments: Payment[], today: string): { hits: number; best: number } {
  if (!goal) return { hits: 0, best: 0 }
  let month = goal.start
  const last = today.slice(0, 7)
  let hits = 0
  let run = 0
  let best = 0
  while (month <= last) {
    const target = goalTarget(goal, month)
    // El mes en curso todavía puede cumplirse; si no, no corta la racha de los anteriores.
    const hit = target > 0 && monthCollected(month, payments) >= target
    if (hit) { hits++; run++; best = Math.max(best, run) } else if (month !== last) run = 0
    month = addMonths(month, 1)
  }
  return { hits, best }
}

/** Mayor cantidad de plataformas distintas con cobros en un mismo mes. */
export function platformsInOneMonth(payments: Payment[], projects: Project[]): number {
  const clientOf = new Map(projects.map((p) => [p.id, p.clientId]))
  const months = new Map<string, Set<string>>()
  for (const p of payments) {
    if (!p.paid || !(p.amount > 0) || !p.date) continue
    const client = p.clientId ?? (p.projectId ? clientOf.get(p.projectId) : null)
    if (!client) continue
    const m = p.date.slice(0, 7)
    if (!months.has(m)) months.set(m, new Set())
    months.get(m)!.add(client)
  }
  return Math.max(0, ...[...months.values()].map((s) => s.size))
}

/** Semanas (lunes a domingo, ya terminadas) en que llegaste a tus horas sin pasar el techo. Hace falta tener las dos cosas cargadas. */
export function healthyWeeks(tasks: Task[], settings: Settings, today: string): number {
  if (!(settings.weeklyHours > 0) || !(settings.maxWeeklyHours > 0)) return 0
  const secs = new Map<string, number>()
  for (const t of tasks) secs.set(weekStart(t.date), (secs.get(weekStart(t.date)) ?? 0) + t.seconds)
  const thisWeek = weekStart(today)
  return [...secs].filter(([w, s]) => w < thisWeek && s >= settings.weeklyHours * 3600 && s <= settings.maxWeeklyHours * 3600).length
}

/** Revisiones semanales seguidas (la racha más larga de semanas consecutivas con revisión). */
export function reviewRun(reviews: string[]): number {
  const weeks = [...new Set(reviews.map(weekStart))].sort()
  let best = 0
  let run = 0
  let prev = ''
  for (const w of weeks) {
    run = prev && addDays(prev, 7) === w ? run + 1 : 1
    best = Math.max(best, run)
    prev = w
  }
  return best
}

export function badgeStatus(i: BadgeInput): Badge[] {
  const collected = collectedDollars(i.payments)
  const firstPay = i.payments.some((p) => p.paid && p.amount > 0)
  const goalRun = goalMonthsRun(i.goal, i.payments, i.today)
  const applied = i.projects.filter(wentThroughPipeline).length
  const passed = i.projects.some((p) => (p.history ?? []).some((h, idx, all) => h.status === 'examen' && all.slice(idx + 1).some((x) => ENTERED.includes(x.status))))
  const platforms = platformsInOneMonth(i.payments, i.projects)
  const reviews = reviewRun(i.reviews)
  const healthy = healthyWeeks(i.tasks, i.settings, i.today)
  const before = effectiveRate(i.projects, i.tasks, i.payments, addDays(i.today, -90), 90)
  const now = effectiveRate(i.projects, i.tasks, i.payments, i.today, 90)

  const b = (id: string, group: BadgeGroup, icon: BadgeIcon, title: string, desc: string, cur: number, goal: number): Badge => ({ id, group, icon, title, desc, now: Math.min(cur, goal), goal, done: cur >= goal })
  return [
    b('primer-cobro', 'plata', 'wallet', 'Primer cobro', 'Marcá tu primer pago como cobrado.', firstPay ? 1 : 0, 1),
    b('cobrado-100', 'plata', 'banknote', `${usd(100)} cobrados`, 'Lo que entró de verdad, sumando todos los pagos.', collected, 100),
    b('cobrado-1000', 'plata', 'banknote', `${usd(1000)} cobrados`, 'Lo que entró de verdad, sumando todos los pagos.', collected, 1000),
    b('cobrado-5000', 'plata', 'banknote', `${usd(5000)} cobrados`, 'Lo que entró de verdad, sumando todos los pagos.', collected, 5000),
    b('meta-mes', 'plata', 'target', 'Meta del mes cumplida', i.goal ? 'Cobrá en un mes lo que fijaste como meta.' : 'Definí una meta en Estadísticas y cobrala en un mes.', goalRun.hits, 1),
    b('metas-3', 'plata', 'trophy', '3 metas seguidas', 'Cumplí la meta tres meses seguidos.', goalRun.best, 3),
    b('postulacion', 'plataformas', 'send', 'Primera postulación', 'Cargá una plataforma o proyecto en el embudo de postulaciones.', applied, 1),
    b('examen', 'plataformas', 'graduation', 'Examen aprobado', 'Pasá de la etapa de examen a trabajar en un proyecto.', passed ? 1 : 0, 1),
    b('plataformas-2', 'plataformas', 'layers', '2 plataformas en un mes', 'Cobrá de dos plataformas distintas en el mismo mes.', platforms, 2),
    b('plataformas-3', 'plataformas', 'layers', '3 plataformas en un mes', 'Cobrá de tres plataformas distintas en el mismo mes.', platforms, 3),
    b('racha-7', 'constancia', 'flame', 'Racha de 7 días', 'Una semana seguida registrando (los protectores cuentan).', i.bestStreak, 7),
    b('racha-30', 'constancia', 'flame', 'Racha de 30 días', 'Un mes seguido registrando.', i.bestStreak, 30),
    b('racha-100', 'constancia', 'flame', 'Racha de 100 días', 'Cien días seguidos registrando.', i.bestStreak, 100),
    b('revisiones-4', 'constancia', 'calendar', '4 revisiones seguidas', 'Hacé la revisión del sprint cuatro semanas seguidas.', reviews, 4),
    b('semana-sana', 'cuidarte', 'heart', 'Semana sana', i.settings.weeklyHours > 0 && i.settings.maxWeeklyHours > 0 ? `Una semana completa con al menos ${i.settings.weeklyHours} h y sin pasar tu techo de ${i.settings.maxWeeklyHours} h.` : 'Cargá tus horas por semana y tu techo en ajustes: llegá a la meta sin pasarte.', healthy, 1),
    b('tarifa-sube', 'crecer', 'trend', 'Tarifa en alza', 'Tu tarifa efectiva de los últimos 90 días supera la de los 90 anteriores.', before > 0 && now > before ? 1 : 0, 1),
  ]
}

/** Logros ya festejados o cumplidos ahora: los que se ven en color. */
export function unlockedIds(list: Badge[], state: LootState): Set<string> {
  return new Set([...list.filter((x) => x.done).map((x) => x.id), ...Object.keys(state.badges ?? {})])
}

/**
 * Anota los logros nuevos. La primera vez que se miran (`badges` sin valor) los que ya tenías quedan como 'ya': se ven
 * pero no pagan gemas (no se regalan por datos viejos). Después, cada logro nuevo guarda su fecha y paga GEM_RULES.badge.
 * Devuelve el mismo objeto si no hay nada nuevo.
 */
export function unlockBadges(list: Badge[], state: LootState, today: string): { state: LootState; fresh: Badge[] } {
  const first = !state.badges
  const known = state.badges ?? {}
  const fresh = list.filter((x) => x.done && !(x.id in known))
  if (!fresh.length && !first) return { state, fresh: [] }
  const badges = { ...known }
  for (const x of fresh) badges[x.id] = first ? 'ya' : today
  return { state: { ...state, badges }, fresh: first ? [] : fresh }
}

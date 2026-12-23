// Logros: hitos de carrera, uno por cada cosa que pide el norte (cobrar, no depender de una plataforma, constancia,
// cuidarte, crecer). Funciones puras: cada logro mira tus datos y dice si ya lo cumpliste y cuánto te falta.
// Lo único que se guarda es cuáles ya festejaste (`LootState.badges`), para no repetir el "¡Logro nuevo!" en otro dispositivo.
import { addMonths, goalTarget, monthCollected, type Client, type Contact, type Goal, type Signal, type Payment, type Project, type Settings, type Task } from './game'
import { effectiveRate } from './finance'
import { addDays, collectedDollars, weekStart, type LootState } from './loot'
import { applicationDates, examDates, wentThroughPipeline } from './pipeline'

export type BadgeGroup = 'plata' | 'plataformas' | 'constancia' | 'cuidarte' | 'crecer' | 'proceso'
export const BADGE_GROUPS: { id: BadgeGroup; label: string }[] = [
  { id: 'plata', label: 'Plata' },
  { id: 'plataformas', label: 'No depender de una sola' },
  { id: 'proceso', label: 'Salir a buscar' },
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
  /** Para los logros de proceso (si faltan, cuentan como cero). */
  contacts?: Contact[]
  signals?: Signal[]
  starts?: LootState['starts']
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

/** Cobrado por mes (AAAA-MM) y por plataforma. */
function byMonth(payments: Payment[], projects: Project[]): Map<string, Map<string, number>> {
  const clientOf = new Map(projects.map((p) => [p.id, p.clientId]))
  const out = new Map<string, Map<string, number>>()
  for (const p of payments) {
    if (!p.paid || !(p.amount > 0) || !p.date) continue
    const client = p.clientId ?? (p.projectId ? clientOf.get(p.projectId) : null) ?? ''
    const m = out.get(p.date.slice(0, 7)) ?? new Map<string, number>()
    m.set(client, (m.get(client) ?? 0) + p.amount)
    out.set(p.date.slice(0, 7), m)
  }
  return out
}

/** Un mes récord: superó a todos los anteriores, con al menos dos meses previos con cobros. */
export function hadRecordMonth(payments: Payment[]): boolean {
  const totals = [...byMonth(payments, [])].sort(([a], [b]) => a.localeCompare(b)).map(([, m]) => [...m.values()].reduce((s, n) => s + n, 0))
  return totals.some((t, i) => i >= 2 && t > Math.max(...totals.slice(0, i)))
}

/** Un mes terminado con dos plataformas o más y ninguna por encima del 60 %. */
export function hadBalancedMonth(payments: Payment[], projects: Project[], today: string): boolean {
  return [...byMonth(payments, projects)].some(([month, m]) => {
    const own = [...m].filter(([client]) => client)
    const total = [...m.values()].reduce((s, n) => s + n, 0)
    return month < today.slice(0, 7) && own.length >= 2 && Math.max(...m.values()) <= total * 0.6
  })
}

/** Plataformas que te pagaron en dos meses distintos o más. */
export function recurringClients(payments: Payment[], projects: Project[]): number {
  const months = new Map<string, number>()
  for (const m of byMonth(payments, projects).values()) for (const c of m.keys()) if (c) months.set(c, (months.get(c) ?? 0) + 1)
  return [...months.values()].filter((n) => n >= 2).length
}

/** Cuánto subiste la tarifa de un proyecto sobre la primera que tuvo (el que más subió). */
export function bestRateRise(projects: Project[]): number {
  return Math.max(0, ...projects.map((p) => {
    const ch = p.rateChanges ?? []
    const base = ch[0]?.from ?? 0
    return base > 0 ? Math.round((ch.at(-1)!.to / base - 1) * 100) : 0
  }))
}

/** Semanas seguidas (terminadas, con horas registradas) sin pasar tu techo. */
export function underCapRun(tasks: Task[], maxWeeklyHours: number, today: string): number {
  if (!(maxWeeklyHours > 0)) return 0
  const secs = new Map<string, number>()
  for (const t of tasks) secs.set(weekStart(t.date), (secs.get(weekStart(t.date)) ?? 0) + t.seconds)
  let best = 0
  let run = 0
  let prev = ''
  for (const [w, s] of [...secs].filter(([w]) => w < weekStart(today)).sort(([a], [b]) => a.localeCompare(b))) {
    run = s <= maxWeeklyHours * 3600 ? (prev && addDays(prev, 7) === w && run > 0 ? run + 1 : 1) : 0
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

  const months = byMonth(i.payments, i.projects)
  const surplus = !!i.goal && [...months].some(([m, c]) => m >= i.goal!.start && goalTarget(i.goal!, m) > 0 && [...c.values()].reduce((s, n) => s + n, 0) >= goalTarget(i.goal!, m) * 1.2)
  const direct = i.clients.some((c) => c.role === 'directo' && [...months.values()].some((m) => m.has(c.id)))
  const sent = applicationDates(i.projects, i.clients).length
  const approved = examDates(i.projects).passed.length
  const follows = (i.signals?.length ?? 0) + (i.contacts ?? []).reduce((s, c) => s + new Set([...(c.checks ?? []), ...(c.checkedAt ? [c.checkedAt] : [])]).size, 0)
  const hardStarts = Object.values(i.starts ?? {}).filter((k) => k === 'dificil').length
  const rise = bestRateRise(i.projects)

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
    ...[10000, 25000, 50000, 100000].map((n) => b(`cobrado-${n}`, 'plata', 'banknote', `${usd(n)} cobrados`, 'Lo que entró de verdad, sumando todos los pagos.', collected, n)),
    b('mejor-mes', 'plata', 'trophy', 'Mes récord', 'Cobrá en un mes más que en cualquier mes anterior (con dos meses de historia).', hadRecordMonth(i.payments) ? 1 : 0, 1),
    b('excedente', 'plata', 'target', 'Excedente al colchón', 'Cobrá en un mes el 120 % de tu meta: lo que sobra, al ahorro.', surplus ? 1 : 0, 1),
    b('cliente-directo', 'plataformas', 'wallet', 'Primer cliente directo', 'Cobrá de un cliente con rol “Directo” (se elige en Plataformas).', direct ? 1 : 0, 1),
    b('sin-dependencia', 'plataformas', 'layers', 'Nadie por encima del 60 %', 'Un mes entero con dos plataformas o más y ninguna con más del 60 % de lo cobrado.', hadBalancedMonth(i.payments, i.projects, i.today) ? 1 : 0, 1),
    b('recurrentes-3', 'plataformas', 'layers', '3 clientes recurrentes', 'Tres plataformas que te hayan pagado en dos meses distintos.', recurringClients(i.payments, i.projects), 3),
    ...[10, 50, 100, 250].map((n) => b(`postulaciones-${n}`, 'proceso', 'send', `${n} postulaciones`, 'Las que tienen fecha en Plataformas.', sent, n)),
    ...[1, 5, 10].map((n) => b(`examenes-${n}`, 'proceso', 'graduation', n === 1 ? '1 examen pasado' : `${n} exámenes pasados`, 'Exámenes aprobados con fecha.', approved, n)),
    ...[25, 100].map((n) => b(`seguimientos-${n}`, 'proceso', 'calendar', `${n} seguimientos`, 'Contactos revisados y señales anotadas en el radar.', follows, n)),
    ...[10, 50].map((n) => b(`arranques-${n}`, 'proceso', 'flame', `${n} arranques difíciles`, 'Tareas marcadas “Me cuesta arrancarla” que igual empezaste.', hardStarts, n)),
    b('tarifa-25', 'crecer', 'trend', 'Tarifa +25 %', 'Subí la tarifa de un proyecto un 25 % sobre la primera que tuvo.', rise, 25),
    b('tarifa-50', 'crecer', 'trend', 'Tarifa +50 %', 'Subí la tarifa de un proyecto un 50 % sobre la primera que tuvo.', rise, 50),
    b('bajo-techo-4', 'cuidarte', 'heart', '4 semanas sin pasarte', i.settings.maxWeeklyHours > 0 ? `Cuatro semanas seguidas sin pasar tu techo de ${i.settings.maxWeeklyHours} h.` : 'Cargá tu techo de horas en ajustes y sostenelo cuatro semanas.', underCapRun(i.tasks, i.settings.maxWeeklyHours, i.today), 4),
  ]
}

/** Logros ya festejados o cumplidos ahora: los que se ven en color. */
export function unlockedIds(list: Badge[], state: LootState): Set<string> {
  return new Set([...list.filter((x) => x.done).map((x) => x.id), ...Object.keys(state.badges ?? {})])
}

const BADGE_SET = 2
const ADDED_BADGES = /^(cobrado-(10000|25000|50000|100000)|mejor-mes|excedente|cliente-directo|sin-dependencia|recurrentes-3|postulaciones-|examenes-|seguimientos-|arranques-|tarifa-(25|50)|bajo-techo-4)/

/**
 * Anota los logros nuevos. La primera vez que se miran (`badges` sin valor) los que ya tenías quedan como 'ya': se ven
 * pero no pagan gemas (no se regalan por datos viejos). Después, cada logro nuevo guarda su fecha y paga GEM_RULES.badge.
 * Devuelve el mismo objeto si no hay nada nuevo.
 */
export function unlockBadges(list: Badge[], state: LootState, today: string): { state: LootState; fresh: Badge[] } {
  const first = !state.badges
  // Los logros agregados después: lo que ya tenías cumplido cuando aparecieron no paga.
  const late = (id: string) => (state.badgeSet ?? 0) < BADGE_SET && ADDED_BADGES.test(id)
  const known = state.badges ?? {}
  const fresh = list.filter((x) => x.done && !(x.id in known))
  if (!fresh.length && !first && state.badgeSet === BADGE_SET) return { state, fresh: [] }
  const badges = { ...known }
  for (const x of fresh) badges[x.id] = first || late(x.id) ? 'ya' : today
  return { state: { ...state, badges, badgeSet: BADGE_SET }, fresh: first ? [] : fresh.filter((x) => !late(x.id)) }
}

// ---- medallas por niveles ----

/** Los logros de una misma cosa se ven como una sola medalla que sube de nivel ("3 de 8"), no como una lista de candados. `mark` = lo que va escrito en la medalla. */
const FAMILIES: { id: string; title: string; tiers: [id: string, mark: string][] }[] = [
  { id: 'cobrado', title: 'Plata cobrada', tiers: [['primer-cobro', '1'], ['cobrado-100', '100'], ['cobrado-1000', '1K'], ['cobrado-5000', '5K'], ['cobrado-10000', '10K'], ['cobrado-25000', '25K'], ['cobrado-50000', '50K'], ['cobrado-100000', '100K']] },
  { id: 'meta', title: 'Meta del mes', tiers: [['meta-mes', '1'], ['metas-3', '3']] },
  { id: 'plataformas', title: 'Varias plataformas', tiers: [['plataformas-2', '2'], ['plataformas-3', '3']] },
  { id: 'postulaciones', title: 'Postulaciones', tiers: [['postulacion', '1'], ['postulaciones-10', '10'], ['postulaciones-50', '50'], ['postulaciones-100', '100'], ['postulaciones-250', '250']] },
  { id: 'examenes', title: 'Exámenes', tiers: [['examen', '1'], ['examenes-1', '1'], ['examenes-5', '5'], ['examenes-10', '10']] },
  { id: 'seguimientos', title: 'Seguimientos', tiers: [['seguimientos-25', '25'], ['seguimientos-100', '100']] },
  { id: 'arranques', title: 'Arranques difíciles', tiers: [['arranques-10', '10'], ['arranques-50', '50']] },
  { id: 'racha', title: 'Racha de días', tiers: [['racha-7', '7'], ['racha-30', '30'], ['racha-100', '100']] },
  { id: 'sana', title: 'Horas sanas', tiers: [['semana-sana', '1'], ['bajo-techo-4', '4']] },
  { id: 'tarifa', title: 'Tarifa', tiers: [['tarifa-sube', ''], ['tarifa-25', '+25%'], ['tarifa-50', '+50%']] },
]
const SINGLE_MARKS: Record<string, string> = { 'revisiones-4': '4', 'recurrentes-3': '3', 'sin-dependencia': '60%', excedente: '120%' }

/** Con qué dibujo y qué número se muestra un logro suelto (el festejo): los de su medalla. */
export function badgeLook(b: Badge): { id: string; group: BadgeGroup; mark: string } {
  for (const f of FAMILIES) { const tier = f.tiers.find(([id]) => id === b.id); if (tier) return { id: f.id, group: b.group, mark: tier[1] } }
  return { id: b.id, group: b.group, mark: SINGLE_MARKS[b.id] ?? '' }
}

export type Medal = { id: string; title: string; group: BadgeGroup; icon: BadgeIcon; tiers: Badge[]; /** Niveles ganados. */ level: number; mark: string; /** El primer nivel que falta. */ next: Badge | null }

/** Agrupa los logros en medallas. Un logro que no está en ninguna familia es una medalla de un solo nivel. */
export function medals(list: Badge[], unlocked: Set<string>): Medal[] {
  const byId = new Map(list.map((b) => [b.id, b]))
  const inFamily = new Set(FAMILIES.flatMap((f) => f.tiers.map(([id]) => id)))
  const make = (id: string, title: string, tiers: [Badge, string][]): Medal => {
    const won = tiers.filter(([b]) => unlocked.has(b.id))
    const next = tiers.find(([b]) => !unlocked.has(b.id)) ?? null
    const shown = won.at(-1) ?? tiers[0]
    return { id, title, group: tiers[0][0].group, icon: shown[0].icon, tiers: tiers.map(([b]) => b), level: won.length, mark: shown[1], next: next?.[0] ?? null }
  }
  const out = FAMILIES.map((f) => make(f.id, f.title, f.tiers.flatMap(([id, mark]) => (byId.has(id) ? [[byId.get(id)!, mark] as [Badge, string]] : []))))
  for (const b of list) if (!inFamily.has(b.id)) out.push(make(b.id, b.title, [[b, SINGLE_MARKS[b.id] ?? '']]))
  const order = BADGE_GROUPS.map((g) => g.id)
  return out.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group))
}

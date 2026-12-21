// Juego sobre el trabajo real: monedas, misiones del día, gemas, protectores de racha, logros y niveles.
//
// Regla de oro: 1 moneda = 1 dólar COBRADO (lo que entró al banco o a la cuenta). Sin azar, sin cofres, sin bonus.
// Las monedas no se gastan nunca ni se cambian por gemas: son la plata de verdad.
//
// Gemas = la moneda blanda de los buenos hábitos. Se ganan registrando (un día con tareas, misiones cumplidas, pagos
// cargados, la revisión semanal y los logros) y se gastan en protectores de racha (PROTECTOR_COST, hasta MAX_PROTECTORS
// guardados). Un día sin registrar usa un protector solo y la racha sigue. No hay vidas ni castigos.
//
// Todo se DERIVA de las tareas, los pagos y el radar. Lo único que se guarda es lo que no se puede recalcular (`LootState`):
// protectores comprados y días protegidos, revisiones hechas, logros ya festejados y desde cuándo se cuentan las gemas.
import type { Contact, Payment, PlanItem, Signal, Task } from './game'

// ---- fechas ----

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00`)
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Lunes de la semana de `date`: la clave de la semana (una revisión por semana). */
export function weekStart(date: string): string {
  const dow = new Date(`${date}T12:00:00`).getDay()
  return addDays(date, -((dow + 6) % 7))
}

// ---- monedas: 1 por dólar ----

/** Dólares cobrados en total: todos los pagos marcados como cobrados (cobros, payouts y bonus). Las tareas no suman. */
export function collectedDollars(payments: Payment[]): number {
  return Math.round(payments.filter((p) => p.paid).reduce((s, p) => s + (p.amount > 0 ? p.amount : 0), 0) * 100) / 100
}

/** Monedas de un monto: las enteras. US$ 12,90 son 12 monedas. */
export const coinsOf = (dollars: number): number => Math.floor(Math.max(0, dollars) + 1e-9)

// ---- metas del mes ----

/** Hitos de la barra del mes: los micro objetivos y la meta. Son marcas, no pagan monedas. */
export type Milestone = { value: number; goal: boolean }
export function milestoneMarks(steps: number[], target: number): Milestone[] {
  if (target <= 0) return []
  const marks = [...steps.filter((s) => s < target), target]
  return marks.map((value, i) => ({ value, goal: i === marks.length - 1 }))
}

// ---- datos que mira el juego ----

/** Lo que mira el juego (todo opcional: lo que falte cuenta como vacío). `dailySeconds` = meta de horas por día (0 = sin meta). */
export type LootData = { tasks?: Task[]; payments?: Payment[]; signals?: Signal[]; contacts?: Contact[]; plan?: PlanItem[]; dailySeconds?: number }
type Day = { tasks: Task[]; payments: Payment[]; signals: Signal[]; contacts: Contact[]; plan: PlanItem[] }
const emptyDay = (): Day => ({ tasks: [], payments: [], signals: [], contacts: [], plan: [] })

/** Agrupa todo por fecha, una sola vez. Los pagos en 0 no cuentan (no se puede inflar cargando pagos vacíos). */
function byDate(data: LootData): Map<string, Day> {
  const m = new Map<string, Day>()
  const get = (d: string) => { let x = m.get(d); if (!x) { x = emptyDay(); m.set(d, x) } return x }
  for (const t of data.tasks ?? []) get(t.date).tasks.push(t)
  for (const p of data.payments ?? []) if (p.amount > 0 && p.date) get(p.date).payments.push(p)
  for (const s of data.signals ?? []) if (s.date) get(s.date).signals.push(s)
  for (const c of data.contacts ?? []) if (c.checkedAt) get(c.checkedAt).contacts.push(c)
  for (const i of data.plan ?? []) if (i.done && i.doneAt) get(i.doneAt).plan.push(i)
  return m
}

// ---- misiones del día ----

export type QuestId = 'memo' | 'larga' | 'backlog' | 'meta' | 'pago' | 'radar'
type QuestCtx = { dailySeconds: number }
type QuestDef = {
  id: QuestId
  targets: (ctx: QuestCtx) => number[]
  label: (n: number) => string
  measure: (day: Day) => number
  unit?: (n: number) => string
  /** Sólo entra al sorteo si se cumple (ej. la meta de horas necesita que tengas una). */
  available?: (ctx: QuestCtx) => boolean
}

const hm = (mins: number) => (mins % 60 === 0 ? `${mins / 60} h` : mins > 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${mins} min`)
const minutes = (ts: Task[]) => Math.floor(ts.reduce((s, t) => s + t.seconds, 0) / 60)

// Misiones de calidad, no de cantidad: ninguna premia trabajar más horas de las que te propusiste ni partir tareas.
const QUEST_POOL: QuestDef[] = [
  { id: 'memo', targets: () => [1, 2], label: (n) => `Dejá una nota o un Task ID en ${n === 1 ? 'una tarea' : `${n} tareas`}`, measure: (d) => d.tasks.filter((t) => t.note?.trim() || t.ref?.trim()).length },
  { id: 'larga', targets: () => [30, 45, 60], label: (n) => `Una tarea de ${hm(n)} o más sin cortar`, measure: (d) => Math.floor(Math.max(0, ...d.tasks.map((t) => t.seconds)) / 60), unit: hm },
  { id: 'backlog', targets: () => [1, 2], label: (n) => (n === 1 ? 'Terminá una tarea del backlog' : `Terminá ${n} tareas del backlog`), measure: (d) => d.tasks.filter((t) => t.plan).length + d.plan.length },
  { id: 'meta', targets: (c) => [Math.max(30, Math.round(c.dailySeconds / 60))], label: (n) => `Llegá a tus ${hm(n)} de hoy`, measure: (d) => minutes(d.tasks), unit: hm, available: (c) => c.dailySeconds > 0 },
  { id: 'pago', targets: () => [1], label: () => 'Cargá un pago', measure: (d) => d.payments.length },
  { id: 'radar', targets: () => [1], label: () => 'Anotá una señal o revisá a alguien del radar', measure: (d) => d.signals.length + d.contacts.length },
]

export const QUESTS_PER_DAY = 3

export type Quest = { id: QuestId; key: string; label: string; target: number; progress: number; done: boolean; unit?: (n: number) => string }

function hashSeed(s: string): number {
  let h = 1779033703 ^ s.length
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 3432918353)
    h = (h << 13) | (h >>> 19)
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507)
  h = Math.imul(h ^ (h >>> 13), 3266489909)
  return (h ^ (h >>> 16)) >>> 0
}

/** Generador (mulberry32): misma secuencia para la misma semilla, así las misiones de un día no cambian al recargar. */
export function rng(seed: string): () => number {
  let a = hashSeed(seed)
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Las 3 misiones de una fecha: siempre las mismas para ese día, distintas de un día al otro. */
export function questsFor(date: string, ctx: Partial<QuestCtx> = {}): { id: QuestId; target: number }[] {
  const c: QuestCtx = { dailySeconds: ctx.dailySeconds ?? 0 }
  const r = rng(`misiones:${date}`)
  const pool = QUEST_POOL.filter((q) => !q.available || q.available(c))
  const out: { id: QuestId; target: number }[] = []
  while (out.length < QUESTS_PER_DAY && pool.length) {
    const q = pool.splice(Math.floor(r() * pool.length), 1)[0]
    const targets = q.targets(c)
    out.push({ id: q.id, target: targets[Math.floor(r() * targets.length)] })
  }
  return out
}

function questsOfDay(date: string, day: Day, ctx: Partial<QuestCtx>): Quest[] {
  return questsFor(date, ctx).map(({ id, target }) => {
    const def = QUEST_POOL.find((q) => q.id === id)!
    const progress = def.measure(day)
    return { id, key: `${date}:${id}`, label: def.label(target), target, progress, done: progress >= target, unit: def.unit }
  })
}

/** Las misiones de un día con su avance. Se cumplen solas con lo que registrás: no hay que reclamarlas. */
export function questStatus(date: string, data: LootData): Quest[] {
  return questsOfDay(date, byDate(data).get(date) ?? emptyDay(), { dailySeconds: data.dailySeconds })
}

// ---- nivel ----

export const LEVEL_TITLES: { from: number; title: string }[] = [
  { from: 1, title: 'Novato' }, { from: 3, title: 'Tasker' }, { from: 5, title: 'Pro' }, { from: 8, title: 'Veterano' }, { from: 12, title: 'Leyenda' },
]
const XP_STEP = 100
export type Level = { n: number; title: string; xp: number; from: number; to: number; pct: number }

/** Nivel n arranca en 100·(n−1)² monedas (la XP son los dólares ganados en total). */
export function levelFor(xp: number): Level {
  const n = Math.floor(Math.sqrt(Math.max(0, xp) / XP_STEP)) + 1
  const from = XP_STEP * (n - 1) ** 2
  const to = XP_STEP * n ** 2
  const title = [...LEVEL_TITLES].reverse().find((t) => n >= t.from)!.title
  return { n, title, xp, from, to, pct: Math.round(((xp - from) / (to - from)) * 100) }
}

// ---- estado guardado ----

/**
 * Lo que se guarda:
 * - `shields`: días protegidos con un protector. `bought`: protectores comprados. `legacy`: cuántos de los días protegidos
 *   salieron del sistema viejo (gratis, no gastan un protector comprado).
 * - `reviews`: días en que hiciste la revisión semanal.
 * - `since`/`settled`: desde cuándo se repasan los días sin registrar y hasta cuál ya se repasó.
 * - `gemsFrom`: desde qué día se ganan gemas (no se pagan retroactivo por datos viejos ni importados). `base`: gemas que ya
 *   tenías con el sistema viejo.
 * - `badges`: logros ya festejados → fecha en que se ganaron ('ya' = ya los tenías al empezar: no pagan gemas).
 *   Sin valor = todavía no se miraron.
 */
export type LootState = {
  shields: string[]
  bought: number
  legacy: number
  reviews: string[]
  since?: string
  settled?: string
  gemsFrom?: string
  base?: number
  badges?: Record<string, string>
}
export const EMPTY_LOOT: LootState = { shields: [], bought: 0, legacy: 0, reviews: [] }

/** Lee lo guardado (también el formato viejo con cofres, vidas, estrellas y gemas automáticas: lo que ya no existe se ignora). */
export function migrateLoot(raw: unknown): LootState {
  const r = (raw ?? {}) as Record<string, unknown>
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : undefined)
  const shields = [...new Set([...list(r.shields), ...list(r.rests)])].sort()
  const bought = num(r.bought)
  const legacy = num(r.legacy)
  // Un estado sin `bought` ni `legacy` es del sistema viejo: sus días protegidos fueron gratis.
  const out: LootState = { shields, bought: bought ?? 0, legacy: legacy ?? (bought === undefined ? shields.length : 0), reviews: [...new Set(list(r.reviews))].sort() }
  if (typeof r.since === 'string') out.since = r.since
  if (typeof r.settled === 'string') out.settled = r.settled
  if (typeof r.gemsFrom === 'string') out.gemsFrom = r.gemsFrom
  if (num(r.base) !== undefined) out.base = num(r.base)
  if (r.badges && typeof r.badges === 'object' && !Array.isArray(r.badges)) {
    const b: Record<string, string> = {}
    for (const [k, v] of Object.entries(r.badges as Record<string, unknown>)) if (typeof v === 'string') b[k] = v
    out.badges = b
  }
  return out
}

const maxStr = (a?: string, b?: string) => (!a ? b : !b ? a : a > b ? a : b)
const minStr = (a?: string, b?: string) => (!a ? b : !b ? a : a < b ? a : b)
const union = (a: string[] = [], b: string[] = []) => [...new Set([...a, ...b])].sort()

/** Une el juego de dos dispositivos: nada se pierde (se suman los días, las revisiones y los logros; las compras, el máximo). */
export function mergeLoot(a: LootState, b: LootState): LootState {
  const out: LootState = { shields: union(a.shields, b.shields), bought: Math.max(a.bought, b.bought), legacy: Math.max(a.legacy, b.legacy), reviews: union(a.reviews, b.reviews) }
  const since = minStr(a.since, b.since)
  const settled = maxStr(a.settled, b.settled)
  const gemsFrom = minStr(a.gemsFrom, b.gemsFrom)
  if (since) out.since = since
  if (settled) out.settled = settled
  if (gemsFrom) out.gemsFrom = gemsFrom
  if (a.base !== undefined || b.base !== undefined) out.base = Math.max(a.base ?? 0, b.base ?? 0)
  if (a.badges || b.badges) {
    const badges: Record<string, string> = { ...(a.badges ?? {}) }
    for (const [k, v] of Object.entries(b.badges ?? {})) badges[k] = minStr(badges[k], v) ?? v
    out.badges = badges
  }
  return out
}

// ---- gemas ----

/** Cuántas gemas da cada cosa. Es la tabla que se muestra en la app. */
export const GEM_RULES = {
  day: 1, // un día con al menos una tarea registrada
  quest: 1, // cada misión del día cumplida (hasta 3 por día)
  payment: 1, // cada pago cargado…
  paymentsPerDay: 2, // …hasta 2 por día
  review: 3, // la revisión semanal (una por semana)
  badge: 5, // cada logro nuevo
} as const

/** Lo que cuesta un protector de racha. */
export const PROTECTOR_COST = 10
/** Protectores que se pueden guardar a la vez. */
export const MAX_PROTECTORS = 2

export type GemBreakdown = { base: number; days: number; quests: number; payments: number; reviews: number; badges: number; earned: number; spent: number; balance: number }

/** Las gemas, por origen. Cuenta desde `gemsFrom`: antes de eso no se paga nada (así importar datos viejos no regala gemas). */
export function gemBreakdown(data: LootData, state: LootState, today: string): GemBreakdown {
  const from = state.gemsFrom
  let days = 0
  let quests = 0
  let payments = 0
  if (from) {
    const ctx = { dailySeconds: data.dailySeconds }
    for (const [date, day] of byDate(data)) {
      if (date < from || date > today) continue
      if (day.tasks.length) days += GEM_RULES.day
      payments += Math.min(day.payments.length, GEM_RULES.paymentsPerDay) * GEM_RULES.payment
      quests += questsOfDay(date, day, ctx).filter((q) => q.done).length * GEM_RULES.quest
    }
  }
  const reviews = new Set(state.reviews.map(weekStart)).size * GEM_RULES.review
  const badges = Object.values(state.badges ?? {}).filter((v) => v !== 'ya').length * GEM_RULES.badge
  const base = state.base ?? 0
  const earned = base + days + quests + payments + reviews + badges
  const spent = state.bought * PROTECTOR_COST
  return { base, days, quests, payments, reviews, badges, earned, spent, balance: Math.max(0, earned - spent) }
}

// ---- protectores ----

/** Protectores comprados que todavía no se usaron. Los días del sistema viejo (`legacy`) fueron gratis. */
export const protectorsOwned = (state: LootState): number => Math.max(0, state.bought - Math.max(0, state.shields.length - state.legacy))

export const canBuyProtector = (state: LootState, gems: number): boolean => gems >= PROTECTOR_COST && protectorsOwned(state) < MAX_PROTECTORS

/** Compra un protector (cuesta PROTECTOR_COST gemas, que salen del saldo derivado). Null si no alcanza o ya tenés el máximo. */
export function buyProtector(state: LootState, gems: number): LootState | null {
  return canBuyProtector(state, gems) ? { ...state, bought: state.bought + 1 } : null
}

/**
 * Repasa los días que pasaron desde la última visita: a cada día sin tareas le pone un protector mientras te queden.
 * La primera vez sólo marca el arranque (no castiga el pasado) y fija desde cuándo se ganan gemas. Devuelve el mismo
 * objeto si no cambia nada.
 */
export function settleDays(tasks: Task[], state: LootState, today: string): LootState {
  const yesterday = addDays(today, -1)
  let s = state
  if (!s.gemsFrom) {
    // Las gemas del sistema viejo (una cada 5 días con tareas, menos las gastadas) pasan como saldo inicial.
    const active = new Set(tasks.map((t) => t.date)).size
    s = { ...s, gemsFrom: today, base: Math.max(0, Math.floor(active / 5) - s.shields.length) }
  }
  if (!s.since) return { ...s, since: today, settled: yesterday }
  if (s.settled && s.settled >= yesterday) return s
  const active = new Set(tasks.map((t) => t.date))
  let free = protectorsOwned(s)
  const shields = [...s.shields]
  const from = addDays(s.settled ?? addDays(s.since, -1), 1)
  for (let d = from < s.since ? s.since : from; d <= yesterday; d = addDays(d, 1)) {
    if (active.has(d) || shields.includes(d) || free <= 0) continue
    shields.push(d)
    free--
  }
  return { ...s, shields, settled: yesterday }
}

/** Anota que hiciste la revisión semanal hoy (una por semana da gemas). */
export const addReview = (state: LootState, today: string): LootState => (state.reviews.includes(today) ? state : { ...state, reviews: [...state.reviews, today].sort() })

// ---- resumen ----

export type Wallet = { coins: number; dollars: number; gems: number; protectors: number }
export type LootSummary = { wallet: Wallet; xp: number; level: Level; quests: Quest[]; gemsBy: GemBreakdown }

export function summarize(data: LootData, state: LootState, today: string): LootSummary {
  const dollars = collectedDollars(data.payments ?? [])
  const coins = coinsOf(dollars)
  const gemsBy = gemBreakdown(data, state, today)
  return {
    wallet: { coins, dollars, gems: gemsBy.balance, protectors: protectorsOwned(state) },
    xp: coins,
    level: levelFor(coins),
    quests: questStatus(today, data),
    gemsBy,
  }
}

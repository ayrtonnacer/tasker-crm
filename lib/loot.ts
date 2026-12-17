// Juego sobre el trabajo real: monedas, misiones del día, gemas (protectores de racha) y niveles.
//
// Regla de oro: 1 moneda = 1 dólar ganado de verdad. Sin azar, sin cofres, sin bonus. Una tarea que no se cobra no da
// monedas (la racha, las misiones y las estrellas sí cuentan tu constancia). El número de monedas siempre cierra con
// "Ganado" de la tarjeta del mes: horas × tarifa más cobros y bonus (los payouts no suman, sus horas ya están).
//
// Gemas = protector de racha: se gana una cada 5 días con tareas y, si un día no registrás, se gasta sola y la racha
// sigue. No hay vidas ni castigos.
//
// Todo se DERIVA de las tareas y los pagos. Lo único que se guarda es lo que no se puede recalcular: misiones reclamadas
// y días protegidos con una gema.
import { paymentKind, type Payment, type Task } from './game'

/** Cada cuántos días con tareas se gana una gema. */
export const GEM_EVERY = 5

// ---- fechas ----

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00`)
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// ---- monedas: 1 por dólar ----

/** Dólares ganados en total: tareas (horas × tarifa) más cobros y bonus. Los payouts no suman. */
export function earnedDollars(tasks: Task[], payments: Payment[] = []): number {
  const fromTasks = tasks.reduce((s, t) => s + (t.amount > 0 ? t.amount : 0), 0)
  const fromPayments = payments.filter((p) => p.paid && paymentKind(p) !== 'payout').reduce((s, p) => s + (p.amount > 0 ? p.amount : 0), 0)
  return Math.round((fromTasks + fromPayments) * 100) / 100
}

/** Monedas de un monto: las enteras. US$ 12,90 son 12 monedas; sin cobro, ninguna. */
export const coinsOf = (dollars: number): number => Math.floor(Math.max(0, dollars) + 1e-9)

// ---- metas del mes ----

/** Hitos de la barra del mes: los micro objetivos y la meta. Son marcas, no pagan monedas. */
export type Milestone = { value: number; goal: boolean }
export function milestoneMarks(steps: number[], target: number): Milestone[] {
  if (target <= 0) return []
  const marks = [...steps.filter((s) => s < target), target]
  return marks.map((value, i) => ({ value, goal: i === marks.length - 1 }))
}

// ---- misiones del día ----

export type QuestId = 'tareas' | 'horas' | 'memo' | 'larga' | 'temprano'
type QuestDef = { id: QuestId; targets: number[]; label: (n: number) => string; measure: (tasks: Task[]) => number; unit?: (n: number) => string }

const hm = (mins: number) => (mins % 60 === 0 ? `${mins / 60} h` : mins > 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${mins} min`)

const QUEST_POOL: QuestDef[] = [
  { id: 'tareas', targets: [2, 3, 4], label: (n) => `Registrá ${n} tareas`, measure: (ts) => ts.length },
  { id: 'horas', targets: [60, 90, 120, 180], label: (n) => `Sumá ${hm(n)} de trabajo`, measure: (ts) => Math.floor(ts.reduce((s, t) => s + t.seconds, 0) / 60), unit: hm },
  { id: 'memo', targets: [1, 2], label: (n) => `Dejá una nota o un Task ID en ${n === 1 ? 'una tarea' : `${n} tareas`}`, measure: (ts) => ts.filter((t) => t.note?.trim() || t.ref?.trim()).length },
  { id: 'larga', targets: [30, 45, 60], label: (n) => `Una tarea de ${hm(n)} o más sin cortar`, measure: (ts) => Math.floor(Math.max(0, ...ts.map((t) => t.seconds)) / 60), unit: hm },
  { id: 'temprano', targets: [1], label: () => 'Arrancá una tarea antes de las 10:00', measure: (ts) => ts.filter((t) => t.start && t.start < '10:00').length },
]

export const QUESTS_PER_DAY = 3

export type Quest = { id: QuestId; key: string; label: string; target: number; progress: number; done: boolean; claimed: boolean; unit?: (n: number) => string }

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
export function questsFor(date: string): { id: QuestId; target: number }[] {
  const r = rng(`misiones:${date}`)
  const pool = [...QUEST_POOL]
  const out: { id: QuestId; target: number }[] = []
  while (out.length < QUESTS_PER_DAY) {
    const q = pool.splice(Math.floor(r() * pool.length), 1)[0]
    out.push({ id: q.id, target: q.targets[Math.floor(r() * q.targets.length)] })
  }
  return out
}

export function questStatus(date: string, tasks: Task[], claimed: string[] = []): Quest[] {
  const day = tasks.filter((t) => t.date === date)
  return questsFor(date).map(({ id, target }) => {
    const def = QUEST_POOL.find((q) => q.id === id)!
    const progress = def.measure(day)
    const key = `${date}:${id}`
    return { id, key, label: def.label(target), target, progress, done: progress >= target, claimed: claimed.includes(key), unit: def.unit }
  })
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

/** Lo que se guarda: misiones reclamadas, días protegidos con una gema (`shields`), desde cuándo se repasan los días (`since`) y hasta cuál ya se repasó (`settled`). */
export type LootState = { claimed: string[]; shields: string[]; since?: string; settled?: string }
export const EMPTY_LOOT: LootState = { claimed: [], shields: [] }

/** Lee lo guardado (también el formato viejo con cofres y vidas: lo que ya no existe se ignora). */
export function migrateLoot(raw: unknown): LootState {
  const r = (raw ?? {}) as Partial<LootState> & { rests?: unknown }
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
  const shields = [...new Set([...list(r.shields), ...list(r.rests)])].sort()
  return {
    claimed: list(r.claimed), shields,
    ...(typeof r.since === 'string' ? { since: r.since } : {}),
    ...(typeof r.settled === 'string' ? { settled: r.settled } : {}),
  }
}

// ---- gemas ----

/** Gemas libres: una cada 5 días con tareas, menos las que ya protegieron algún día. */
export function freeGems(tasks: Task[], state: LootState): number {
  const activeDays = new Set(tasks.map((t) => t.date)).size
  return Math.max(0, Math.floor(activeDays / GEM_EVERY) - state.shields.length)
}

/**
 * Repasa los días que pasaron desde la última visita: a cada día sin tareas le pone una gema de protector mientras
 * haya gemas libres. La primera vez sólo marca el arranque (no castiga el pasado). Devuelve el mismo objeto si no cambia nada.
 */
export function settleDays(tasks: Task[], state: LootState, today: string): LootState {
  const yesterday = addDays(today, -1)
  if (!state.since) return { ...state, since: today, settled: yesterday }
  if (state.settled && state.settled >= yesterday) return state
  const active = new Set(tasks.map((t) => t.date))
  let free = freeGems(tasks, state)
  const shields = [...state.shields]
  const from = addDays(state.settled ?? addDays(state.since, -1), 1)
  for (let d = from < state.since ? state.since : from; d <= yesterday; d = addDays(d, 1)) {
    if (active.has(d) || shields.includes(d) || free <= 0) continue
    shields.push(d)
    free--
  }
  return { ...state, shields, settled: yesterday }
}

// ---- resumen ----

export type Wallet = { coins: number; dollars: number; stars: number; gems: number }
export type LootSummary = { wallet: Wallet; xp: number; level: Level; quests: Quest[] }

export function summarize(tasks: Task[], payments: Payment[], state: LootState, today: string): LootSummary {
  const dollars = earnedDollars(tasks, payments)
  const coins = coinsOf(dollars)
  // Misiones reclamadas: sólo valen si de verdad estaban cumplidas.
  const stars = state.claimed.filter((key) => questStatus(key.split(':')[0], tasks).some((q) => q.key === key && q.done)).length
  return { wallet: { coins, dollars, stars, gems: freeGems(tasks, state) }, xp: coins, level: levelFor(coins), quests: questStatus(today, tasks, state.claimed) }
}

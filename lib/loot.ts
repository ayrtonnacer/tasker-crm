// Recompensas por registrar tiempo: monedas, cofres, misiones del día, vidas, gemas y niveles.
//
// Diseño (recompensa variable, Skinner / Sapolsky): al terminar una tarea hay ~50 % de probabilidad de premio, la máxima
// incertidumbre; con premio seguro o muy probable el efecto baja. El premio base (1 moneda por dólar ganado, o por cada
// 5 minutos si la tarea no se cobra) es seguro; lo que engancha es el premio extra, de tamaño y rareza variables.
//
// Vidas y gemas, como en Duolingo: cada día sin registrar perdés una vida (de 5) y cada día que registrás recuperás una.
// Sin vidas no caen cofres. Una gema es un protector de racha: si un día no registrás, se gasta sola y no perdés ni la
// racha ni la vida.
//
// Todo se DERIVA de las tareas con una semilla por id: recargar la página no cambia el resultado ni deja "volver a tirar".
// Lo único que se guarda es lo que pasó y no se puede recalcular (cofres abiertos, misiones reclamadas, días protegidos,
// cofres de las metas del mes).
import type { Task } from './game'
import type { SpriteName } from './sprites'

export type Tier = 'comun' | 'poco' | 'raro' | 'epico' | 'legendario'
export const TIERS: { id: Tier; label: string; weight: number; chest: SpriteName | null; coins: [number, number]; gems: number; gemChance: number; stars: [number, number] }[] = [
  { id: 'comun', label: 'Común', weight: 55, chest: null, coins: [5, 15], gems: 0, gemChance: 0, stars: [0, 0] },
  { id: 'poco', label: 'Poco común', weight: 25, chest: 'chest-verde', coins: [15, 35], gems: 1, gemChance: 0.3, stars: [0, 0] },
  { id: 'raro', label: 'Raro', weight: 13, chest: 'chest-azul', coins: [40, 90], gems: 1, gemChance: 0.65, stars: [0, 1] },
  { id: 'epico', label: 'Épico', weight: 6, chest: 'chest-roja', coins: [100, 200], gems: 1, gemChance: 1, stars: [1, 2] },
  { id: 'legendario', label: 'Legendario', weight: 1, chest: 'chestgold-roja', coins: [250, 500], gems: 2, gemChance: 1, stars: [3, 3] },
]
export const tierInfo = (t: Tier) => TIERS.find((x) => x.id === t)!
export const tierRank = (t: Tier) => TIERS.findIndex((x) => x.id === t)

/** Probabilidad de premio por tarea: 50 % es donde más engancha la incertidumbre. */
export const DROP_CHANCE = 0.5
/** Máximo de tareas seguidas sin premio: un piso para que la mala suerte no desanime. */
export const PITY = 4
/** Una tarea tiene que durar al menos esto para tirar (evita registrar tareas de 1 segundo para farmear). */
export const MIN_DROP_SECONDS = 300
/** Probabilidad de "golpe de suerte": el premio sale triplicado. */
export const CRIT_CHANCE = 0.08
export const MAX_HEARTS = 5

// ---- azar determinista ----

export function hashSeed(s: string): number {
  let h = 1779033703 ^ s.length
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 3432918353)
    h = (h << 13) | (h >>> 19)
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507)
  h = Math.imul(h ^ (h >>> 13), 3266489909)
  return (h ^ (h >>> 16)) >>> 0
}

/** Generador (mulberry32) que da siempre la misma secuencia para la misma semilla. */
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

const between = (r: () => number, [lo, hi]: [number, number]) => lo + Math.floor(r() * (hi - lo + 1))

function rollTier(r: () => number, seconds: number): Tier {
  // Las tareas largas mejoran un poco las chances de lo raro (hasta el doble con 2 h).
  const boost = 1 + Math.min(1, seconds / 7200)
  const weights = TIERS.map((t, i) => t.weight * (i >= 2 ? boost : 1))
  let x = r() * weights.reduce((a, b) => a + b, 0)
  for (let i = 0; i < TIERS.length; i++) {
    x -= weights[i]
    if (x < 0) return TIERS[i].id
  }
  return 'comun'
}

// ---- fechas ----

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00`)
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function mondayOf(date: string): string {
  const d = new Date(`${date}T12:00:00`)
  return addDays(date, -((d.getDay() + 6) % 7))
}

// ---- gemas ----

export const GEM_SHAPES = ['gem', 'gemrect', 'gemdiamond'] as const
export const GEM_COLORS = ['azul', 'rosa', 'verde', 'rojo'] as const
export type GemId = `${(typeof GEM_SHAPES)[number]}-${(typeof GEM_COLORS)[number]}`
export const ALL_GEMS: GemId[] = GEM_SHAPES.flatMap((s) => GEM_COLORS.map((c) => `${s}-${c}` as GemId))

// ---- monedas seguras ----

/**
 * Monedas que va dando el tiempo: 1 por dólar ganado; si la tarea no se cobra, 1 cada 5 minutos (hasta 30).
 * Es lo que saltan del reloj mientras corre el timer.
 */
export function coinsSoFar(seconds: number, amount: number): number {
  if (amount > 0) return Math.floor(amount)
  return Math.min(30, Math.floor(seconds / 300))
}

/** Monedas seguras de una tarea: las del tiempo, +2 si dejaste una nota, +1 si cargaste el Task ID, +3 por la primera del día. */
export function taskCoins(t: Pick<Task, 'seconds' | 'note' | 'ref'> & { amount?: number }, firstOfDay: boolean): number {
  let c = coinsSoFar(t.seconds, t.amount ?? 0)
  if (t.note?.trim()) c += 2
  if (t.ref?.trim()) c += 1
  if (firstOfDay && t.seconds >= 60) c += 3
  return c
}

// ---- premios ----

export type DropSource = 'tarea' | 'misiones' | 'meta'
/** Premio de una tarea, de las misiones o de una meta del mes. Sin cofre: monedas al instante. Con cofre: queda para abrir. */
export type Drop = { id: string; tier: Tier; date: string; source: DropSource; chest: boolean; coins: number; crit: boolean }
export type Contents = { coins: number; crit: boolean; gems: GemId[]; stars: number }

const byTime = (a: Task, b: Task) => a.date.localeCompare(b.date) || a.id - b.id

function rollDrop(t: Task, force: boolean, chestsAllowed: boolean): Drop | null {
  const r = rng(`tarea:${t.id}`)
  const hit = r() < DROP_CHANCE
  if (!hit && !force) return null
  let tier = rollTier(r, t.seconds)
  const crit = r() < CRIT_CHANCE
  // Sin vidas no caen cofres: lo que iba a ser un cofre llega como un puñado de monedas.
  if (!chestsAllowed && tier !== 'comun') tier = 'poco'
  const chest = tierInfo(tier).chest !== null && tier !== 'poco'
  const coins = chest ? 0 : between(r, tierInfo(tier).coins) * (crit ? 3 : 1)
  return { id: `t:${t.id}`, tier, date: t.date, source: 'tarea', chest, coins, crit: chest ? false : crit }
}

/**
 * Monedas seguras y premios de todas las tareas, en orden cronológico. `maxWeeklyHours` (0 = sin techo): pasado el techo
 * de la semana ya no hay monedas ni premios, para que el juego no empuje a trabajar de más. `noChestDays`: días que
 * arrancaste sin vidas.
 */
export function lootFromTasks(tasks: Task[], maxWeeklyHours = 0, noChestDays: Set<string> = new Set()): { baseCoins: number; drops: Drop[]; rested: Set<number> } {
  const sorted = [...tasks].sort(byTime)
  const seenDays = new Set<string>()
  const weekSecs = new Map<string, number>()
  const rested = new Set<number>()
  const drops: Drop[] = []
  let baseCoins = 0
  let misses = 0
  for (const t of sorted) {
    const first = !seenDays.has(t.date)
    seenDays.add(t.date)
    const wk = mondayOf(t.date)
    const before = weekSecs.get(wk) ?? 0
    weekSecs.set(wk, before + t.seconds)
    if (maxWeeklyHours > 0 && before >= maxWeeklyHours * 3600) { rested.add(t.id); continue }
    baseCoins += taskCoins(t, first)
    if (t.seconds < MIN_DROP_SECONDS) continue
    const drop = rollDrop(t, misses >= PITY, !noChestDays.has(t.date))
    if (drop) { drops.push(drop); misses = 0 } else misses++
  }
  return { baseCoins, drops, rested }
}

/** Qué hay adentro de un cofre. Fijo para ese cofre: abrirlo de nuevo o recargar no cambia nada. */
export function openChest(drop: Pick<Drop, 'id' | 'tier'>): Contents {
  const info = tierInfo(drop.tier)
  const r = rng(`cofre:${drop.id}`)
  const crit = r() < CRIT_CHANCE
  const coins = between(r, info.coins) * (crit ? 3 : 1)
  const gems: GemId[] = []
  if (r() < info.gemChance) {
    const shape = drop.tier === 'epico' || drop.tier === 'legendario' ? 'gemdiamond' : drop.tier === 'raro' ? 'gemrect' : 'gem'
    for (let i = 0; i < info.gems; i++) gems.push(`${i === 0 ? shape : 'gem'}-${GEM_COLORS[Math.floor(r() * GEM_COLORS.length)]}`)
  }
  // Estrellas: siempre en épico y legendario; en raro, 4 de cada 10 cofres.
  const stars = info.stars[1] === 0 ? 0 : info.stars[0] > 0 || r() < 0.4 ? between(r, info.stars) : 0
  return { coins, crit, gems, stars }
}

/**
 * Monedas por las metas del mes (antes eran cofres): una pila por cada micro objetivo que pasaste y una bolsa por la meta.
 * Micro objetivo n: 20·n monedas; la meta, 150. Las pilas van de bronce a oro y la meta es la bolsa con "$".
 */
export type Milestone = { value: number; coins: number; tier: Tier; goal: boolean }
export function milestoneMarks(steps: number[], target: number): Milestone[] {
  if (target <= 0) return []
  const marks = [...steps.filter((s) => s < target), target]
  return marks.map((value, i) => {
    const goal = i === marks.length - 1
    return { value, goal, coins: goal ? 150 : 20 * (i + 1), tier: goal ? 'legendario' : i === marks.length - 2 ? 'epico' : 'raro' }
  })
}

/** Premios de las metas del mes ya cumplidas. Son monedas al instante (no cofres); `id` incluye el mes, así no se repiten. */
export function milestoneDrops(month: string, earned: number, steps: number[], target: number, date: string): Drop[] {
  return milestoneMarks(steps, target).flatMap((m, i) => (earned < m.value ? [] : [{ id: `m:${month}:${i}`, tier: m.tier, date, source: 'meta' as const, chest: false, coins: m.coins, crit: false }]))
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
export const QUEST_COINS = 10

export type Quest = { id: QuestId; key: string; label: string; target: number; progress: number; done: boolean; claimed: boolean; unit?: (n: number) => string }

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

/** Nivel n arranca en 100·(n−1)² XP (la XP es todo lo ganado en monedas). */
export function levelFor(xp: number): Level {
  const n = Math.floor(Math.sqrt(Math.max(0, xp) / XP_STEP)) + 1
  const from = XP_STEP * (n - 1) ** 2
  const to = XP_STEP * n ** 2
  const title = [...LEVEL_TITLES].reverse().find((t) => n >= t.from)!.title
  return { n, title, xp, from, to, pct: Math.round(((xp - from) / (to - from)) * 100) }
}

// ---- estado guardado ----

/**
 * Lo que se guarda: cofres abiertos, misiones reclamadas, días protegidos con una gema (`shields`), cofres de metas
 * (`extra`), desde cuándo cuentan las vidas (`since`) y hasta qué día ya se repasaron los días sin registrar (`settled`).
 */
export type LootState = { opened: string[]; claimed: string[]; shields: string[]; extra: Drop[]; since?: string; settled?: string }
export const EMPTY_LOOT: LootState = { opened: [], claimed: [], shields: [], extra: [] }

export function migrateLoot(raw: unknown): LootState {
  const r = (raw ?? {}) as Partial<LootState> & { rests?: unknown }
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
  const extra = Array.isArray(r.extra) ? r.extra.filter((d): d is Drop => !!d && typeof (d as Drop).id === 'string' && typeof (d as Drop).tier === 'string') : []
  // `rests` (versión anterior: días salvados con un corazón) pasan a ser días protegidos.
  const shields = [...new Set([...list(r.shields), ...list(r.rests)])].sort()
  return {
    opened: list(r.opened), claimed: list(r.claimed), shields, extra,
    ...(typeof r.since === 'string' ? { since: r.since } : {}),
    ...(typeof r.settled === 'string' ? { settled: r.settled } : {}),
  }
}

// ---- vidas ----

/**
 * Vidas día por día desde `since`: cada día con tareas suma una (hasta 5), cada día protegido queda igual y cada día sin
 * registrar resta una. `atStart` = vidas al empezar cada día; `hearts` = vidas ahora (hoy cuenta si ya registraste).
 */
export function livesFor(activeDates: Set<string>, shields: Set<string>, since: string, today: string): { hearts: number; atStart: Map<string, number>; lost: string[] } {
  const atStart = new Map<string, number>()
  const lost: string[] = []
  let h = MAX_HEARTS
  for (let d = since; d <= today; d = addDays(d, 1)) {
    atStart.set(d, h)
    if (activeDates.has(d)) h = Math.min(MAX_HEARTS, h + 1)
    else if (d < today && !shields.has(d)) { h = Math.max(0, h - 1); lost.push(d) }
  }
  return { hearts: h, atStart, lost }
}

/** Gemas encontradas en cofres abiertos (la colección; gastarlas como protector no las saca del álbum). */
function gemsFound(drops: Drop[], opened: string[]): Partial<Record<GemId, number>> {
  const out: Partial<Record<GemId, number>> = {}
  for (const d of drops) {
    if (!d.chest || !opened.includes(d.id)) continue
    for (const g of openChest(d).gems) out[g] = (out[g] ?? 0) + 1
  }
  return out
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
  const drops = [...lootFromTasks(tasks).drops, ...questChests(tasks), ...state.extra]
  let free = Object.values(gemsFound(drops, state.opened)).reduce((a, b) => a + (b ?? 0), 0) - state.shields.length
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

function questChests(tasks: Task[]): Drop[] {
  const out: Drop[] = []
  for (const date of new Set(tasks.map((t) => t.date))) {
    if (questStatus(date, tasks).every((q) => q.done)) out.push({ id: `q:${date}`, tier: 'poco', date, source: 'misiones', chest: true, coins: 0, crit: false })
  }
  return out
}

export type Wallet = { coins: number; stars: number; hearts: number; gems: number; found: Partial<Record<GemId, number>> }
export type LootSummary = {
  drops: Drop[]
  /** Cofres sin abrir, los más raros primero. */
  pending: Drop[]
  wallet: Wallet
  xp: number
  level: Level
  quests: Quest[]
  /** Con las 3 misiones de hoy hechas hay un cofre. */
  questsAllDone: boolean
  /** Hoy arrancaste sin vidas: no caen cofres hasta mañana. */
  noChestsToday: boolean
  rested: Set<number>
}

export function summarize(tasks: Task[], state: LootState, today: string, maxWeeklyHours = 0): LootSummary {
  const active = new Set(tasks.map((t) => t.date))
  const lives = livesFor(active, new Set(state.shields), state.since ?? today, today)
  const noChestDays = new Set([...lives.atStart].filter(([, h]) => h === 0).map(([d]) => d))
  const { baseCoins, drops: taskDrops, rested } = lootFromTasks(tasks, maxWeeklyHours, noChestDays)

  const seen = new Set<string>()
  const drops = [...taskDrops, ...questChests(tasks), ...state.extra]
    .filter((d) => (seen.has(d.id) ? false : (seen.add(d.id), true)))
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))

  const found = gemsFound(drops, state.opened)
  const wallet: Wallet = { coins: baseCoins, stars: 0, hearts: lives.hearts, gems: 0, found }
  for (const d of drops) {
    if (!d.chest) { wallet.coins += d.coins; continue }
    if (!state.opened.includes(d.id)) continue
    const c = openChest(d)
    wallet.coins += c.coins
    wallet.stars += c.stars
  }
  // Misiones reclamadas: sólo valen si de verdad estaban cumplidas.
  for (const key of state.claimed) {
    const [date] = key.split(':')
    if (questStatus(date, tasks).some((q) => q.key === key && q.done)) { wallet.coins += QUEST_COINS; wallet.stars += 1 }
  }
  wallet.gems = Math.max(0, Object.values(found).reduce((a, b) => a + (b ?? 0), 0) - state.shields.length)

  const pending = drops.filter((d) => d.chest && !state.opened.includes(d.id)).sort((a, b) => tierRank(b.tier) - tierRank(a.tier) || b.date.localeCompare(a.date))
  const quests = questStatus(today, tasks, state.claimed)
  return {
    drops, pending, wallet, xp: wallet.coins, level: levelFor(wallet.coins), quests, questsAllDone: quests.every((q) => q.done),
    noChestsToday: noChestDays.has(today), rested,
  }
}

/** Premio inmediato de una tarea recién registrada (si lo hubo), para el festejo. Mira el estado después de sumarla. */
export function dropOfTask(tasksAfter: Task[], taskId: number, state: LootState, today: string, maxWeeklyHours = 0): Drop | null {
  return summarize(tasksAfter, state, today, maxWeeklyHours).drops.find((d) => d.id === `t:${taskId}`) ?? null
}

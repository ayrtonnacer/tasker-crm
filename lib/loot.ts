// Recompensas por registrar tiempo: monedas, cofres, misiones del día y niveles.
//
// Diseño (recompensa variable, Skinner / Sapolsky): al terminar una tarea hay ~50 % de probabilidad de premio, la máxima
// incertidumbre; con premio seguro o muy probable el efecto baja. El premio base (monedas por tiempo y por dejar la tarea
// bien anotada) es seguro y chico; lo que engancha es el premio extra, de tamaño y rareza variables.
//
// Todo se DERIVA de las tareas con una semilla por id: recargar la página no cambia el resultado ni deja "volver a tirar".
// Lo único que se guarda es lo que decidís vos (cofres abiertos, misiones reclamadas, días de descanso).
import type { Task } from './game'
import type { SpriteName } from './sprites'

export type Tier = 'comun' | 'poco' | 'raro' | 'epico' | 'legendario'
export const TIERS: { id: Tier; label: string; weight: number; chest: SpriteName | null; coins: [number, number]; gemChance: number; stars: [number, number]; heartChance: number }[] = [
  { id: 'comun', label: 'Común', weight: 55, chest: null, coins: [3, 8], gemChance: 0, stars: [0, 0], heartChance: 0 },
  { id: 'poco', label: 'Poco común', weight: 25, chest: 'chest-verde', coins: [12, 24], gemChance: 0.25, stars: [0, 0], heartChance: 0.05 },
  { id: 'raro', label: 'Raro', weight: 13, chest: 'chest-azul', coins: [30, 70], gemChance: 0.55, stars: [0, 1], heartChance: 0.1 },
  { id: 'epico', label: 'Épico', weight: 6, chest: 'chest-roja', coins: [80, 150], gemChance: 1, stars: [1, 2], heartChance: 0.25 },
  { id: 'legendario', label: 'Legendario', weight: 1, chest: 'chestgold-roja', coins: [200, 400], gemChance: 1, stars: [3, 3], heartChance: 1 },
]
export const tierInfo = (t: Tier) => TIERS.find((x) => x.id === t)!

/** Probabilidad de premio por tarea: 50 % es donde más engancha la incertidumbre. */
export const DROP_CHANCE = 0.5
/** Máximo de tareas seguidas sin premio: un piso para que la mala suerte no desanime. */
export const PITY = 4
/** Una tarea tiene que durar al menos esto para tirar (evita registrar tareas de 1 segundo para farmear). */
export const MIN_DROP_SECONDS = 300
/** Probabilidad de "golpe de suerte": el premio sale triplicado. */
export const CRIT_CHANCE = 0.08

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

// ---- gemas ----

export const GEM_SHAPES = ['gem', 'gemrect', 'gemdiamond'] as const
export const GEM_COLORS = ['azul', 'rosa', 'verde', 'rojo'] as const
export type GemId = `${(typeof GEM_SHAPES)[number]}-${(typeof GEM_COLORS)[number]}`
export const ALL_GEMS: GemId[] = GEM_SHAPES.flatMap((s) => GEM_COLORS.map((c) => `${s}-${c}` as GemId))

// ---- premios ----

export type DropSource = 'tarea' | 'misiones'
/** Premio de una tarea o de las misiones. Sin cofre: monedas al instante. Con cofre: queda para abrir. */
export type Drop = { id: string; tier: Tier; date: string; source: DropSource; chest: boolean; coins: number; crit: boolean }
export type Contents = { coins: number; crit: boolean; gem: GemId | null; stars: number; hearts: number }

/** Monedas seguras de una tarea: 1 cada 5 min (hasta 30), +2 si dejaste una nota, +1 si cargaste el Task ID, +3 por la primera del día. */
export function taskCoins(t: Pick<Task, 'seconds' | 'note' | 'ref'>, firstOfDay: boolean): number {
  const mins = Math.floor(t.seconds / 60)
  let c = Math.min(30, Math.floor(mins / 5))
  if (t.note?.trim()) c += 2
  if (t.ref?.trim()) c += 1
  if (firstOfDay && mins >= 1) c += 3
  return c
}

function mondayOf(date: string): string {
  const d = new Date(`${date}T12:00:00`)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d.toISOString().slice(0, 10)
}

const byTime = (a: Task, b: Task) => a.date.localeCompare(b.date) || a.id - b.id

/** Premio de una tarea según su id (sin el piso de mala suerte: eso depende de las tareas anteriores). */
function rollDrop(t: Task, force: boolean): Drop | null {
  const r = rng(`tarea:${t.id}`)
  const hit = r() < DROP_CHANCE
  if (!hit && !force) return null
  const tier = rollTier(r, t.seconds)
  const info = tierInfo(tier)
  const chest = info.chest !== null && tier !== 'poco'
  const crit = r() < CRIT_CHANCE
  const coins = chest ? 0 : between(r, info.coins) * (crit ? 3 : 1)
  return { id: `t:${t.id}`, tier, date: t.date, source: 'tarea', chest, coins, crit: chest ? false : crit }
}

/**
 * Monedas seguras y premios de todas las tareas, en orden cronológico. `maxWeeklyHours` (0 = sin techo): pasado el techo
 * de la semana ya no hay monedas ni premios, para que el juego no empuje a trabajar de más.
 */
export function lootFromTasks(tasks: Task[], maxWeeklyHours = 0): { baseCoins: number; drops: Drop[]; rested: Set<number> } {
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
    const drop = rollDrop(t, misses >= PITY)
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
  let gem: GemId | null = null
  if (r() < info.gemChance) {
    const shape = drop.tier === 'epico' || drop.tier === 'legendario' ? 'gemdiamond' : drop.tier === 'raro' ? 'gemrect' : 'gem'
    gem = `${shape}-${GEM_COLORS[Math.floor(r() * GEM_COLORS.length)]}`
  }
  // Estrellas: siempre en épico y legendario; en raro, 4 de cada 10 cofres.
  const stars = info.stars[1] === 0 ? 0 : info.stars[0] > 0 || r() < 0.4 ? between(r, info.stars) : 0
  const hearts = r() < info.heartChance ? 1 : 0
  return { coins, crit, gem, stars, hearts }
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
export const QUEST_COINS = 5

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
const XP_STEP = 40
export type Level = { n: number; title: string; xp: number; from: number; to: number; pct: number }

/** Nivel n arranca en 40·(n−1)² XP (la XP es todo lo ganado en monedas, lo gastes o no). */
export function levelFor(xp: number): Level {
  const n = Math.floor(Math.sqrt(Math.max(0, xp) / XP_STEP)) + 1
  const from = XP_STEP * (n - 1) ** 2
  const to = XP_STEP * n ** 2
  const title = [...LEVEL_TITLES].reverse().find((t) => n >= t.from)!.title
  return { n, title, xp, from, to, pct: Math.round(((xp - from) / (to - from)) * 100) }
}

// ---- estado guardado y resumen ----

/** Lo único que se guarda: cofres abiertos, misiones reclamadas y días de descanso (cada uno gasta un corazón). */
export type LootState = { opened: string[]; claimed: string[]; rests: string[] }
export const EMPTY_LOOT: LootState = { opened: [], claimed: [], rests: [] }

export function migrateLoot(raw: unknown): LootState {
  const r = (raw ?? {}) as Partial<LootState>
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
  return { opened: list(r.opened), claimed: list(r.claimed), rests: list(r.rests) }
}

export type Wallet = { coins: number; gems: Partial<Record<GemId, number>>; stars: number; hearts: number }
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
  rested: Set<number>
}

export function summarize(tasks: Task[], state: LootState, today: string, maxWeeklyHours = 0): LootSummary {
  const { baseCoins, drops: taskDrops, rested } = lootFromTasks(tasks, maxWeeklyHours)

  // Cofre por cumplir las 3 misiones de un día.
  const questDrops: Drop[] = []
  for (const date of new Set(tasks.map((t) => t.date))) {
    if (questStatus(date, tasks).every((q) => q.done)) questDrops.push({ id: `q:${date}`, tier: 'poco', date, source: 'misiones', chest: true, coins: 0, crit: false })
  }
  const drops = [...taskDrops, ...questDrops].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))

  const wallet: Wallet = { coins: baseCoins, gems: {}, stars: 0, hearts: 0 }
  for (const d of drops) {
    if (!d.chest) { wallet.coins += d.coins; continue }
    if (!state.opened.includes(d.id)) continue
    const c = openChest(d)
    wallet.coins += c.coins
    wallet.stars += c.stars
    wallet.hearts += c.hearts
    if (c.gem) wallet.gems[c.gem] = (wallet.gems[c.gem] ?? 0) + 1
  }
  // Misiones reclamadas: sólo valen si de verdad estaban cumplidas.
  for (const key of state.claimed) {
    const [date] = key.split(':')
    if (questStatus(date, tasks).some((q) => q.key === key && q.done)) { wallet.coins += QUEST_COINS; wallet.stars += 1 }
  }
  wallet.hearts = Math.max(0, wallet.hearts - state.rests.length)

  const order = (d: Drop) => TIERS.findIndex((t) => t.id === d.tier)
  const pending = drops.filter((d) => d.chest && !state.opened.includes(d.id)).sort((a, b) => order(b) - order(a) || b.date.localeCompare(a.date))
  const quests = questStatus(today, tasks, state.claimed)
  return { drops, pending, wallet, xp: wallet.coins, level: levelFor(wallet.coins), quests, questsAllDone: quests.every((q) => q.done), rested }
}

/** Un corazón salva un día sin registrar: sólo días pasados sin tareas, que no estén ya salvados. */
export function canRest(date: string, today: string, taskDates: Set<string>, state: LootState, hearts: number): boolean {
  return hearts > 0 && date < today && !taskDates.has(date) && !state.rests.includes(date)
}

/** Premio inmediato de una tarea recién registrada (si lo hubo), para el festejo. Mira el estado después de sumarla. */
export function dropOfTask(tasksAfter: Task[], taskId: number, maxWeeklyHours = 0): Drop | null {
  return lootFromTasks(tasksAfter, maxWeeklyHours).drops.find((d) => d.id === `t:${taskId}`) ?? null
}

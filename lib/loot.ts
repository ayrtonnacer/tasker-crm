// Juego sobre el trabajo real: monedas, misiones del día, gemas, protectores de racha, logros y niveles.
//
// Regla de oro: 1 moneda = 1 dólar COBRADO (lo que entró al banco o a la cuenta). Lo único al azar es el premio del día, en gemas (lib/daily.ts).
// Las monedas no se gastan nunca ni se cambian por gemas: son la plata de verdad.
//
// Gemas = la moneda blanda de los buenos hábitos. Se ganan con las misiones del día (que apuntan a lo que hoy frena tus
// ingresos, a arrancar y a seguir contactos), por registrar tareas (con tope), los cofres, la revisión semanal y los logros. Se gastan en tus antojos (premios de
// verdad que definís vos) y en protectores de racha (PROTECTOR_COST, hasta MAX_PROTECTORS guardados). Un día sin
// registrar usa un protector solo y la racha sigue. No hay vidas ni castigos.
//
// Todo se DERIVA de las tareas, los pagos y el radar. Lo único que se guarda es lo que no se puede recalcular (`LootState`):
// protectores comprados y días protegidos, revisiones hechas, logros ya festejados, desde cuándo se cuentan las gemas, qué
// misiones tocaron cada día (dependen de la restricción de ese día), en qué días arrancaste algo del backlog y tus antojos.
import type { Client, Contact, Payment, PlanItem, Project, Signal, Task } from './game'
import type { Stage } from './constraint'
import { applicationDates, examDates, isEntryWork } from './pipeline'
import { addDays, weekStart } from './dates'
import { PICK_ID, WEEK_DAY_OPTIONS, pendingChests, seasonGems, type Bet, type Bundle, type Chest, type CosmeticKind } from './season'

export { addDays, weekStart }

// ---- monedas: 1 por dólar ----

/** Dólares cobrados en total: todos los pagos marcados como cobrados (cobros, payouts y bonus). Las tareas no suman. */
export function collectedDollars(payments: Payment[]): number {
  return Math.round(payments.filter((p) => p.paid).reduce((s, p) => s + (p.amount > 0 ? p.amount : 0), 0) * 100) / 100
}

/** Monedas de un monto: las enteras. US$ 12,90 son 12 monedas. */
export const coinsOf = (dollars: number): number => Math.floor(Math.max(0, dollars) + 1e-9)

// ---- datos que mira el juego ----

/** Lo que mira el juego (todo opcional: lo que falte cuenta como vacío). `dailySeconds` = meta de horas por día (0 = sin meta). */
export type LootData = { tasks?: Task[]; payments?: Payment[]; signals?: Signal[]; contacts?: Contact[]; plan?: PlanItem[]; projects?: Project[]; clients?: Client[]; dailySeconds?: number }
/** `applied`: postulaciones; `exams`/`passed`: exámenes rendidos y aprobados; `examSeconds`: tiempo dedicado a entrar a un proyecto. */
export type Day = { tasks: Task[]; payments: Payment[]; signals: Signal[]; contacts: Contact[]; plan: PlanItem[]; applied: number; exams: number; passed: number; examSeconds: number; start?: StartKind }
const emptyDay = (): Day => ({ tasks: [], payments: [], signals: [], contacts: [], plan: [], applied: 0, exams: 0, passed: 0, examSeconds: 0 })

/** Agrupa todo por fecha, una sola vez. Los pagos en 0 no cuentan (no se puede inflar cargando pagos vacíos). */
export function byDate(data: LootData, state?: LootState): Map<string, Day> {
  const m = new Map<string, Day>()
  const get = (d: string) => { let x = m.get(d); if (!x) { x = emptyDay(); m.set(d, x) } return x }
  const projectOf = new Map((data.projects ?? []).map((p) => [p.id, p]))
  for (const t of data.tasks ?? []) {
    const day = get(t.date)
    day.tasks.push(t)
    const p = t.projectId ? projectOf.get(t.projectId) : undefined
    if (p && isEntryWork(p, t.date)) day.examSeconds += t.seconds
  }
  for (const p of data.payments ?? []) if (p.amount > 0 && p.date) get(p.date).payments.push(p)
  for (const s of data.signals ?? []) if (s.date) get(s.date).signals.push(s)
  for (const c of data.contacts ?? []) for (const d of new Set([...(c.checks ?? []), ...(c.checkedAt ? [c.checkedAt] : [])])) get(d).contacts.push(c)
  for (const i of data.plan ?? []) if (i.done && i.doneAt) get(i.doneAt).plan.push(i)
  for (const d of applicationDates(data.projects ?? [], data.clients ?? [])) get(d).applied++
  const exams = examDates(data.projects ?? [])
  for (const d of exams.done) get(d).exams++
  for (const d of exams.passed) get(d).passed++
  for (const [d, kind] of Object.entries(state?.starts ?? {})) get(d).start = kind
  return m
}

// ---- misiones del día ----

export type QuestId = 'memo' | 'larga' | 'backlog' | 'meta' | 'pago' | 'radar' | 'postular' | 'examen' | 'cobro' | 'arranque'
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

const hm = (mins: number) => (mins > 0 && mins % 60 === 0 ? `${mins / 60} h` : mins > 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${mins} min`)
const minutes = (ts: Task[]) => Math.floor(ts.reduce((s, t) => s + t.seconds, 0) / 60)

// Las misiones de antes: tres al azar por fecha. Siguen acá para que las gemas de esos días no cambien.
const QUEST_POOL: QuestDef[] = [
  { id: 'memo', targets: () => [1, 2], label: (n) => `Dejá una nota o un Task ID en ${n === 1 ? 'una tarea' : `${n} tareas`}`, measure: (d) => d.tasks.filter((t) => t.note?.trim() || t.ref?.trim()).length },
  { id: 'larga', targets: () => [30, 45, 60], label: (n) => `Una tarea de ${hm(n)} o más sin cortar`, measure: (d) => Math.floor(Math.max(0, ...d.tasks.map((t) => t.seconds)) / 60), unit: hm },
  { id: 'backlog', targets: () => [1, 2], label: (n) => (n === 1 ? 'Terminá una tarea del backlog' : `Terminá ${n} tareas del backlog`), measure: (d) => d.tasks.filter((t) => t.plan).length + d.plan.length },
  { id: 'meta', targets: (c) => [Math.max(30, Math.round(c.dailySeconds / 60))], label: (n) => `Llegá a tus ${hm(n)} de hoy`, measure: (d) => minutes(d.tasks), unit: hm, available: (c) => c.dailySeconds > 0 },
  { id: 'pago', targets: () => [1], label: () => 'Cargá un pago', measure: (d) => d.payments.length },
  { id: 'radar', targets: () => [1], label: () => 'Anotá una señal o revisá a alguien del radar', measure: (d) => d.signals.length + d.contacts.length },
]

/** Un pendiente de reclamar plata ("Reclamar pagos atrasados", "Revisar el pago de Outlier"). */
const CLAIM = /reclam|cobr|\bpagos?\b/i

// Misiones de ahora: apuntan a lo que mueve la plata. Ninguna premia trabajar más horas de las que te propusiste.
const NEW_QUESTS: QuestDef[] = [
  { id: 'postular', targets: () => [1, 2], label: (n) => (n === 1 ? 'Enviá una postulación' : `Enviá ${n} postulaciones`), measure: (d) => d.applied },
  { id: 'examen', targets: () => [25], label: (n) => `Rendí un examen o dedicale ${hm(n)}`, measure: (d) => (d.exams > 0 ? 25 : Math.min(25, Math.floor(d.examSeconds / 60))), unit: hm },
  { id: 'cobro', targets: () => [1], label: () => 'Reclamá un pago o cargá uno que llegó', measure: (d) => d.payments.length + d.plan.filter((i) => CLAIM.test(i.text)).length + d.tasks.filter((t) => t.plan && CLAIM.test(t.name)).length },
  { id: 'arranque', targets: () => [1], label: () => 'Empezá algo del backlog, aunque sean 2 minutos', measure: (d) => (d.start || d.tasks.some((t) => t.plan) ? 1 : 0) },
]
const QUEST_DEFS = new Map([...QUEST_POOL, ...NEW_QUESTS].map((q) => [q.id, q]))

export const QUESTS_PER_DAY = 3

export type Quest = { id: QuestId; key: string; label: string; target: number; progress: number; done: boolean; unit?: (n: number) => string; /** Ataca la restricción del día. */ focus?: boolean }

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

/** Las 3 misiones del sistema anterior para una fecha (días previos a `LootState.v2From`). */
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

// Cada día sale una misión de cada cosa: la restricción (lo que hoy frena tus ingresos), arrancar, y seguir o cuidar.
// Los candidatos van en orden: el primero sale y el siguiente es el reemplazo si la cambiás.
const FOCUS_QUESTS: Record<Stage, QuestId[]> = {
  trabajo: ['postular', 'examen'],
  tiempo: ['meta', 'larga'],
  tarifa: ['postular'], // la tarifa sube cambiando de proyecto o de plataforma
  cobro: ['cobro'],
  cuidado: ['memo'], // si te estás pasando de horas, nada que sume horas
}
const START_QUESTS: QuestId[] = ['arranque', 'larga']
const FOLLOW_QUESTS: QuestId[] = ['radar', 'memo', 'backlog']

/** Lo que hace falta para armar el día. `hasExam`: tenés un examen por rendir. */
export type PlanCtx = { stage?: Stage; hasExam?: boolean; dailySeconds?: number }
/** Las misiones de un día ("id:cuánto"), con la restricción que regía. `swapped`: ya usaste el cambio del día. */
export type DayPlan = { stage?: Stage; quests: string[]; swapped?: boolean }

function candidates(slot: number, date: string, ctx: PlanCtx): QuestId[] {
  if (slot === 1) return START_QUESTS
  if (slot === 2) {
    const n = Math.floor(rng(`seguir:${date}`)() * FOLLOW_QUESTS.length)
    return [...FOLLOW_QUESTS.slice(n), ...FOLLOW_QUESTS.slice(0, n)]
  }
  const own = FOCUS_QUESTS[ctx.stage ?? 'trabajo'].filter((id) => (id !== 'examen' || ctx.hasExam) && (id !== 'meta' || (ctx.dailySeconds ?? 0) > 0))
  // Con un examen por rendir, un día sale el examen y otro la postulación.
  const turned = own.includes('examen') && rng(`foco:${date}`)() < 0.5 ? [...own].reverse() : own
  return [...new Set([...turned, 'postular', 'radar', 'backlog', 'memo'] as QuestId[])]
}

function encodeQuest(id: QuestId, date: string, ctx: PlanCtx): string {
  // "Arrancar" siempre es chico: si toca una tarea sin cortar, son 30 minutos.
  const targets = id === 'larga' ? [30] : QUEST_DEFS.get(id)!.targets({ dailySeconds: ctx.dailySeconds ?? 0 })
  return `${id}:${targets[Math.floor(rng(`${id}:${date}`)() * targets.length)]}`
}

const questId = (q: string) => q.split(':')[0] as QuestId

/** Arma las 3 misiones de un día. La primera ataca la restricción, la segunda es arrancar y la tercera, seguir o cuidar. */
export function planQuests(date: string, ctx: PlanCtx): DayPlan {
  const used = new Set<QuestId>()
  const quests = [0, 1, 2].map((slot) => {
    const id = candidates(slot, date, ctx).find((x) => !used.has(x))!
    used.add(id)
    return encodeQuest(id, date, ctx)
  })
  return { ...(ctx.stage ? { stage: ctx.stage } : {}), quests }
}

/** Fija las misiones de hoy la primera vez que se abre la app en el día: aunque la restricción cambie, no se mueven. */
export function planDay(state: LootState, today: string, ctx: PlanCtx): LootState {
  if (state.v2From && state.v3From && state.v4From && state.days?.[today]) return state
  return { ...state, v2From: state.v2From ?? today, v3From: state.v3From ?? today, v4From: state.v4From ?? today, days: { ...(state.days ?? {}), [today]: state.days?.[today] ?? planQuests(today, ctx) } }
}

/** Cambia una misión de hoy por la que sigue en su lista (una vez por día, sin azar). `avoid`: las que ya cumpliste. Null si no se puede. */
export function swapQuest(state: LootState, today: string, slot: number, ctx: PlanCtx, avoid: QuestId[] = []): LootState | null {
  const day = state.days?.[today]
  if (!day || day.swapped || !day.quests[slot]) return null
  const used = new Set([...day.quests.map(questId), ...avoid])
  const id = candidates(slot, today, { ...ctx, stage: day.stage }).find((x) => !used.has(x))
  if (!id) return null
  const quests = day.quests.map((q, i) => (i === slot ? encodeQuest(id, today, ctx) : q))
  return { ...state, days: { ...state.days, [today]: { ...day, quests, swapped: true } } }
}

export type StartKind = 'backlog' | 'dificil'

/** Arrancaste algo del backlog. Si es de las que te cuestan, queda anotado así (vale más). */
export function addStart(state: LootState, today: string, hard: boolean): LootState {
  const cur = state.starts?.[today]
  const kind: StartKind = hard ? 'dificil' : 'backlog'
  if (cur === 'dificil' || cur === kind) return state
  return { ...state, starts: { ...(state.starts ?? {}), [today]: kind } }
}

function measured(date: string, day: Day, id: QuestId, target: number, focus?: boolean): Quest {
  const def = QUEST_DEFS.get(id)!
  const progress = def.measure(day)
  return { id, key: `${date}:${id}`, label: def.label(target), target, progress, done: progress >= target, unit: def.unit, ...(focus ? { focus } : {}) }
}

const oldQuests = (date: string, day: Day, ctx: Partial<QuestCtx>): Quest[] => questsFor(date, ctx).map(({ id, target }) => measured(date, day, id, target))

const isV2 = (date: string, state?: LootState) => !!state?.v2From && date >= state.v2From

function questsOfDay(date: string, day: Day, ctx: Partial<QuestCtx>, state?: LootState): Quest[] {
  if (!isV2(date, state)) return oldQuests(date, day, ctx)
  // Un día en que no abriste la app no tiene misiones fijadas: salen las que corresponden a esa fecha.
  const plan = state!.days?.[date] ?? planQuests(date, ctx)
  return plan.quests.map((q, i) => ({ q, i })).filter(({ q }) => QUEST_DEFS.has(questId(q))).map(({ q, i }) => measured(date, day, questId(q), Number(q.split(':')[1]) || 1, i === 0 && !!plan.stage))
}

/** Las misiones de un día con su avance. Se cumplen solas con lo que registrás: no hay que reclamarlas. */
export function questStatus(date: string, data: LootData, state?: LootState): Quest[] {
  return questsOfDay(date, byDate(data, state).get(date) ?? emptyDay(), { dailySeconds: data.dailySeconds }, state)
}

/** Qué misiones ya estarían cumplidas ese día: no se ofrecen como reemplazo. */
export function metQuests(date: string, data: LootData, state: LootState): QuestId[] {
  const day = byDate(data, state).get(date) ?? emptyDay()
  return [...QUEST_DEFS.keys()].filter((id) => id !== 'meta' && QUEST_DEFS.get(id)!.measure(day) >= (id === 'larga' ? 30 : id === 'examen' ? 25 : 1))
}

/** Cuántas misiones cumpliste cada día (para el cofre de la semana). */
function metByDate(data: LootData, state: LootState): (date: string) => number {
  const days = byDate(data, state)
  return (date) => {
    const day = days.get(date)
    return day && isV2(date, state) ? questsOfDay(date, day, { dailySeconds: data.dailySeconds }, state).filter((q) => q.done).length : 0
  }
}

export const chestsToOpen = (data: LootData, state: LootState, today: string): Chest[] => pendingChests(byDate(data, state), state, today, metByDate(data, state))

// ---- nivel ----

/** Los niveles llegan seguido; los títulos cuestan (con unas 500 XP por semana, Leyenda son unos 7 meses). */
export const LEVEL_TITLES: { from: number; title: string }[] = [
  { from: 1, title: 'Novato' }, { from: 5, title: 'Tasker' }, { from: 10, title: 'Pro' }, { from: 20, title: 'Veterano' }, { from: 35, title: 'Leyenda' },
]
export type Level = { n: number; title: string; xp: number; from: number; to: number; pct: number }

/** XP total con la que arranca el nivel n: el 2 pide 50 y cada uno pide 25 más que el anterior. */
export const levelStart = (n: number): number => 50 * (n - 1) + (25 * (n - 1) * (n - 2)) / 2

/** El nivel sale de la XP (lo que hacés, ver lib/oficio.ts), nunca baja al cambiar de mes y no depende de cuánto cobraste. */
export function levelFor(xp: number): Level {
  let n = 1
  while (xp >= levelStart(n + 1)) n++
  const from = levelStart(n)
  const to = levelStart(n + 1)
  const title = [...LEVEL_TITLES].reverse().find((t) => n >= t.from)!.title
  return { n, title, xp, from, to, pct: Math.round(((Math.max(0, xp) - from) / (to - from)) * 100) }
}

/**
 * Anota los niveles nuevos, igual que los logros: la primera vez los que ya tenías quedan como 'ya' (no pagan gemas);
 * después cada uno guarda su fecha, paga GEM_RULES.level y se festeja una sola vez. Devuelve el mismo objeto si no hay nada nuevo.
 */
export function unlockLevels(state: LootState, level: number, today: string): { state: LootState; fresh: number[] } {
  const known = state.levels ?? {}
  const fresh = Array.from({ length: level }, (_, i) => i + 1).filter((n) => !(n in known))
  if (!fresh.length) return { state, fresh: [] }
  // Un salto de 3 niveles o más no sale de trabajar hoy: es una importación o una sincronización.
  const pays = !!state.levels && fresh.length <= 2
  const levels = { ...known }
  for (const n of fresh) levels[n] = pays ? today : 'ya'
  return { state: { ...state, levels }, fresh: pays ? fresh : [] }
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
 * - `v2From`: desde qué día rigen las misiones por restricción (los días anteriores se siguen pagando con las reglas viejas).
 * - `days`: las misiones que tocaron cada día. `starts`: días en que arrancaste algo del backlog.
 * - `v3From`: desde qué día rigen los premios de semana y de mes (cofre, vuelta, apuesta).
 * - `v4From`: desde qué día registrar una tarea da gemas y los micro objetivos del mes tienen cofre. `monthChests`: los
 *   abiertos ("2026-12:1", "2026-12:meta") → gemas que trajeron.
 * - `weekDays`: días activos que hacen una semana (`weekDaysAt`: cuándo lo cambiaste). `freeWeeks`: semanas libres.
 *   `repairs`: semanas reparadas con gemas. `chests`: cofres abiertos → gemas que trajeron. `bets`: apuestas.
 * - `owned`/`equipped`: cosméticos. `bundle`: tu tentación para buscar trabajo. `profileChecks`: revisiones de perfil.
 * - `badgeSet`: qué lista de logros ya se miró (para no pagar por viejo lo que se agregó después).
 * - `daily`: premios del día reclamados → gemas. `levels`: niveles ya festejados → fecha ('ya' = ya lo tenías: no paga).
 * - `treats`: tus antojos (los borrados quedan con `gone`, para que no vuelvan desde otro dispositivo). `redeemed`: los
 *   que canjeaste, con el precio de ese momento.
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
  v2From?: string
  days?: Record<string, DayPlan>
  starts?: Record<string, StartKind>
  treats?: Treat[]
  redeemed?: Redeemed[]
  v3From?: string
  v4From?: string
  monthChests?: Record<string, number>
  weekDays?: number
  weekDaysAt?: string
  freeWeeks?: string[]
  repairs?: string[]
  chests?: Record<string, number>
  bets?: Bet[]
  owned?: string[]
  equipped?: Partial<Record<CosmeticKind, string>>
  equippedAt?: string
  bundle?: Bundle
  profileChecks?: string[]
  badgeSet?: number
  daily?: Record<string, number>
  levels?: Record<string, string>
}
/** Un premio de verdad que te das vos, con su precio en gemas. */
export type Treat = { id: string; name: string; cost: number; gone?: boolean }
export type Redeemed = { id: string; name: string; cost: number; date: string }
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
  const obj = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.entries(v as Record<string, unknown>) : [])
  if (typeof r.v2From === 'string') out.v2From = r.v2From
  if (r.days) {
    out.days = {}
    for (const [d, v] of obj(r.days)) {
      const day = (v ?? {}) as Record<string, unknown>
      const quests = list(day.quests)
      if (quests.length) out.days[d] = { ...(typeof day.stage === 'string' && day.stage in FOCUS_QUESTS ? { stage: day.stage as Stage } : {}), quests, ...(day.swapped === true ? { swapped: true } : {}) }
    }
  }
  if (r.starts) {
    out.starts = {}
    for (const [d, v] of obj(r.starts)) if (v === 'backlog' || v === 'dificil') out.starts[d] = v
  }
  // Un canje en 0 sólo vale si es el premio de un nodo del camino o de un rango del pase.
  const items = (v: unknown) => (Array.isArray(v) ? v : []).filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && typeof x.id === 'string' && typeof x.name === 'string' && ((num(x.cost) ?? 0) > 0 || (x.cost === 0 && PICK_ID.test(x.id))))
  if (r.treats) out.treats = items(r.treats).map((x) => ({ id: x.id as string, name: x.name as string, cost: num(x.cost)!, ...(x.gone === true ? { gone: true } : {}) }))
  if (r.redeemed) out.redeemed = items(r.redeemed).filter((x) => typeof x.date === 'string').map((x) => ({ id: x.id as string, name: x.name as string, cost: num(x.cost)!, date: x.date as string }))
  if (typeof r.v3From === 'string') out.v3From = r.v3From
  if (typeof r.v4From === 'string') out.v4From = r.v4From
  if (r.monthChests) out.monthChests = Object.fromEntries(obj(r.monthChests).flatMap(([id, v]) => (num(v) !== undefined ? [[id, num(v)!]] : [])))
  if (WEEK_DAY_OPTIONS.includes(r.weekDays as number)) out.weekDays = r.weekDays as number
  if (typeof r.weekDaysAt === 'string') out.weekDaysAt = r.weekDaysAt
  if (r.freeWeeks) out.freeWeeks = list(r.freeWeeks)
  if (r.repairs) out.repairs = list(r.repairs)
  if (r.chests) {
    out.chests = {}
    for (const [w, v] of obj(r.chests)) if (num(v) !== undefined) out.chests[w] = num(v)!
  }
  if (Array.isArray(r.bets)) out.bets = r.bets.filter((b): b is Bet => !!b && typeof b.week === 'string' && (b.kind === 'activa' || b.kind === 'postulaciones') && (num(b.target) ?? 0) > 0).map((b) => ({ week: b.week, kind: b.kind, target: b.target }))
  if (r.owned) out.owned = list(r.owned)
  if (r.equipped) out.equipped = Object.fromEntries(obj(r.equipped).filter(([k, v]) => ['sound', 'title', 'accent'].includes(k) && typeof v === 'string'))
  if (typeof r.equippedAt === 'string') out.equippedAt = r.equippedAt
  const bundle = r.bundle as Record<string, unknown> | undefined
  if (bundle && typeof bundle.name === 'string' && typeof bundle.at === 'string') out.bundle = { name: bundle.name, at: bundle.at, ...(typeof bundle.url === 'string' ? { url: bundle.url } : {}) }
  if (r.profileChecks) out.profileChecks = list(r.profileChecks)
  if (r.daily) out.daily = Object.fromEntries(obj(r.daily).flatMap(([d, v]) => (num(v) !== undefined ? [[d, num(v)!]] : [])))
  if (r.levels) out.levels = Object.fromEntries(obj(r.levels).filter((e): e is [string, string] => typeof e[1] === 'string'))
  if (num(r.badgeSet) !== undefined) out.badgeSet = num(r.badgeSet)
  return out
}

const maxStr = (a?: string, b?: string) => (!a ? b : !b ? a : a > b ? a : b)
const minStr = (a?: string, b?: string) => (!a ? b : !b ? a : a < b ? a : b)
const union = (a: string[] = [], b: string[] = []) => [...new Set([...a, ...b])].sort()

/** El mismo día armado en dos dispositivos: vale el que cambiaste a mano, después el que sabía la restricción; si empatan, siempre el mismo. */
function pickDay(a: DayPlan, b: DayPlan): DayPlan {
  const score = (d: DayPlan) => (d.swapped ? 2 : 0) + (d.stage ? 1 : 0)
  return score(a) !== score(b) ? (score(a) > score(b) ? a : b) : JSON.stringify(a) <= JSON.stringify(b) ? a : b
}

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
  const v2From = minStr(a.v2From, b.v2From)
  if (v2From) out.v2From = v2From
  if (a.days || b.days) {
    out.days = { ...(a.days ?? {}) }
    for (const [d, y] of Object.entries(b.days ?? {})) out.days[d] = out.days[d] ? pickDay(out.days[d], y) : y
  }
  if (a.starts || b.starts) {
    out.starts = { ...(a.starts ?? {}) }
    for (const [d, y] of Object.entries(b.starts ?? {})) if (out.starts[d] !== 'dificil') out.starts[d] = y
  }
  if (a.treats || b.treats) {
    const m = new Map((a.treats ?? []).map((t) => [t.id, t]))
    for (const t of b.treats ?? []) if (!m.get(t.id)?.gone) m.set(t.id, t)
    out.treats = [...m.values()]
  }
  if (a.redeemed || b.redeemed) out.redeemed = [...new Map([...(a.redeemed ?? []), ...(b.redeemed ?? [])].map((x) => [x.id, x])).values()].sort((x, y) => x.date.localeCompare(y.date) || x.id.localeCompare(y.id))
  const v3From = minStr(a.v3From, b.v3From)
  if (v3From) out.v3From = v3From
  const v4From = minStr(a.v4From, b.v4From)
  if (v4From) out.v4From = v4From
  if (a.monthChests || b.monthChests) {
    out.monthChests = { ...(a.monthChests ?? {}) }
    for (const [id, n] of Object.entries(b.monthChests ?? {})) out.monthChests[id] = Math.max(out.monthChests[id] ?? 0, n)
  }
  // Lo que se elige: vale lo último que se cambió.
  const later = (x?: string, y?: string) => ((x ?? '') >= (y ?? '') ? a : b)
  const goal = later(a.weekDaysAt, b.weekDaysAt)
  if (goal.weekDays) { out.weekDays = goal.weekDays; out.weekDaysAt = goal.weekDaysAt }
  const look = later(a.equippedAt, b.equippedAt)
  if (look.equipped) { out.equipped = look.equipped; out.equippedAt = look.equippedAt }
  const bundle = later(a.bundle?.at, b.bundle?.at).bundle ?? a.bundle ?? b.bundle
  if (bundle) out.bundle = bundle
  for (const k of ['freeWeeks', 'repairs', 'owned', 'profileChecks'] as const) if (a[k] || b[k]) out[k] = union(a[k], b[k])
  if (a.chests || b.chests) {
    out.chests = { ...(a.chests ?? {}) }
    for (const [w, n] of Object.entries(b.chests ?? {})) out.chests[w] = Math.max(out.chests[w] ?? 0, n)
  }
  if (a.daily || b.daily) {
    out.daily = { ...(a.daily ?? {}) }
    for (const [d, n] of Object.entries(b.daily ?? {})) out.daily[d] = Math.max(out.daily[d] ?? 0, n)
  }
  if (a.levels || b.levels) {
    // 'ya' le gana a una fecha: un dispositivo que recién bajaba tus datos no puede cobrar niveles que ya tenías.
    out.levels = { ...(a.levels ?? {}) }
    for (const [n, v] of Object.entries(b.levels ?? {})) out.levels[n] = out.levels[n] === 'ya' || v === 'ya' ? 'ya' : minStr(out.levels[n], v)!
  }
  if (a.bets || b.bets) out.bets = [...new Map([...(b.bets ?? []), ...(a.bets ?? [])].map((x) => [x.week, x])).values()].sort((x, y) => x.week.localeCompare(y.week))
  if (a.badgeSet !== undefined || b.badgeSet !== undefined) out.badgeSet = Math.max(a.badgeSet ?? 0, b.badgeSet ?? 0)
  return out
}

// ---- gemas ----

/** Cuántas gemas da cada cosa. Es la tabla que se muestra en la app. */
export const GEM_RULES = {
  task: 1, // cada tarea registrada (hasta TASK_GEMS_PER_DAY por día)
  quest: 1, // cada misión del día cumplida (hasta 3 por día)
  allQuests: 2, // de regalo si cumplís las 3
  review: 3, // la revisión semanal (una por semana)
  badge: 5, // cada logro nuevo
  majorBadge: 10, // los grandes
  level: 5, // cada nivel nuevo
} as const

/** Tope por día de las gemas por registrar: premia anotar lo que hiciste, no trabajar más ni partir una tarea en diez. */
export const TASK_GEMS_PER_DAY = 3
/** Menos que esto es un play sin querer: no paga. */
export const TASK_MIN_SECONDS = 60

/** Gemas por las tareas registradas en un día (desde `v4From`: lo anterior no se paga). */
export function taskGems(date: string, tasks: Pick<Task, 'seconds'>[], state: LootState): number {
  if (!state.v4From || date < state.v4From) return 0
  return Math.min(TASK_GEMS_PER_DAY, tasks.filter((t) => t.seconds >= TASK_MIN_SECONDS).length) * GEM_RULES.task
}

/** Los logros grandes: cuestan meses y pagan el doble. */
export const MAJOR_BADGES = new Set(['cobrado-10000', 'cobrado-25000', 'cobrado-50000', 'cobrado-100000', 'postulaciones-250', 'examenes-10', 'tarifa-50'])

/** Lo que pagaban antes de `v2From` las cosas que ya no pagan: premiaban volumen y no lo que mueve la plata. */
const OLD_RULES = { day: 1, payment: 1, paymentsPerDay: 2 } as const

/** Lo que cuesta un protector de racha. */
export const PROTECTOR_COST = 10
/** Protectores que se pueden guardar a la vez. */
export const MAX_PROTECTORS = 2

export type GemBreakdown = { base: number; tasks: number; days: number; quests: number; bonus: number; payments: number; reviews: number; badges: number; returns: number; chests: number; bets: number; daily: number; levels: number; earned: number; spent: number; balance: number }

/** Las gemas, por origen. Cuenta desde `gemsFrom`: antes de eso no se paga nada (así importar datos viejos no regala gemas). */
export function gemBreakdown(data: LootData, state: LootState, today: string): GemBreakdown {
  const from = state.gemsFrom
  let tasks = 0
  let days = 0
  let quests = 0
  let payments = 0
  let bonus = 0
  if (from) {
    const ctx = { dailySeconds: data.dailySeconds }
    for (const [date, day] of byDate(data, state)) {
      if (date < from || date > today) continue
      tasks += taskGems(date, day.tasks, state)
      const now = isV2(date, state) ? questsOfDay(date, day, ctx, state) : []
      const met = now.filter((q) => q.done).length
      const extra = met > 0 && met === now.length ? GEM_RULES.allQuests : 0
      if (now.length && date !== state.v2From) { quests += met * GEM_RULES.quest; bonus += extra; continue }
      // Días de antes. El día del cambio se paga con las reglas que más te dieron: actualizar la app no te saca gemas.
      const oldDay = day.tasks.length ? OLD_RULES.day : 0
      const oldPay = Math.min(day.payments.length, OLD_RULES.paymentsPerDay) * OLD_RULES.payment
      const oldMet = oldQuests(date, day, ctx).filter((q) => q.done).length * GEM_RULES.quest
      if (met * GEM_RULES.quest + extra >= oldDay + oldPay + oldMet && now.length) { quests += met * GEM_RULES.quest; bonus += extra }
      else { days += oldDay; payments += oldPay; quests += oldMet }
    }
  }
  const reviews = new Set(state.reviews.map(weekStart)).size * GEM_RULES.review
  const badges = Object.entries(state.badges ?? {}).filter(([, v]) => v !== 'ya').reduce((s, [id]) => s + (MAJOR_BADGES.has(id) ? GEM_RULES.majorBadge : GEM_RULES.badge), 0)
  const base = state.base ?? 0
  const daily = Object.values(state.daily ?? {}).reduce((s, n) => s + n, 0)
  const levels = Object.values(state.levels ?? {}).filter((v) => v !== 'ya').length * GEM_RULES.level
  const season = seasonGems(byDate(data, state), state, today)
  const earned = base + tasks + days + quests + bonus + payments + reviews + badges + season.returns + season.chests + season.bets + daily + levels
  const spent = state.bought * PROTECTOR_COST + (state.redeemed ?? []).reduce((s, x) => s + x.cost, 0) + season.spent
  return { base, tasks, days, quests, bonus, payments, reviews, badges, returns: season.returns, chests: season.chests, bets: season.bets, daily, levels, earned, spent, balance: Math.max(0, earned - spent) }
}

// ---- protectores ----

/** Protectores comprados que todavía no se usaron. Los días del sistema viejo (`legacy`) fueron gratis. */
export const protectorsOwned = (state: LootState): number => Math.max(0, state.bought - Math.max(0, state.shields.length - state.legacy))

export const canBuyProtector = (state: LootState, gems: number): boolean => gems >= PROTECTOR_COST && protectorsOwned(state) < MAX_PROTECTORS

/** Compra un protector (cuesta PROTECTOR_COST gemas, que salen del saldo derivado). Null si no alcanza o ya tenés el máximo. */
export function buyProtector(state: LootState, gems: number): LootState | null {
  return canBuyProtector(state, gems) ? { ...state, bought: state.bought + 1 } : null
}

// ---- antojos ----

export const TREAT_SIZES: { label: string; cost: number; help: string }[] = [
  { label: 'Chico', cost: 12, help: 'un café especial, un capítulo de la serie' },
  { label: 'Medio', cost: 35, help: 'una salida, una comida que te guste' },
  { label: 'Grande', cost: 100, help: 'una compra con tope, decidida en frío' },
]
export const MAX_TREAT_COST = 999
/** Con más saldo que esto y sin gastar, las gemas dejan de motivar: conviene crear o abaratar un antojo. */
export const IDLE_GEMS = 150

export const activeTreats = (state: LootState): Treat[] => (state.treats ?? []).filter((t) => !t.gone).sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name))

export function addTreat(state: LootState, name: string, cost: number, id: string): LootState {
  const clean = name.trim().slice(0, 80)
  const price = Math.min(MAX_TREAT_COST, Math.round(cost))
  return clean && price > 0 ? { ...state, treats: [...(state.treats ?? []), { id, name: clean, cost: price }] } : state
}

export const removeTreat = (state: LootState, id: string): LootState => ({ ...state, treats: (state.treats ?? []).map((t) => (t.id === id ? { ...t, gone: true } : t)) })

/** Canjea un antojo: queda anotado con el precio de hoy (si después lo cambiás o lo borrás, lo gastado no se mueve). Null si no alcanza. */
export function redeemTreat(state: LootState, treatId: string, gems: number, today: string, id: string): LootState | null {
  const t = activeTreats(state).find((x) => x.id === treatId)
  return t && gems >= t.cost ? { ...state, redeemed: [...(state.redeemed ?? []), { id, name: t.name, cost: t.cost, date: today }] } : null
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
export type LootSummary = { wallet: Wallet; quests: Quest[]; gemsBy: GemBreakdown }

export function summarize(data: LootData, state: LootState, today: string): LootSummary {
  const dollars = collectedDollars(data.payments ?? [])
  const coins = coinsOf(dollars)
  const gemsBy = gemBreakdown(data, state, today)
  return {
    wallet: { coins, dollars, gems: gemsBy.balance, protectors: protectorsOwned(state) },
    quests: questStatus(today, data, state),
    gemsBy,
  }
}

// Lo que pasa a escala de semana y de mes: la racha semanal (con reparación y semanas libres), la vuelta después de unos
// días, el cofre de la semana, los cofres del mes, la apuesta, los cosméticos, el modo podcast y el
// aviso de postulaciones sin respuesta. Sin azar, sin vencimientos y sin castigos: lo único que se puede perder es una
// apuesta que hiciste vos. Casi todo se deriva de tus datos; lo que hay que recordar vive en `LootState` (lib/loot.ts).
import { addDays, daysBetween, weekStart } from './dates'
import { clientStatus, goalTarget, isPipeline, milestonesFor, monthCollected, projectStatus, type Client, type Goal, type Payment, type Project } from './game'
import type { Day, LootState, Redeemed, Treat } from './loot'

type Days = Map<string, Day>

// ---- actividad ----

const FOCUS_BLOCK = 25 * 60
const focused = (d: Day) => d.tasks.some((t) => t.seconds >= FOCUS_BLOCK)
const followUps = (d: Day) => d.contacts.length + d.signals.length

/** Un día activo para la racha semanal: una acción que mueve la plata o un bloque de foco. Tildar cositas no alcanza. */
export const isActiveDay = (d: Day | undefined): boolean =>
  !!d && (d.applied > 0 || d.exams > 0 || d.passed > 0 || followUps(d) > 0 || d.payments.length > 0 || d.start === 'dificil' || focused(d))

/** ¿Hiciste algo, lo que sea? Para saber si estás volviendo después de unos días. */
export const isAlive = (d: Day | undefined): boolean => !!d && (isActiveDay(d) || d.tasks.length > 0 || !!d.start || d.plan.length > 0)

export const activeDaysIn = (days: Days, week: string): number => Array.from({ length: 7 }, (_, i) => addDays(week, i)).filter((d) => isActiveDay(days.get(d))).length

// ---- racha semanal ----

export const WEEK_DAY_OPTIONS = [3, 4, 5]
export const DEFAULT_WEEK_DAYS = 4
export const REPAIR_COST = 15
/** Una semana cortada se repara de lunes a miércoles de la siguiente (72 h). */
const REPAIR_DAYS = 3

export const weekGoal = (state: LootState): number => state.weekDays ?? DEFAULT_WEEK_DAYS

/** La misión de regreso que repara la semana `week`: una postulación o un seguimiento, más un bloque de 25 minutos. */
export function repairMission(days: Days, week: string): { sent: boolean; block: boolean } {
  let sent = false
  let block = false
  for (let i = 0; i < REPAIR_DAYS; i++) {
    const d = days.get(addDays(week, 7 + i))
    if (!d) continue
    if (d.applied > 0 || followUps(d) > 0) sent = true
    if (focused(d)) block = true
  }
  return { sent, block }
}

export type WeeklyStreak = {
  current: number
  best: number
  goal: number
  /** Días activos de esta semana. */
  thisWeek: number
  /** La semana pasada cortó una racha y todavía estás a tiempo de repararla. */
  repair: { week: string; until: string; lost: number; sent: boolean; block: boolean } | null
}

export function weeklyStreak(days: Days, state: LootState, today: string): WeeklyStreak {
  const goal = weekGoal(state)
  const thisWeekStart = weekStart(today)
  const first = [...days.keys()].filter((d) => d <= today && isActiveDay(days.get(d))).sort()[0]
  const free = new Set(state.freeWeeks ?? [])
  const paid = new Set(state.repairs ?? [])
  let run = 0
  let best = 0
  let repair: WeeklyStreak['repair'] = null
  for (let w = first ? weekStart(first) : thisWeekStart; w <= thisWeekStart; w = addDays(w, 7)) {
    const active = activeDaysIn(days, w) >= goal
    if (active) run++
    else if (w === thisWeekStart || free.has(w)) continue // la de ahora sigue abierta; una libre no suma ni corta
    else {
      const mission = repairMission(days, w)
      if (paid.has(w) || (mission.sent && mission.block)) run++
      else {
        const until = addDays(w, 7 + REPAIR_DAYS - 1)
        if (run > 0 && today <= until) repair = { week: w, until, lost: run, ...mission }
        // Mientras se puede reparar, la racha todavía no se perdió.
        if (!repair || repair.week !== w) run = 0
      }
    }
    best = Math.max(best, run)
  }
  return { current: run, best, goal, thisWeek: activeDaysIn(days, thisWeekStart), repair }
}

/** Reparar con gemas. Null si no hay nada que reparar o no alcanza. */
export function repairStreak(state: LootState, streak: WeeklyStreak, gems: number): LootState | null {
  return streak.repair && gems >= REPAIR_COST ? { ...state, repairs: [...(state.repairs ?? []), streak.repair.week].sort() } : null
}

/** Semanas que todavía se pueden marcar como libres: ésta (hasta el miércoles) y la que viene. Se marcan antes, no después. */
export function freeWeekOptions(today: string): { week: string; label: string }[] {
  const cur = weekStart(today)
  return [...(today <= addDays(cur, 2) ? [{ week: cur, label: 'Esta semana' }] : []), { week: addDays(cur, 7), label: 'La que viene' }]
}

export function toggleFreeWeek(state: LootState, week: string, today: string): LootState {
  if (!freeWeekOptions(today).some((o) => o.week === week) || (state.bets ?? []).some((b) => b.week === week)) return state
  const cur = state.freeWeeks ?? []
  return { ...state, freeWeeks: cur.includes(week) ? cur.filter((w) => w !== week) : [...cur, week].sort() }
}

export const setWeekGoal = (state: LootState, n: number, now: string): LootState => (WEEK_DAY_OPTIONS.includes(n) ? { ...state, weekDays: n, weekDaysAt: now } : state)

// ---- volver sin culpa ----

/** Más que esto sin actividad y la app te recibe en vez de mostrarte lo perdido. */
export const RETURN_GAP = 3
export const RETURN_GEMS = 3
export const RETURN_XP = 10

const aliveDates = (days: Days, today: string) => [...days.keys()].filter((d) => d <= today && isAlive(days.get(d))).sort()

/** ¿Estás volviendo y todavía no hiciste nada hoy? */
export function comingBack(days: Days, today: string): boolean {
  const last = aliveDates(days, today).at(-1)
  return !!last && last < today && daysBetween(last, today) > RETURN_GAP
}

/** Los días (desde `from`) en que volviste: hiciste algo después de más de RETURN_GAP días quieto. */
export function returnDays(days: Days, from: string | undefined, today: string): string[] {
  if (!from) return []
  const dates = aliveDates(days, today)
  return dates.filter((d, i) => i > 0 && d >= from && daysBetween(dates[i - 1], d) > RETURN_GAP)
}

// ---- cofre de la semana ----

export const ACTIVE_WEEK_GEMS = 5
export const QUESTS_PER_CHEST_GEM = 5

export type Chest = { week: string; activeDays: number; active: boolean; quests: number; gems: number }

/** Qué trae el cofre de una semana: se sabe de antemano, no hay azar. `met`: cuántas misiones cumpliste un día. */
export function chestFor(days: Days, state: LootState, week: string, met: (date: string) => number): Chest {
  const activeDays = activeDaysIn(days, week)
  const active = activeDays >= weekGoal(state)
  const quests = Array.from({ length: 7 }, (_, i) => met(addDays(week, i))).reduce((s, n) => s + n, 0)
  return { week, activeDays, active, quests, gems: (active ? ACTIVE_WEEK_GEMS : 0) + Math.floor(quests / QUESTS_PER_CHEST_GEM) }
}

/** Cofres sin abrir, desde que empezó la temporada. Se abren desde el domingo y no vencen. */
export function pendingChests(days: Days, state: LootState, today: string, met: (date: string) => number): Chest[] {
  if (!state.v3From) return []
  const out: Chest[] = []
  for (let w = weekStart(state.v3From); addDays(w, 6) <= today; w = addDays(w, 7)) {
    if (state.chests?.[w] !== undefined) continue
    const c = chestFor(days, state, w, met)
    if (c.gems > 0) out.push(c)
  }
  return out
}

export const openChest = (state: LootState, chest: Chest): LootState =>
  state.chests?.[chest.week] !== undefined ? state : { ...state, chests: { ...(state.chests ?? {}), [chest.week]: chest.gems } }

// ---- cofres del mes: los micro objetivos y la meta ----

/** Lo que reparten entre todos los micro objetivos del mes: tener más, no paga más. */
export const MONTH_STEPS_GEMS = 45
export const MONTH_GOAL_GEMS = 50

/** Un cofre de la barra del mes. `ready`: ya cobraste eso y todavía no lo abriste. */
export type MonthChest = { id: string; month: string; value: number; goal: boolean; gems: number; done: boolean; opened: boolean; ready: boolean; label: string }

/** Los cofres de un mes: uno por micro objetivo y otro en la meta. Sólo los abre lo cobrado; se sabe de antemano qué traen. */
export function monthChests(state: LootState, goal: Goal | null, payments: Payment[], month: string): MonthChest[] {
  const target = goal && month >= goal.start ? goalTarget(goal, month) : 0
  if (!(target > 0)) return []
  const collected = monthCollected(month, payments)
  const live = !!state.v4From && month >= state.v4From.slice(0, 7)
  const steps = [...new Set(milestonesFor(goal, target))].filter((v) => v < target)
  return [...steps, target].map((value, i) => {
    const isGoal = i === steps.length
    const id = `${month}:${isGoal ? 'meta' : i + 1}`
    const opened = state.monthChests?.[id] !== undefined
    const done = collected >= value
    const gems = state.monthChests?.[id] ?? (isGoal ? MONTH_GOAL_GEMS : Math.max(1, Math.floor(MONTH_STEPS_GEMS / steps.length)))
    return { id, month, value, goal: isGoal, gems, done, opened, ready: live && done && !opened, label: isGoal ? 'Meta del mes' : `Micro objetivo ${i + 1}` }
  })
}

const monthsFrom = (from: string, today: string): string[] => {
  const out: string[] = []
  for (let m = from.slice(0, 7); m <= today.slice(0, 7); m = addDays(`${m}-28`, 7).slice(0, 7)) out.push(m)
  return out
}

/** Los cofres del mes que ya te ganaste y no abriste, de cualquier mes: no vencen. */
export const pendingMonthChests = (state: LootState, goal: Goal | null, payments: Payment[], today: string): MonthChest[] =>
  state.v4From ? monthsFrom(state.v4From, today).flatMap((m) => monthChests(state, goal, payments, m)).filter((c) => c.ready) : []

export const openMonthChest = (state: LootState, chest: MonthChest): LootState =>
  !chest.ready || state.monthChests?.[chest.id] !== undefined ? state : { ...state, monthChests: { ...(state.monthChests ?? {}), [chest.id]: chest.gems } }

const shortDay = (d: string) => `${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}`

/** Un cofre esperando que lo abras, de la semana o del mes: es lo que muestran Inicio, la gema y el Perfil. */
export type WaitingChest = { id: string; short: string; title: string; detail: string; gems: number; open: (state: LootState) => LootState }

export function waitingChests(weeks: Chest[], months: MonthChest[]): WaitingChest[] {
  return [
    ...months.map((c) => ({ id: c.id, short: c.goal ? 'Meta' : 'Mes', title: c.goal ? '¡Meta del mes!' : `Cofre del ${c.label.toLowerCase()}`, detail: `Cobraste US$ ${Math.round(c.value).toLocaleString('es-AR')} en el mes`, gems: c.gems, open: (s: LootState) => openMonthChest(s, c) })),
    ...weeks.map((c) => ({ id: c.week, short: 'Semana', title: `Cofre de la semana del ${shortDay(c.week)}`, detail: [c.active ? `semana activa (${c.activeDays} días)` : '', c.quests ? `${c.quests} misiones` : ''].filter(Boolean).join(' · '), gems: c.gems, open: (s: LootState) => openChest(s, c) })),
  ]
}

// ---- premios a elección del sistema anterior (camino del mes) ----

// Hasta `v4From`, llegar a estos % de la meta daba un antojo a elección. Ahora hay un cofre por micro objetivo, pero lo que
// ya te habías ganado se puede seguir eligiendo.
const PATH_NODES = [{ pct: 10, cap: 15 }, { pct: 25, cap: 15 }, { pct: 50, cap: 15 }, { pct: 75, cap: 40 }, { pct: 100, cap: 120 }]

/** Un premio ganado sin elegir: canjeás cualquier antojo de hasta `cap` gemas sin pagarlas. */
export type Pick = { id: string; month: string; cap: number; label: string }
/** `pase:` quedó de cuando había pase del mes: lo ya elegido se sigue leyendo. */
export const PICK_ID = /^(camino|pase):/

export function pendingPicks(state: LootState, goal: Goal | null, payments: Payment[], today: string): Pick[] {
  if (!state.v3From) return []
  const used = new Set((state.redeemed ?? []).map((r) => r.id))
  const out: Pick[] = []
  const last = state.v4From && state.v4From < today ? state.v4From : today
  const before = payments.filter((p) => !p.date || p.date <= last)
  for (const month of monthsFrom(state.v3From, last)) {
    const target = goal && month >= goal.start ? goalTarget(goal, month) : 0
    if (!(target > 0)) continue
    const collected = monthCollected(month, before)
    for (const n of PATH_NODES) if (collected >= Math.round(target * n.pct) / 100) out.push({ id: `camino:${month}:${n.pct}`, month, cap: n.cap, label: n.pct === 100 ? 'Meta del mes' : `${n.pct} % de la meta` })
  }
  return out.filter((p) => !used.has(p.id))
}

/** Elegís el premio de un nodo o rango. Null si el antojo no entra en el tope. */
export function claimPick(state: LootState, pick: Pick, treat: Treat, today: string): LootState | null {
  if (treat.gone || treat.cost > pick.cap || (state.redeemed ?? []).some((r) => r.id === pick.id)) return null
  const item: Redeemed = { id: pick.id, name: treat.name, cost: 0, date: today }
  return { ...state, redeemed: [...(state.redeemed ?? []), item] }
}

// ---- apuesta de la semana ----

export const BET_STAKE = 10
export const BET_PRIZE = 20
export type BetKind = 'activa' | 'postulaciones'
export type Bet = { week: string; kind: BetKind; target: number }
export type BetState = 'abierta' | 'ganada' | 'perdida'

export const betProgress = (days: Days, bet: Bet): number =>
  bet.kind === 'activa' ? activeDaysIn(days, bet.week) : Array.from({ length: 7 }, (_, i) => days.get(addDays(bet.week, i))?.applied ?? 0).reduce((s, n) => s + n, 0)

export function betState(days: Days, bet: Bet, today: string): BetState {
  if (betProgress(days, bet) >= bet.target) return 'ganada'
  return today > addDays(bet.week, 6) ? 'perdida' : 'abierta'
}

export const betLabel = (bet: Bet): string => (bet.kind === 'activa' ? `${bet.target} días activos` : `${bet.target} postulaciones`)

/** Apostás lunes o martes, una vez por semana, a algo que todavía no cumpliste. Null si no se puede. */
export function placeBet(state: LootState, days: Days, kind: BetKind, target: number, today: string, gems: number): LootState | null {
  const week = weekStart(today)
  const bet: Bet = { week, kind, target: kind === 'activa' ? weekGoal(state) : target }
  const open = today <= addDays(week, 1) && gems >= BET_STAKE && !(state.freeWeeks ?? []).includes(week) && !(state.bets ?? []).some((b) => b.week === week)
  return open && bet.target > 0 && betState(days, bet, today) === 'abierta' ? { ...state, bets: [...(state.bets ?? []), bet] } : null
}

// ---- cosméticos ----

export type CosmeticKind = 'sound' | 'title' | 'accent'
export type Cosmetic = { id: string; kind: CosmeticKind; label: string; cost: number }
/** Sólo cambian cómo se ve o suena: no dan ventaja en nada. */
export const COSMETICS: Cosmetic[] = [
  { id: 'sound:campanas', kind: 'sound', label: 'Cobro con campanas', cost: 20 },
  { id: 'sound:arcade', kind: 'sound', label: 'Cobro arcade', cost: 30 },
  { id: 'title:cazador', kind: 'title', label: 'Cazador de proyectos', cost: 25 },
  { id: 'title:cobrador', kind: 'title', label: 'Cobrador implacable', cost: 35 },
  { id: 'title:jefe', kind: 'title', label: 'Tu propio jefe', cost: 50 },
  { id: 'accent:celeste', kind: 'accent', label: 'Color celeste', cost: 40 },
  { id: 'accent:violeta', kind: 'accent', label: 'Color violeta', cost: 40 },
  { id: 'accent:coral', kind: 'accent', label: 'Color coral', cost: 40 },
]

export function buyCosmetic(state: LootState, id: string, gems: number, now: string): LootState | null {
  const c = COSMETICS.find((x) => x.id === id)
  if (!c || (state.owned ?? []).includes(id) || gems < c.cost) return null
  return equip({ ...state, owned: [...(state.owned ?? []), id].sort() }, c.kind, id, now)
}

/** Usar uno que ya tenés; `id` vacío vuelve al de siempre. */
export function equip(state: LootState, kind: CosmeticKind, id: string, now: string): LootState {
  if (id && !(state.owned ?? []).includes(id)) return state
  return { ...state, equipped: { ...(state.equipped ?? {}), [kind]: id }, equippedAt: now }
}

export const equipped = (state: LootState, kind: CosmeticKind): Cosmetic | null => COSMETICS.find((c) => c.id === state.equipped?.[kind]) ?? null

// ---- modo podcast ----

/** Algo que te tienta (podcast, serie) y que sólo aparece mientras buscás trabajo. */
export type Bundle = { name: string; url?: string; at: string }
const HUNTING = /postul|examen|assessment|evaluaci|onboarding|seguimiento|propuesta|aplicar|perfil|portfolio|\bcv\b/i

export function isHunting(text: string, project?: Project | null): boolean {
  return HUNTING.test(text) || (!!project && isPipeline(project))
}

export function setBundle(state: LootState, name: string, url: string, today: string): LootState {
  const clean = name.trim().slice(0, 80)
  const link = url.trim()
  return { ...state, bundle: { name: clean, ...(/^https?:\/\//i.test(link) ? { url: link } : {}), at: today } }
}

// ---- postulaciones sin respuesta ----

export const PITY_APPS = 10
export const PITY_DAYS = 14
export const PITY_XP = 30

/** Postulaciones de los últimos PITY_DAYS días que siguen sin respuesta. */
export function unanswered(projects: Project[], clients: Client[], today: string): number {
  const since = addDays(today, -(PITY_DAYS - 1))
  const seen = new Set<string>()
  let n = 0
  for (const p of projects) {
    const date = (p.history ?? []).find((h) => h.status === 'postulado')?.date
    if (!date || date < since || projectStatus(p) !== 'postulado') continue
    n++
    if (p.clientId) seen.add(`${p.clientId}:${date}`)
  }
  for (const c of clients) {
    const date = (c.history ?? []).find((h) => h.status === 'aplicado')?.date
    if (date && date >= since && clientStatus(c) === 'aplicado' && !seen.has(`${c.id}:${date}`)) n++
  }
  return n
}

/** Tras muchas postulaciones sin respuesta, toca revisar el perfil en vez de mandar más. */
export function needsProfileCheck(state: LootState, projects: Project[], clients: Client[], today: string): number {
  const n = unanswered(projects, clients, today)
  const recent = (state.profileChecks ?? []).some((d) => daysBetween(d, today) < PITY_DAYS)
  return n >= PITY_APPS && !recent ? n : 0
}

export const addProfileCheck = (state: LootState, today: string): LootState => ((state.profileChecks ?? []).includes(today) ? state : { ...state, profileChecks: [...(state.profileChecks ?? []), today].sort() })

// ---- gemas de la temporada ----

export function seasonGems(days: Days, state: LootState, today: string): { returns: number; chests: number; bets: number; spent: number } {
  const bets = state.bets ?? []
  const owned = new Set(state.owned ?? [])
  return {
    returns: returnDays(days, state.v3From, today).length * RETURN_GEMS,
    chests: [...Object.values(state.chests ?? {}), ...Object.values(state.monthChests ?? {})].reduce((s, n) => s + n, 0),
    bets: bets.filter((b) => betState(days, b, today) === 'ganada').length * BET_PRIZE,
    spent: (state.repairs ?? []).length * REPAIR_COST + bets.length * BET_STAKE + COSMETICS.filter((c) => owned.has(c.id)).reduce((s, c) => s + c.cost, 0),
  }
}

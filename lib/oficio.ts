// XP de oficio: el premio inmediato por las acciones que terminan en plata (postularte, rendir exámenes, seguir
// contactos, arrancar, cobrar, subir la tarifa), aunque el cobro llegue semanas después. Las tareas sueltas pesan poco y
// cada vez menos, y pasarte de tus horas no suma nada. No se guarda: se deriva de tus datos, y el rango vuelve a empezar
// cada mes. No es plata: las monedas siguen siendo sólo dólares cobrados (lib/loot.ts).
import type { Stage } from './constraint'
import type { Settings } from './game'
import { byDate, weekStart, addDays, type Day, type LootData, type LootState } from './loot'
import { PITY_XP, RETURN_XP, returnDays } from './season'

export type XpId = 'postulacion' | 'examen' | 'aprobado' | 'seguimiento' | 'arranque' | 'foco' | 'tarea' | 'pago' | 'cobrado' | 'revision' | 'nueva' | 'tarifa' | 'regreso' | 'perfil'

/** Cuánto da cada cosa, qué eslabón de la cadena ataca (vale doble si es el que hoy frena) y su tope. Es la tabla que se muestra. */
export const XP_RULES: { id: XpId; label: string; xp: number; stage?: Stage; note?: string }[] = [
  { id: 'tarifa', label: 'Subir la tarifa de un proyecto', xp: 150, stage: 'tarifa' },
  { id: 'nueva', label: 'Primer cobro de una plataforma nueva', xp: 100, stage: 'trabajo' },
  { id: 'aprobado', label: 'Examen aprobado', xp: 50, stage: 'trabajo' },
  { id: 'examen', label: 'Examen rendido', xp: 30, stage: 'trabajo' },
  { id: 'revision', label: 'Revisión del sprint', xp: 25, note: 'una por semana' },
  { id: 'postulacion', label: 'Postulación enviada', xp: 20, stage: 'trabajo', note: 'desde la 6.ª del día, 10' },
  { id: 'arranque', label: 'Empezar una tarea que te cuesta', xp: 15, stage: 'tiempo', note: 'una por día' },
  { id: 'seguimiento', label: 'Seguir a un contacto o anotar una señal', xp: 10, stage: 'trabajo', note: 'hasta 6 por día' },
  { id: 'pago', label: 'Pago cargado', xp: 10, stage: 'cobro', note: 'hasta 2 por día' },
  { id: 'foco', label: 'Tarea de 25 min o más sin cortar', xp: 5, stage: 'tiempo', note: 'hasta 4 por día' },
  { id: 'tarea', label: 'Tarea terminada', xp: 3, note: 'desde la 6.ª, 1; desde la 11.ª, 0' },
  { id: 'cobrado', label: 'Cada US$ 10 cobrados', xp: 1 },
  { id: 'perfil', label: 'Revisar el perfil tras 10 postulaciones sin respuesta', xp: PITY_XP, stage: 'trabajo' },
  { id: 'regreso', label: 'Volver después de unos días', xp: RETURN_XP },
]
const RULE = new Map(XP_RULES.map((r) => [r.id, r]))

export const FOCUS_SECONDS = 25 * 60
/** Cuánto te podés pasar de tu meta de horas del día antes de que trabajar más deje de sumar. */
export const DAY_MARGIN = 2 * 3600
/** A partir de cuánto tiempo seguido se sugiere cortar. */
export const BREAK_SECONDS = 90 * 60
/** Lo que se trabaja entre la medianoche y esta hora no suma. */
export const NIGHT_UNTIL = '06:00'

/** Segundos del día a partir de los que trabajar no suma XP (0 = sin tope: no cargaste tus horas por semana). */
export const dayLimit = (dailySeconds: number): number => (dailySeconds > 0 ? dailySeconds + DAY_MARGIN : 0)

export type XpLine = { id: XpId; label: string; n: number; xp: number; double: boolean }

type Extra = { rises: number; fresh: number; review: boolean; weekBefore: number; back: boolean; profile: boolean }

function linesOf(day: Day, extra: Extra, stage: Stage | undefined, limit: number, weekLimit: number): XpLine[] {
  const out: XpLine[] = []
  const add = (id: XpId, n: number, xp: number) => {
    if (n <= 0 || xp <= 0) return
    const r = RULE.get(id)!
    const double = !!stage && r.stage === stage
    out.push({ id, label: r.label, n, xp: double ? xp * 2 : xp, double })
  }
  const flat = (id: XpId, n: number) => add(id, n, n * RULE.get(id)!.xp)

  flat('tarifa', extra.rises)
  flat('nueva', extra.fresh)
  flat('aprobado', day.passed)
  flat('examen', day.exams)
  flat('revision', extra.review ? 1 : 0)
  add('postulacion', day.applied, Math.min(day.applied, 5) * 20 + Math.max(0, day.applied - 5) * 10)
  flat('arranque', day.start === 'dificil' ? 1 : 0)
  flat('seguimiento', Math.min(6, day.contacts.length + day.signals.length))
  flat('pago', Math.min(2, day.payments.length))

  // Tareas y foco: en orden, y sólo mientras no te pasaste del tope del día ni del techo de la semana.
  let secs = 0
  let done = 0
  let doneXp = 0
  let focus = 0
  for (const t of [...day.tasks].sort((a, b) => (a.start ?? '99').localeCompare(b.start ?? '99') || a.id - b.id)) {
    const over = (limit > 0 && secs >= limit) || (weekLimit > 0 && extra.weekBefore + secs >= weekLimit)
    secs += t.seconds
    if (over || (t.start && t.start < NIGHT_UNTIL)) continue
    done++
    doneXp += done <= 5 ? 3 : done <= 10 ? 1 : 0
    if (t.seconds >= FOCUS_SECONDS) focus++
  }
  flat('foco', Math.min(4, focus))
  add('tarea', Math.min(10, done), doneXp)
  const paid = Math.floor(day.payments.filter((p) => p.paid).reduce((s, p) => s + p.amount, 0) / 10)
  flat('cobrado', paid)
  flat('perfil', extra.profile ? 1 : 0)
  flat('regreso', extra.back ? 1 : 0)
  return out
}

/** Subas de tarifa por fecha: sólo si supera la más alta que tuvo ese proyecto (bajarla y volver a subirla no cuenta). */
function rateRises(data: LootData): Map<string, number> {
  const m = new Map<string, number>()
  for (const p of data.projects ?? []) {
    const ch = p.rateChanges ?? []
    let top = ch[0]?.from ?? 0
    for (const c of ch) {
      if (top > 0 && c.to > top) m.set(c.date, (m.get(c.date) ?? 0) + 1)
      top = Math.max(top, c.to)
    }
  }
  return m
}

/** Primer cobro de cada plataforma, por fecha. */
function firstPayments(data: LootData): Map<string, number> {
  const clientOf = new Map((data.projects ?? []).map((p) => [p.id, p.clientId]))
  const first = new Map<string, string>()
  for (const p of data.payments ?? []) {
    if (!p.paid || !(p.amount > 0) || !p.date) continue
    const c = p.clientId ?? (p.projectId ? clientOf.get(p.projectId) : null)
    if (c && (!first.has(c) || p.date < first.get(c)!)) first.set(c, p.date)
  }
  const m = new Map<string, number>()
  for (const d of first.values()) m.set(d, (m.get(d) ?? 0) + 1)
  return m
}

/** La XP de cada día entre `from` y `to`, línea por línea. */
export function xpByDay(data: LootData, state: LootState, settings: Pick<Settings, 'maxWeeklyHours'>, from: string, to: string): Map<string, XpLine[]> {
  const days = byDate(data, state)
  const rises = rateRises(data)
  const fresh = firstPayments(data)
  // Una revisión por semana: la primera.
  const reviews = new Map<string, string>()
  for (const r of [...state.reviews].sort()) if (!reviews.has(weekStart(r))) reviews.set(weekStart(r), r)
  const out = new Map<string, XpLine[]>()
  const limit = dayLimit(data.dailySeconds ?? 0)
  const weekLimit = (settings.maxWeeklyHours ?? 0) * 3600
  const back = new Set(returnDays(days, state.v3From, to))
  const profile = new Set(state.profileChecks ?? [])
  const secondsOf = (d: string) => (days.get(d)?.tasks ?? []).reduce((s, t) => s + t.seconds, 0)
  for (let d = from; d <= to; d = addDays(d, 1)) {
    let weekBefore = 0
    if (weekLimit > 0) for (let w = weekStart(d); w < d; w = addDays(w, 1)) weekBefore += secondsOf(w)
    const day = days.get(d) ?? { tasks: [], payments: [], signals: [], contacts: [], plan: [], applied: 0, exams: 0, passed: 0, examSeconds: 0 }
    const lines = linesOf(day, { rises: rises.get(d) ?? 0, fresh: fresh.get(d) ?? 0, review: reviews.get(weekStart(d)) === d, weekBefore, back: back.has(d), profile: profile.has(d) }, state.days?.[d]?.stage, limit, weekLimit)
    if (lines.length) out.set(d, lines)
  }
  return out
}

export const RANKS = 20
export const RANK_XP = 50
export type Rank = { n: number; xp: number; into: number; pct: number; full: boolean }

/** Rango del mes: 20 rangos de 50 XP. Vuelve a empezar cada mes, sin perder nada: es una temporada. */
export function rankFor(xp: number): Rank {
  const full = xp >= RANKS * RANK_XP
  const n = Math.min(RANKS, Math.floor(xp / RANK_XP) + 1)
  const into = full ? RANK_XP : xp % RANK_XP
  return { n, xp, into, pct: Math.round((into / RANK_XP) * 100), full }
}

export type Oficio = { today: XpLine[]; todayXp: number; rank: Rank; /** La restricción que hoy vale doble. */ stage?: Stage }

const sum = (lines: XpLine[]) => lines.reduce((s, l) => s + l.xp, 0)

export function oficio(data: LootData, state: LootState, settings: Pick<Settings, 'maxWeeklyHours'>, today: string): Oficio {
  const map = xpByDay(data, state, settings, `${today.slice(0, 7)}-01`, today)
  const lines = map.get(today) ?? []
  return { today: lines, todayXp: sum(lines), rank: rankFor([...map.values()].reduce((s, l) => s + sum(l), 0)), stage: state.days?.[today]?.stage }
}

/** XP total de cada mes (AAAA-MM), desde `from`: para el pase del mes. */
export function xpByMonth(data: LootData, state: LootState, settings: Pick<Settings, 'maxWeeklyHours'>, from: string, today: string): Map<string, number> {
  const out = new Map<string, number>()
  for (const [d, lines] of xpByDay(data, state, settings, `${from.slice(0, 7)}-01`, today)) out.set(d.slice(0, 7), (out.get(d.slice(0, 7)) ?? 0) + sum(lines))
  return out
}

export type Levers = { applied: number; exams: number; follow: number }

/**
 * Las acciones que adelantan ingresos en los 7 días que terminan en `end`. Es la vara para saber si el juego sirve: se
 * miran estos números, no los puntos.
 */
export function leversOf(data: LootData, end: string): Levers {
  const days = byDate(data)
  const out: Levers = { applied: 0, exams: 0, follow: 0 }
  for (let i = 0; i < 7; i++) {
    const d = days.get(addDays(end, -i))
    if (!d) continue
    out.applied += d.applied
    out.exams += d.exams
    out.follow += d.contacts.length + d.signals.length
  }
  return out
}

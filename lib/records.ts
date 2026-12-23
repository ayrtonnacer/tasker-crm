// Récords personales y medallas del mes: competís contra vos, no contra otros. Funciones puras, todo se deriva de tus
// datos y no paga gemas: son para mirar para atrás. A propósito no hay récord de horas (premiaría pasarse).
import { addDays, daysBetween, weekStart } from './dates'
import type { Settings } from './game'
import { byDate, metByDate, type LootData, type LootState } from './loot'
import { xpByDay } from './oficio'

export type RecordId = 'mes' | 'xp' | 'racha' | 'perfectos' | 'postulaciones'
/** `date`: cuándo lo lograste (día, lunes de la semana o AAAA-MM). `fresh`: lo batiste en los últimos 3 días. */
export type PersonalRecord = { id: RecordId; label: string; value: number; date?: string; fresh: boolean }

/** El valor más alto y la primera fecha en que se alcanzó. */
function top(m: Map<string, number>): { value: number; date?: string } {
  let value = 0
  let date: string | undefined
  for (const [d, n] of [...m].sort(([a], [b]) => a.localeCompare(b))) if (n > value) { value = n; date = d }
  return { value, date }
}

export function personalRecords(data: LootData, state: LootState, settings: Pick<Settings, 'maxWeeklyHours'>, bestWeeks: number, today: string): PersonalRecord[] {
  const days = byDate(data, state)
  const known = [...days.keys()].filter((d) => d <= today).sort()
  const months = new Map<string, number>()
  const applied = new Map<string, number>()
  for (const d of known) {
    const day = days.get(d)!
    for (const p of day.payments) if (p.paid) months.set(d.slice(0, 7), (months.get(d.slice(0, 7)) ?? 0) + p.amount)
    if (day.applied) applied.set(weekStart(d), (applied.get(weekStart(d)) ?? 0) + day.applied)
  }
  const xp = new Map<string, number>()
  if (known.length) for (const [d, lines] of xpByDay(data, state, settings, known[0], today)) xp.set(d, lines.reduce((s, l) => s + l.xp, 0))
  const met = metByDate(data, state)
  const perfect = known.filter((d) => met(d) >= 3)
  const recent = (d?: string) => !!d && d.length === 10 && daysBetween(d, today) <= 3

  const month = top(months)
  const bestXp = top(xp)
  const sent = top(applied)
  return [
    { id: 'mes', label: 'Mejor mes cobrado', value: Math.round(month.value), date: month.date, fresh: month.date === today.slice(0, 7) && months.size > 1 },
    { id: 'xp', label: 'Más XP en un día', value: bestXp.value, date: bestXp.date, fresh: recent(bestXp.date) && xp.size > 1 },
    { id: 'racha', label: 'Semanas activas seguidas', value: bestWeeks, fresh: false },
    { id: 'perfectos', label: 'Días con las 3 misiones', value: perfect.length, date: perfect.at(-1), fresh: false },
    { id: 'postulaciones', label: 'Más postulaciones en una semana', value: sent.value, date: sent.date, fresh: sent.date === weekStart(today) && applied.size > 1 },
  ]
}

// ---- medalla del mes ----

export type MedalTier = 'bronce' | 'plata' | 'oro'
/** Misiones cumplidas en el mes. El oro sale con 15 días completos: descansar la mitad del mes no te deja afuera. */
export const MEDAL_TIERS: { tier: MedalTier; at: number }[] = [{ tier: 'bronce', at: 15 }, { tier: 'plata', at: 30 }, { tier: 'oro', at: 45 }]
export type MonthMedal = { month: string; quests: number; tier: MedalTier | null; next: { tier: MedalTier; at: number } | null }

/** Una por mes desde que existen las misiones de ahora (`v2From`), la más nueva primero. */
export function monthMedals(data: LootData, state: LootState, today: string): MonthMedal[] {
  if (!state.v2From) return []
  const met = metByDate(data, state)
  const count = new Map<string, number>()
  for (let d = state.v2From; d <= today; d = addDays(d, 1)) count.set(d.slice(0, 7), (count.get(d.slice(0, 7)) ?? 0) + met(d))
  return [...count].sort(([a], [b]) => b.localeCompare(a)).map(([month, quests]) => ({
    month, quests,
    tier: MEDAL_TIERS.filter((t) => quests >= t.at).at(-1)?.tier ?? null,
    next: MEDAL_TIERS.find((t) => quests < t.at) ?? null,
  }))
}

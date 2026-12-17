import { dateKey } from '@/lib/game'

export type WeekDay = { key: string; letter: string; active: boolean; isToday: boolean; future: boolean }

const LETTERS = ['D', 'L', 'M', 'X', 'J', 'V', 'S']

/** La semana (lunes a domingo) de `today`, marcando los días con actividad. Sirve para el popover de la racha. */
export function weekStrip(active: Set<string>, today: string): WeekDay[] {
  const base = new Date(`${today}T12:00:00`)
  const monday = new Date(base)
  monday.setDate(base.getDate() - ((base.getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    const key = dateKey(d)
    return { key, letter: LETTERS[d.getDay()], active: active.has(key), isToday: key === today, future: key > today }
  })
}

/** La racha más larga de días consecutivos con actividad. */
export function longestStreak(active: Iterable<string>): number {
  const days = [...new Set(active)].sort()
  let best = 0
  let run = 0
  let prev: Date | null = null
  for (const key of days) {
    const d = new Date(`${key}T12:00:00`)
    run = prev && Math.round((d.getTime() - prev.getTime()) / 86400000) === 1 ? run + 1 : 1
    best = Math.max(best, run)
    prev = d
  }
  return best
}

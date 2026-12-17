import { describe, expect, it } from 'vitest'
import { longestStreak, weekStrip } from '@/lib/streakweek'

describe('weekStrip', () => {
  it('va de lunes a domingo y marca hoy y los días activos', () => {
    const w = weekStrip(new Set(['2026-12-14', '2026-12-16']), '2026-12-17') // jueves
    expect(w.map((d) => d.letter)).toEqual(['L', 'M', 'X', 'J', 'V', 'S', 'D'])
    expect(w.map((d) => d.active)).toEqual([true, false, true, false, false, false, false])
    expect(w[3].isToday).toBe(true)
    expect(w[4].future).toBe(true)
  })
})

describe('longestStreak', () => {
  it('cuenta la tirada de días seguidos más larga', () => {
    expect(longestStreak(['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-10', '2026-01-11'])).toBe(3)
    expect(longestStreak([])).toBe(0)
    expect(longestStreak(['2026-02-28', '2026-03-01'])).toBe(2)
  })
})

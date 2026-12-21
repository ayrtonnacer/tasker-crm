import { describe, expect, it } from 'vitest'
import { yearProgress } from '../progress'
import type { Goal, Payment } from '../game'

const goal: Goal = { baseline: 0, fixed: 1000, pct: 0, months: 1, start: '2026-03', milestones: [], actions: [] }
const pay = (date: string, amount: number, paid = true) => ({ id: date + amount, date, amount, paid, label: '' }) as unknown as Payment

describe('yearProgress', () => {
  it('acumula lo planeado desde que arranca la meta y lo cobrado hasta hoy', () => {
    const p = yearProgress(goal, [pay('2026-03-10', 800), pay('2026-04-02', 500), pay('2026-04-20', 99, false), pay('2025-12-30', 999)], '2026-04-15')
    expect(p.points[1]).toEqual({ month: '2026-02', planned: 0, actual: 0 })
    expect(p.points[2]).toEqual({ month: '2026-03', planned: 1000, actual: 800 })
    expect(p.points[3]).toEqual({ month: '2026-04', planned: 2000, actual: 1300 })
    expect(p.points[4].actual).toBeNull()
    expect(p.plannedYear).toBe(10000)
    expect(p.plannedNow).toBe(1500) // marzo entero + la mitad de abril
    expect(p.actualNow).toBe(1300)
    expect(p.gap).toBe(-200)
  })

  it('sin meta sólo hay línea de lo cobrado', () => {
    const p = yearProgress(null, [pay('2026-01-05', 50)], '2026-02-01')
    expect(p.plannedYear).toBe(0)
    expect(p.points.map((x) => x.actual).slice(0, 3)).toEqual([50, 50, null])
  })
})

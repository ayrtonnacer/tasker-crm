import { describe, expect, it } from 'vitest'
import { monthPace } from '../pace'

describe('monthPace', () => {
  it('cuenta hoy como día restante', () => {
    expect(monthPace(3000, 0, '2026-12-20').daysLeft).toBe(12)
    expect(monthPace(3000, 0, '2026-12-31').daysLeft).toBe(1)
  })
  it('reparte lo que falta entre los días que quedan', () => {
    const p = monthPace(3000, 1800, '2026-12-20', 30)
    expect(p.remaining).toBe(1200)
    expect(p.perDay).toBeCloseTo(100)
    expect(p.perWeek).toBeCloseTo(700)
    expect(p.hoursPerDay).toBeCloseTo(100 / 30)
  })
  it('meta cumplida: nada que correr', () => {
    const p = monthPace(1000, 1200, '2026-12-10', 20)
    expect(p.done).toBe(true)
    expect(p.remaining).toBe(0)
    expect(p.perDay).toBe(0)
  })
  it('sin tarifa no inventa horas', () => {
    expect(monthPace(1000, 0, '2026-02-10').hoursPerDay).toBe(0)
  })
})

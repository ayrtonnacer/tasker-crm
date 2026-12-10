import { describe, expect, it } from 'vitest'
import { dueLabel, reminders } from '../plan'
import type { PlanItem } from '../game'

const it_ = (id: string, due?: string, done = false): PlanItem => ({ id, date: '', text: id, projectId: null, hours: 0, done, ...(due ? { due } : {}) })

describe('plan', () => {
  it('reparte los pendientes', () => {
    const r = reminders([it_('v', '2026-12-08'), it_('h', '2026-12-10'), it_('s', '2026-12-14'), it_('l', '2026-12-30'), it_('n'), it_('d', '2026-12-10', true)], '2026-12-10')
    expect(r.overdue.map((x) => x.id)).toEqual(['v'])
    expect(r.today.map((x) => x.id)).toEqual(['h'])
    expect(r.soon.map((x) => x.id)).toEqual(['s'])
    expect(r.later.map((x) => x.id)).toEqual(['l', 'n'])
  })
  it('etiqueta la fecha', () => {
    expect(dueLabel('2026-12-10', '2026-12-10')).toBe('vence hoy')
    expect(dueLabel('2026-12-09', '2026-12-10')).toBe('venció ayer')
    expect(dueLabel('2026-12-13', '2026-12-10')).toBe('vence en 3 días')
    expect(dueLabel('2027-01-05', '2026-12-10')).toBe('vence el 5/1')
  })
})

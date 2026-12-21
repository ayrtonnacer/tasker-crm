import { describe, expect, it } from 'vitest'
import { commitSprint, fillSprint, prevSprintId, proposeSprint, sprintEnd, sprintId, sprintItems, toggleSprint } from '../sprint'
import type { PlanItem } from '../game'

const item = (id: string, extra: Partial<PlanItem> = {}): PlanItem => ({ id, date: '', text: id, projectId: null, hours: 0, done: false, ...extra })

describe('sprint', () => {
  it('va de revisión a revisión', () => {
    expect(sprintId('2026-12-23')).toBe('2026-12-20') // miércoles → domingo anterior
    expect(sprintId('2026-12-23', 1)).toBe('2026-12-21')
    expect(sprintEnd('2026-12-20')).toBe('2026-12-26')
  })

  it('la propuesta mete todo lo que vence en el sprint y completa con lo más prioritario', () => {
    const plan = [
      item('a'), item('b', { priority: 'alta' }), item('c', { priority: 'baja' }),
      item('d', { due: '2026-12-25' }), item('e', { due: '2027-01-15' }), item('f', { done: true }),
      item('g'), item('h'), item('i'),
    ]
    const ids = proposeSprint(plan, '2026-12-20', '2026-12-21', 3).map((i) => i.id)
    expect(ids).toEqual(['d', 'b', 'e']) // a igual prioridad, lo que tiene fecha va antes
  })

  it('las fechas límite entran aunque pasen del tamaño', () => {
    const plan = [item('x', { due: '2026-12-21' }), item('y', { due: '2026-12-22' }), item('z')]
    expect(proposeSprint(plan, '2026-12-20', '2026-12-20', 1).map((i) => i.id)).toEqual(['x', 'y'])
  })

  it('confirmar marca los elegidos, saca los otros pendientes y no toca lo hecho', () => {
    const plan = [item('a', { sprint: '2026-12-20' }), item('b'), item('c', { sprint: '2026-12-20', done: true }), item('d', { sprint: '2026-12-13' })]
    const out = commitSprint(plan, '2026-12-20', ['b'])
    expect(out.map((i) => i.sprint)).toEqual([undefined, '2026-12-20', '2026-12-20', '2026-12-13'])
    expect('sprint' in out[0]).toBe(false)
    const { open, done } = sprintItems(out, '2026-12-20', '2026-12-21')
    expect(open.map((i) => i.id)).toEqual(['b'])
    expect(done.map((i) => i.id)).toEqual(['c'])
  })

  it('toggle mete y saca', () => {
    const on = toggleSprint(item('a'), '2026-12-20')
    expect(on.sprint).toBe('2026-12-20')
    expect('sprint' in toggleSprint(on, '2026-12-20')).toBe(false)
  })
})

describe('cerrar la revisión', () => {
  it('lo metido a mano se queda y se completa con la propuesta', () => {
    const plan = [item('a', { sprint: '2026-12-20' }), item('b', { priority: 'alta' }), item('c'), item('d', { due: '2026-12-22' })]
    expect(fillSprint(plan, '2026-12-20', '2026-12-20', 3).map((i) => i.id)).toEqual(['a', 'd', 'b'])
    expect(prevSprintId('2026-12-20')).toBe('2026-12-13')
  })
})

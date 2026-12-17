import { describe, expect, it } from 'vitest'
import { doneTodayCount, dueLabel, fmtMinutes, markDone, nextPriority, nextTask, parsePriority, plannedMinutes, prioritized, reminders, todayList } from '../plan'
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
  describe('hoy', () => {
    const T = '2026-12-10'
    const at = (id: string, date: string, due?: string, hours = 0): PlanItem => ({ ...it_(id, due), date, hours })
    const plan = [at('libre', ''), at('futura', '', '2026-12-20'), at('plan', T), at('ayer', '2026-12-09'), at('hoy', '', T), at('vencida', '', '2026-12-01'), at('hecha', T, undefined, 0)]
    plan[6].done = true

    it('ordena: vencida, vence hoy, planeada, fecha futura, sin fecha', () => {
      expect(prioritized(plan, T).map((x) => x.id)).toEqual(['vencida', 'hoy', 'plan', 'ayer', 'futura', 'libre'])
    })
    it('Hoy arrastra lo planeado de días anteriores y deja afuera lo futuro', () => {
      expect(todayList(plan, T).map((x) => x.id)).toEqual(['vencida', 'hoy', 'plan', 'ayer'])
    })
    it('la próxima tarea es la primera; sin nada hecho queda null', () => {
      expect(nextTask(plan, T)?.id).toBe('vencida')
      expect(nextTask([], T)).toBeNull()
      expect(nextTask([at('libre', '')], T)?.id).toBe('libre')
    })
    it('suma estimaciones y las muestra', () => {
      expect(plannedMinutes([at('a', T, undefined, 0.5), at('b', T, undefined, 1.25), at('c', T)])).toBe(105)
      expect(fmtMinutes(45)).toBe('45m')
      expect(fmtMinutes(120)).toBe('2h')
      expect(fmtMinutes(105)).toBe('1h 45m')
    })
    it('marcar hecho guarda el día y se cuenta', () => {
      const d = markDone(at('x', ''), T)
      expect(d).toMatchObject({ done: true, doneAt: T })
      expect(doneTodayCount([d, { ...d, doneAt: '2026-12-09' }, at('y', '')], T)).toBe(1)
    })
  })
  describe('prioridad', () => {
    const T = '2026-12-10'
    const pr = (id: string, priority?: 'alta' | 'baja', date = '', due?: string): PlanItem => ({ ...it_(id, due), date, ...(priority ? { priority } : {}) })
    it('ordena por prioridad después de lo que vence', () => {
      const plan = [pr('baja', 'baja'), pr('normal'), pr('alta', 'alta'), pr('vence', 'baja', '', T)]
      expect(prioritized(plan, T).map((x) => x.id)).toEqual(['vence', 'alta', 'normal', 'baja'])
    })
    it('a igual prioridad, lo de hoy primero', () => {
      expect(prioritized([pr('libre', 'alta'), pr('hoy', 'alta', T)], T).map((x) => x.id)).toEqual(['hoy', 'libre'])
    })
    it('la próxima tarea sale de hoy aunque haya algo urgente sin fecha', () => {
      expect(nextTask([pr('libre', 'alta'), pr('hoy', undefined, T)], T)?.id).toBe('hoy')
    })
    it('los datos viejos (sin prioridad) cuentan como normal', () => {
      expect(prioritized([pr('a'), pr('b')], T).map((x) => x.id)).toEqual(['a', 'b'])
    })
    it('la bandera rota normal → alta → baja → normal', () => {
      expect(nextPriority(undefined)).toBe('alta')
      expect(nextPriority('alta')).toBe('baja')
      expect(nextPriority('baja')).toBeUndefined()
    })
    it('"!" marca prioridad alta', () => {
      expect(parsePriority('!mandar el examen')).toEqual({ text: 'mandar el examen', priority: 'alta' })
      expect(parsePriority('mandar el examen !')).toEqual({ text: 'mandar el examen', priority: 'alta' })
      expect(parsePriority('¡hola! qué tal')).toEqual({ text: '¡hola! qué tal' })
    })
  })
})

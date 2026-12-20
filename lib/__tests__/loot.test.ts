import { describe, expect, it } from 'vitest'
import type { Payment, Task } from '../game'
import { EMPTY_LOOT, GEM_EVERY, addDays, coinsOf, collectedDollars, freeGems, levelFor, migrateLoot, milestoneMarks, questStatus, questsFor, rng, settleDays, summarize } from '../loot'

const task = (id: number, over: Partial<Task> = {}): Task => ({
  id, name: 't', client: 'C', project: 'P', projectId: null, seconds: 1800, billable: false, rate: 0, amount: 0, currency: 'USD', color: '#000', tags: [], date: '2026-03-02', long: false, ...over,
})
const days = (n: number, from = '2026-03-01') => Array.from({ length: n }, (_, i) => task(i + 1, { date: addDays(from, i) }))

describe('azar determinista (sólo para elegir las misiones)', () => {
  it('la misma semilla da la misma secuencia', () => {
    const a = rng('x'), b = rng('x')
    expect([a(), a(), a()]).toEqual([b(), b(), b()])
    expect(rng('x')()).not.toBe(rng('y')())
  })
})

describe('monedas: 1 moneda = 1 dólar', () => {
  it('cuenta sólo las enteras', () => {
    expect(coinsOf(12.9)).toBe(12)
    expect(coinsOf(12)).toBe(12)
    expect(coinsOf(0)).toBe(0)
    expect(coinsOf(-5)).toBe(0)
  })
  it('una tarea sin cobro no da monedas, ni con nota, Task ID o primera del día', () => {
    const t = task(1, { seconds: 7200, note: 'hice X', ref: 'abc', amount: 0 })
    expect(summarize([t], [], EMPTY_LOOT, '2026-03-02').wallet.coins).toBe(0)
  })
  it('las monedas son lo cobrado: pagos marcados como cobrados, payouts incluidos; las tareas solas no suman', () => {
    const pay = (over: Partial<Payment>): Payment => ({ id: 'p', date: '2026-03-02', amount: 0, paid: true, ...over }) as Payment
    const tasks = [task(1, { amount: 10.4 }), task(2, { amount: 5.4 })]
    expect(summarize(tasks, [], EMPTY_LOOT, '2026-03-02').wallet.coins).toBe(0)
    const pays = [pay({ amount: 12.5, kind: 'payout' }), pay({ amount: 4.2 }), pay({ amount: 100, paid: false })]
    expect(collectedDollars(pays)).toBe(16.7)
    expect(summarize(tasks, pays, EMPTY_LOOT, '2026-03-02').wallet).toMatchObject({ coins: 16, dollars: 16.7 })
  })
})

describe('metas del mes', () => {
  it('son marcas sin monedas: los micro objetivos y la meta al final', () => {
    expect(milestoneMarks([250, 500, 750], 1000)).toEqual([{ value: 250, goal: false }, { value: 500, goal: false }, { value: 750, goal: false }, { value: 1000, goal: true }])
    expect(milestoneMarks([], 0)).toEqual([])
  })
})

describe('misiones del día', () => {
  it('son 3, distintas entre sí y siempre las mismas para el mismo día', () => {
    const a = questsFor('2026-03-02')
    expect(a).toHaveLength(3)
    expect(new Set(a.map((q) => q.id)).size).toBe(3)
    expect(questsFor('2026-03-02')).toEqual(a)
  })
  it('reclamar da una estrella (no monedas) y sólo si estaba cumplida', () => {
    const date = '2026-03-02'
    const tasks = Array.from({ length: 6 }, (_, i) => task(i + 1, { seconds: 4000, note: 'n', start: '09:00', date }))
    const qs = questStatus(date, tasks)
    expect(qs.every((q) => q.done)).toBe(true)
    const s = summarize(tasks, [], { ...EMPTY_LOOT, claimed: qs.map((q) => q.key) }, date)
    expect(s.wallet.stars).toBe(3)
    expect(s.wallet.coins).toBe(0)
    expect(summarize([], [], { ...EMPTY_LOOT, claimed: qs.map((q) => q.key) }, date).wallet.stars).toBe(0)
  })
})

describe('nivel', () => {
  it('sube con los dólares ganados', () => {
    expect(levelFor(0).n).toBe(1)
    expect(levelFor(100).n).toBe(2)
    expect(levelFor(400).title).toBe('Tasker')
  })
})

describe('gemas = protector de racha', () => {
  it('se gana una cada 5 días con tareas', () => {
    expect(freeGems(days(GEM_EVERY - 1), EMPTY_LOOT)).toBe(0)
    expect(freeGems(days(GEM_EVERY), EMPTY_LOOT)).toBe(1)
    expect(freeGems(days(10), EMPTY_LOOT)).toBe(2)
  })
  it('un día sin registrar gasta una gema; sin gemas, no se protege', () => {
    const tasks = days(5) // 1 al 5 de marzo
    const first = settleDays(tasks, EMPTY_LOOT, '2026-03-06')
    expect(first).toMatchObject({ since: '2026-03-06', settled: '2026-03-05' })
    const next = settleDays(tasks, first, '2026-03-08') // faltaron el 6 y el 7
    expect(next.shields).toEqual(['2026-03-06'])
    expect(freeGems(tasks, next)).toBe(0)
    expect(settleDays(tasks, next, '2026-03-08')).toBe(next)
  })
})

describe('guardado', () => {
  it('lee el formato viejo y descarta cofres, vidas y premios', () => {
    const old = { opened: ['t:1'], claimed: ['2026-03-02:tareas'], rests: ['2026-03-03'], shields: ['2026-03-04'], extra: [{ id: 'm', tier: 'raro' }], since: '2026-03-01', settled: '2026-03-05' }
    expect(migrateLoot(old)).toEqual({ claimed: ['2026-03-02:tareas'], shields: ['2026-03-03', '2026-03-04'], since: '2026-03-01', settled: '2026-03-05' })
    expect(migrateLoot(null)).toEqual(EMPTY_LOOT)
  })
})

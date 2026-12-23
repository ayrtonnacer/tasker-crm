import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type Payment, type Task } from '../game'
import { EMPTY_LOOT, addDays, type LootState } from '../loot'
import { monthMedals, personalRecords } from '../records'
import { badgeStatus, closestMedal, medals } from '../badges'

const task = (id: number, date: string, over: Partial<Task> = {}): Task => ({ id, name: 't', client: 'C', project: 'P', projectId: null, seconds: 1800, billable: false, rate: 0, amount: 0, currency: 'USD', color: '#000', tags: [], date, long: false, ...over })
const pay = (id: string, date: string, amount: number, paid = true): Payment => ({ id, projectId: null, label: 'x', date, amount, paid })
// Misiones fijadas: las tres se cumplen con una tarea de 25 min con memo y un arranque.
const played = (from: string, n: number): LootState => {
  const dates = Array.from({ length: n }, (_, i) => addDays(from, i))
  return { ...EMPTY_LOOT, v2From: from, days: Object.fromEntries(dates.map((d) => [d, { quests: ['larga:25', 'arranque:1', 'memo:1'] }])), starts: Object.fromEntries(dates.map((d) => [d, 'dificil' as const])) }
}

describe('récords personales', () => {
  const get = (r: ReturnType<typeof personalRecords>, id: string) => r.find((x) => x.id === id)!
  it('sin datos, todo en cero y sin fechas', () => {
    const r = personalRecords({}, EMPTY_LOOT, DEFAULT_SETTINGS, 0, '2026-03-20')
    expect(r.every((x) => x.value === 0 && !x.fresh)).toBe(true)
  })
  it('el mejor mes cuenta sólo lo cobrado; igualar un récord no lo pisa', () => {
    const payments = [pay('a', '2026-01-10', 100), pay('b', '2026-02-10', 100), pay('c', '2026-03-10', 900, false)]
    expect(get(personalRecords({ payments }, EMPTY_LOOT, DEFAULT_SETTINGS, 0, '2026-03-20'), 'mes')).toMatchObject({ value: 100, date: '2026-01', fresh: false })
    expect(get(personalRecords({ payments: [...payments, pay('d', '2026-03-11', 101)] }, EMPTY_LOOT, DEFAULT_SETTINGS, 0, '2026-03-20'), 'mes')).toMatchObject({ value: 101, fresh: true })
  })
  it('el día con más XP y los días con las 3 misiones', () => {
    const tasks = [task(1, '2026-03-01', { note: 'x' }), task(2, '2026-03-02', { note: 'x' }), task(3, '2026-03-02')]
    const r = personalRecords({ tasks }, played('2026-03-01', 2), DEFAULT_SETTINGS, 3, '2026-03-03')
    expect(get(r, 'xp')).toMatchObject({ date: '2026-03-02', fresh: true })
    expect(get(r, 'perfectos')).toMatchObject({ value: 2, date: '2026-03-02' })
    expect(get(r, 'racha').value).toBe(3)
  })
})

describe('medalla del mes', () => {
  it('sale de las misiones cumplidas, una por mes, la más nueva primero', () => {
    const tasks = Array.from({ length: 12 }, (_, i) => task(i, addDays('2026-02-24', i), { note: 'x' }))
    const list = monthMedals({ tasks }, played('2026-02-24', 12), '2026-03-10')
    expect(list.map((m) => m.month)).toEqual(['2026-03', '2026-02'])
    expect(list[0]).toMatchObject({ quests: 21, tier: 'bronce', next: { tier: 'plata', at: 30 } })
    expect(list[1]).toMatchObject({ quests: 15, tier: 'bronce' })
  })
  it('sin misiones nuevas todavía, no hay medallas', () => expect(monthMedals({}, EMPTY_LOOT, '2026-03-10')).toEqual([]))
})

describe('medallas por niveles', () => {
  const list = badgeStatus({ tasks: [], payments: [pay('a', '2026-03-01', 900)], projects: [], clients: [], settings: DEFAULT_SETTINGS, goal: null, reviews: [], bestStreak: 0, today: '2026-03-20' })
  const all = medals(list, new Set(list.filter((b) => b.done).map((b) => b.id)))
  it('cada logro está en una medalla y en una sola', () => {
    const ids = all.flatMap((m) => m.tiers.map((t) => t.id))
    expect([...ids].sort()).toEqual(list.map((b) => b.id).sort())
  })
  it('muestra el nivel ganado y el que sigue', () => {
    expect(all.find((m) => m.id === 'cobrado')).toMatchObject({ level: 2, mark: '100', next: { id: 'cobrado-1000' } })
    expect(closestMedal(all)?.id).toBe('cobrado')
  })
})

import { describe, expect, it } from 'vitest'
import type { Task } from '../game'
import { ALL_GEMS, DROP_CHANCE, EMPTY_LOOT, PITY, canRest, levelFor, lootFromTasks, migrateLoot, openChest, questStatus, questsFor, rng, summarize, taskCoins } from '../loot'

const task = (id: number, over: Partial<Task> = {}): Task => ({
  id, name: 't', client: 'C', project: 'P', projectId: null, seconds: 1800, billable: false, rate: 0, amount: 0, currency: 'USD', color: '#000', tags: [], date: '2026-03-02', long: false, ...over,
})
const many = (n: number, over: Partial<Task> = {}) => Array.from({ length: n }, (_, i) => task(1000 + i, { date: `2026-0${1 + (i % 3)}-${String(1 + (i % 28)).padStart(2, '0')}`, ...over }))

describe('azar determinista', () => {
  it('la misma semilla da la misma secuencia', () => {
    const a = rng('x'), b = rng('x')
    expect([a(), a(), a()]).toEqual([b(), b(), b()])
    expect(rng('x')()).not.toBe(rng('y')())
  })
})

describe('monedas seguras', () => {
  it('1 cada 5 min, con tope, y bonus por anotar bien', () => {
    expect(taskCoins({ seconds: 1800 }, false)).toBe(6)
    expect(taskCoins({ seconds: 99999 }, false)).toBe(30)
    expect(taskCoins({ seconds: 1800, note: 'hice X', ref: 'abc' }, false)).toBe(9)
    expect(taskCoins({ seconds: 1800 }, true)).toBe(9)
    expect(taskCoins({ seconds: 20 }, false)).toBe(0)
  })
})

describe('premio al terminar una tarea', () => {
  it('es determinista: mismas tareas, mismos premios', () => {
    const ts = many(40)
    expect(lootFromTasks(ts).drops).toEqual(lootFromTasks([...ts].reverse()).drops)
  })
  it('sale cerca de la mitad de las veces', () => {
    const ts = Array.from({ length: 600 }, (_, i) => task(5000 + i * 7, { date: '2026-03-02' }))
    const rate = lootFromTasks(ts).drops.length / ts.length
    expect(rate).toBeGreaterThan(DROP_CHANCE - 0.08)
    expect(rate).toBeLessThan(DROP_CHANCE + 0.1)
  })
  it('nunca pasan más de PITY tareas seguidas sin premio', () => {
    const ts = Array.from({ length: 300 }, (_, i) => task(9000 + i * 13, { date: '2026-03-02' }))
    const hit = new Set(lootFromTasks(ts).drops.map((d) => d.id))
    let run = 0, worst = 0
    for (const t of ts) { run = hit.has(`t:${t.id}`) ? 0 : run + 1; worst = Math.max(worst, run) }
    expect(worst).toBeLessThanOrEqual(PITY)
  })
  it('las tareas de menos de 5 minutos no tiran', () => {
    expect(lootFromTasks(many(50, { seconds: 120 })).drops).toHaveLength(0)
  })
  it('pasado el techo semanal no hay monedas ni premios', () => {
    const ts = [task(1, { seconds: 7200 }), task(2, { seconds: 7200 }), task(3, { seconds: 7200 })]
    const r = lootFromTasks(ts, 3)
    expect(r.rested.has(2)).toBe(false) // todavía no había pasado el techo
    expect(r.rested.has(3)).toBe(true)
    expect(r.baseCoins).toBe(taskCoins(ts[0], true) + taskCoins(ts[1], false))
  })
  it('los cofres traen lo mismo cada vez que se miran, y lo raro paga más', () => {
    const d = { id: 't:1', tier: 'epico' as const }
    expect(openChest(d)).toEqual(openChest(d))
    const gems = new Set<string>()
    for (let i = 0; i < 200; i++) { const g = openChest({ id: `t:${i}`, tier: 'legendario' }).gem; if (g) gems.add(g) }
    expect([...gems].every((g) => ALL_GEMS.includes(g as never))).toBe(true)
    const avg = (tier: 'poco' | 'epico') => Array.from({ length: 100 }, (_, i) => openChest({ id: `x${i}`, tier }).coins).reduce((a, b) => a + b, 0) / 100
    expect(avg('epico')).toBeGreaterThan(avg('poco'))
  })
})

describe('misiones del día', () => {
  it('son 3, distintas entre sí y fijas para el mismo día', () => {
    const q = questsFor('2026-03-02')
    expect(q).toHaveLength(3)
    expect(new Set(q.map((x) => x.id)).size).toBe(3)
    expect(questsFor('2026-03-02')).toEqual(q)
  })
  it('miden sólo las tareas de ese día', () => {
    const date = '2026-03-02'
    const qs = questsFor(date)
    const day = Array.from({ length: 6 }, (_, i) => task(100 + i, { date, seconds: 4000, note: 'n', start: '08:00' }))
    expect(questStatus(date, day).every((q) => q.done)).toBe(true)
    expect(questStatus(date, [task(1, { date: '2026-03-01' })]).some((q) => q.progress > 0)).toBe(false)
    expect(qs).toHaveLength(3)
  })
})

describe('nivel', () => {
  it('sube con la raíz de la XP', () => {
    expect(levelFor(0).n).toBe(1)
    expect(levelFor(40).n).toBe(2)
    expect(levelFor(160).n).toBe(3)
    expect(levelFor(160).title).toBe('Tasker')
    expect(levelFor(20).pct).toBe(50)
  })
})

describe('resumen', () => {
  const date = '2026-03-02'
  const ts = Array.from({ length: 40 }, (_, i) => task(100 + i * 11, { date: `2026-02-${String(1 + (i % 27)).padStart(2, '0')}` }))
  it('un cofre sin abrir no suma; abierto suma lo que trae', () => {
    const s0 = summarize(ts, EMPTY_LOOT, date)
    expect(s0.pending.length).toBeGreaterThan(0)
    const c = s0.pending[0]
    const s1 = summarize(ts, { ...EMPTY_LOOT, opened: [c.id] }, date)
    expect(s1.pending).toHaveLength(s0.pending.length - 1)
    expect(s1.wallet.coins).toBe(s0.wallet.coins + openChest(c).coins)
  })
  it('abrir un id inexistente no regala nada', () => {
    const s = summarize(ts, { ...EMPTY_LOOT, opened: ['t:999999'], claimed: ['2026-03-02:tareas'] }, date)
    expect(s.wallet.coins).toBe(summarize(ts, EMPTY_LOOT, date).wallet.coins)
  })
  it('los corazones se gastan en días de descanso', () => {
    const heartsDrop = Array.from({ length: 400 }, (_, i) => `t:${100 + i}`)
    const many2 = Array.from({ length: 400 }, (_, i) => task(100 + i, { date: `2025-${String(1 + (i % 12)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}` }))
    const all = summarize(many2, { ...EMPTY_LOOT, opened: heartsDrop }, date).wallet.hearts
    expect(all).toBeGreaterThan(0)
    const spent = summarize(many2, { ...EMPTY_LOOT, opened: heartsDrop, rests: ['2026-03-01'] }, date).wallet.hearts
    expect(spent).toBe(all - 1)
  })
  it('sólo se puede descansar un día pasado, sin tareas y con corazones', () => {
    const dates = new Set(['2026-03-01'])
    expect(canRest('2026-02-28', '2026-03-02', dates, EMPTY_LOOT, 1)).toBe(true)
    expect(canRest('2026-03-01', '2026-03-02', dates, EMPTY_LOOT, 1)).toBe(false)
    expect(canRest('2026-03-02', '2026-03-02', dates, EMPTY_LOOT, 1)).toBe(false)
    expect(canRest('2026-02-28', '2026-03-02', dates, EMPTY_LOOT, 0)).toBe(false)
    expect(canRest('2026-02-28', '2026-03-02', dates, { ...EMPTY_LOOT, rests: ['2026-02-28'] }, 1)).toBe(false)
  })
  it('migrateLoot tolera datos viejos o rotos', () => {
    expect(migrateLoot(undefined)).toEqual(EMPTY_LOOT)
    expect(migrateLoot({ opened: ['a', 3], claimed: 'x' })).toEqual({ opened: ['a'], claimed: [], rests: [] })
  })
})

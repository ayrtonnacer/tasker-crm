import { describe, expect, it } from 'vitest'
import type { Task } from '../game'
import { ALL_GEMS, DROP_CHANCE, EMPTY_LOOT, MAX_HEARTS, PITY, addDays, coinsSoFar, levelFor, livesFor, lootFromTasks, migrateLoot, milestoneDrops, openChest, questStatus, questsFor, rng, settleDays, summarize, taskCoins } from '../loot'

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
  it('1 por dólar ganado; sin cobro, 1 cada 5 min con tope', () => {
    expect(coinsSoFar(1800, 12.7)).toBe(12)
    expect(coinsSoFar(1800, 0)).toBe(6)
    expect(coinsSoFar(99999, 0)).toBe(30)
    expect(taskCoins({ seconds: 1800, amount: 10 }, false)).toBe(10)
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
    for (let i = 0; i < 200; i++) openChest({ id: `t:${i}`, tier: 'legendario' }).gems.forEach((g) => gems.add(g))
    expect([...gems].every((g) => ALL_GEMS.includes(g as never))).toBe(true)
    expect(openChest({ id: 't:1', tier: 'legendario' }).gems).toHaveLength(2)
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
    expect(levelFor(100).n).toBe(2)
    expect(levelFor(400).n).toBe(3)
    expect(levelFor(400).title).toBe('Tasker')
    expect(levelFor(50).pct).toBe(50)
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
  it('migrateLoot tolera datos viejos o rotos', () => {
    expect(migrateLoot(undefined)).toEqual(EMPTY_LOOT)
    expect(migrateLoot({ opened: ['a', 3], claimed: 'x' })).toEqual({ ...EMPTY_LOOT, opened: ['a'] })
    // Los días salvados con corazón de la versión anterior pasan a ser días protegidos.
    expect(migrateLoot({ rests: ['2026-01-02'], shields: ['2026-01-01'] }).shields).toEqual(['2026-01-01', '2026-01-02'])
  })
})

describe('vidas y gemas (como Duolingo)', () => {
  const since = '2026-03-01'
  it('cada día sin registrar resta una vida; registrar suma una, hasta 5', () => {
    const active = new Set(['2026-03-01', '2026-03-05'])
    const l = livesFor(active, new Set(), since, '2026-03-05')
    // 02, 03, 04 sin registrar: 5 → 2; el 05 registraste: 3.
    expect(l.atStart.get('2026-03-05')).toBe(2)
    expect(l.hearts).toBe(3)
    expect(l.lost).toEqual(['2026-03-02', '2026-03-03', '2026-03-04'])
  })
  it('hoy todavía no cuenta como día perdido', () => {
    expect(livesFor(new Set(), new Set(), since, since).hearts).toBe(MAX_HEARTS)
  })
  it('un día protegido con gema no resta vida', () => {
    const l = livesFor(new Set(), new Set(['2026-03-01']), since, '2026-03-02')
    expect(l.hearts).toBe(MAX_HEARTS)
  })
  it('nunca baja de 0', () => {
    expect(livesFor(new Set(), new Set(), since, addDays(since, 20)).hearts).toBe(0)
  })
  it('sin vidas al empezar el día no caen cofres', () => {
    const today = addDays(since, 10)
    const ts = Array.from({ length: 60 }, (_, i) => task(70000 + i * 17, { date: today, seconds: 7000 }))
    const s = summarize(ts, { ...EMPTY_LOOT, since }, today)
    expect(s.noChestsToday).toBe(true)
    expect(s.drops.filter((d) => d.source === 'tarea').some((d) => d.chest)).toBe(false)
  })
  it('la primera vez sólo marca el arranque', () => {
    const st = settleDays([], EMPTY_LOOT, '2026-03-10')
    expect(st).toEqual({ ...EMPTY_LOOT, since: '2026-03-10', settled: '2026-03-09' })
    expect(settleDays([], st, '2026-03-10')).toBe(st)
  })
  it('los días sin registrar gastan gemas libres como protector', () => {
    // Un cofre legendario abierto trae 2 gemas.
    const extra = [{ id: 'm:2026-02:0', tier: 'legendario' as const, date: '2026-02-28', source: 'meta' as const, chest: true, coins: 0, crit: false }]
    const st = { ...EMPTY_LOOT, extra, opened: ['m:2026-02:0'], since: '2026-03-01', settled: '2026-03-01' }
    const ts = [task(1, { date: '2026-03-01' }), task(2, { date: '2026-03-03' })]
    const next = settleDays(ts, st, '2026-03-06')
    // 02 y 04 sin registrar (el 03 sí): 2 gemas → 02 y 04 protegidos; el 05 ya no tiene gema.
    expect(next.shields).toEqual(['2026-03-02', '2026-03-04'])
    expect(next.settled).toBe('2026-03-05')
    const s = summarize(ts, next, '2026-03-06')
    expect(s.wallet.gems).toBe(0)
    expect(s.wallet.found).not.toEqual({})
    expect(s.wallet.hearts).toBe(MAX_HEARTS - 1)
  })
})

describe('monedas por las metas del mes', () => {
  it('una pila por micro objetivo pasado y una bolsa por la meta', () => {
    const d = milestoneDrops('2026-03', 760, [250, 500, 750], 1000, '2026-03-20')
    expect(d.map((x) => x.coins)).toEqual([20, 40, 60])
    expect(d.every((x) => !x.chest)).toBe(true)
    const all = milestoneDrops('2026-03', 1000, [250, 500, 750], 1000, '2026-03-28')
    expect(all.at(-1)!.coins).toBe(150)
    expect(milestoneDrops('2026-03', 1000, [], 0, '2026-03-28')).toEqual([])
  })
  it('suman a la billetera cuando están guardadas, y un cofre viejo de meta sigue siendo un cofre', () => {
    const extra = milestoneDrops('2026-03', 300, [250], 1000, '2026-03-20')
    const base = summarize([], EMPTY_LOOT, '2026-03-20').wallet.coins
    expect(summarize([], { ...EMPTY_LOOT, extra }, '2026-03-20').wallet.coins).toBe(base + 20)
    const oldChest = [{ id: 'm:2026-02:0', tier: 'raro' as const, date: '2026-02-10', source: 'meta' as const, chest: true, coins: 0, crit: false }]
    expect(summarize([], { ...EMPTY_LOOT, extra: oldChest }, '2026-03-20').pending.map((d) => d.id)).toEqual(['m:2026-02:0'])
  })
})

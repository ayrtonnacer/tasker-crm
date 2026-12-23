import { describe, expect, it } from 'vitest'
import type { Payment, PlanItem, Signal, Task } from '../game'
import { EMPTY_LOOT, GEM_RULES, MAX_PROTECTORS, PROTECTOR_COST, TASK_GEMS_PER_DAY, addDays, addReview, buyProtector, coinsOf, collectedDollars, gemBreakdown, levelFor, mergeLoot, migrateLoot, planDay, protectorsOwned, questStatus, questsFor, rng, settleDays, summarize, weekStart, type LootState } from '../loot'

const task = (id: number, over: Partial<Task> = {}): Task => ({
  id, name: 't', client: 'C', project: 'P', projectId: null, seconds: 1800, billable: false, rate: 0, amount: 0, currency: 'USD', color: '#000', tags: [], date: '2026-03-02', long: false, ...over,
})
const days = (n: number, from = '2026-03-01') => Array.from({ length: n }, (_, i) => task(i + 1, { date: addDays(from, i) }))
const pay = (over: Partial<Payment> = {}): Payment => ({ id: 'p', projectId: null, label: 'x', date: '2026-03-02', amount: 10, paid: true, ...over })
const started = (over: Partial<LootState> = {}): LootState => ({ ...EMPTY_LOOT, gemsFrom: '2026-03-01', since: '2026-03-01', settled: '2026-03-01', ...over })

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
    expect(summarize({ tasks: [t] }, EMPTY_LOOT, '2026-03-02').wallet.coins).toBe(0)
  })
  it('las monedas son lo cobrado: pagos marcados como cobrados, payouts incluidos; las tareas solas no suman', () => {
    const tasks = [task(1, { amount: 10.4 }), task(2, { amount: 5.4 })]
    expect(summarize({ tasks }, EMPTY_LOOT, '2026-03-02').wallet.coins).toBe(0)
    const pays = [pay({ amount: 12.5, kind: 'payout' }), pay({ amount: 4.2 }), pay({ amount: 100, paid: false })]
    expect(collectedDollars(pays)).toBe(16.7)
    expect(summarize({ tasks, payments: pays }, EMPTY_LOOT, '2026-03-02').wallet).toMatchObject({ coins: 16, dollars: 16.7 })
  })
  it('las monedas no se gastan: comprar un protector no las toca', () => {
    const data = { payments: [pay({ amount: 500 })] }
    const s = started({ bought: 1 })
    expect(summarize(data, s, '2026-03-02').wallet.coins).toBe(500)
  })
})

describe('gemas por registrar', () => {
  const run = (n: number, over: Partial<LootState>, seconds = 600) => gemBreakdown({ tasks: Array.from({ length: n }, () => ({ ...task(1), date: '2026-03-02', seconds })) }, started(over), '2026-03-02').tasks
  it('una por tarea, con tope por día: anotar diez no paga más que tres', () => {
    expect(run(1, { v4From: '2026-03-02' })).toBe(1)
    expect(run(10, { v4From: '2026-03-02' })).toBe(TASK_GEMS_PER_DAY)
  })
  it('un play sin querer no paga, ni los días de antes de la regla', () => {
    expect(run(3, { v4From: '2026-03-02' }, 20)).toBe(0)
    expect(run(3, {})).toBe(0)
    expect(run(3, { v4From: '2026-03-03' })).toBe(0)
  })
  it('la fecha de arranque se fija al abrir la app y al unir dispositivos vale la más vieja', () => {
    const a = planDay(started({ v2From: '2026-03-01', v3From: '2026-03-01' }), '2026-03-05', {})
    expect(a.v4From).toBe('2026-03-05')
    expect(mergeLoot(a, planDay(a, '2026-03-09', {})).v4From).toBe('2026-03-05')
    expect(migrateLoot(JSON.parse(JSON.stringify(a))).v4From).toBe('2026-03-05')
  })
})

describe('misiones del día', () => {
  it('son 3, distintas entre sí y siempre las mismas para el mismo día', () => {
    const a = questsFor('2026-03-02')
    expect(a).toHaveLength(3)
    expect(new Set(a.map((q) => q.id)).size).toBe(3)
    expect(questsFor('2026-03-02')).toEqual(a)
  })
  it('ninguna premia trabajar más horas: sólo hay una meta de horas, y es la tuya', () => {
    const ids = new Set<string>()
    for (let d = 0; d < 60; d++) questsFor(addDays('2026-01-01', d)).forEach((q) => ids.add(q.id))
    expect(ids.has('meta')).toBe(false) // sin meta de horas cargada no se sortea
    const withGoal = new Set<string>()
    for (let d = 0; d < 60; d++) questsFor(addDays('2026-01-01', d), { dailySeconds: 6 * 3600 }).forEach((q) => withGoal.add(q.id))
    expect(withGoal.has('meta')).toBe(true)
    expect([...withGoal].every((id) => ['memo', 'larga', 'backlog', 'meta', 'pago', 'radar'].includes(id))).toBe(true)
  })
  it('se cumplen solas con lo que registrás: tareas, pagos, backlog y radar', () => {
    const date = '2026-03-02'
    const data = {
      tasks: [task(1, { seconds: 4000, note: 'n', plan: true, date }), task(2, { seconds: 3600, ref: 'x', plan: true, date })],
      payments: [pay({ date })],
      signals: [{ id: 's', date, kind: 'oportunidad', title: 's' } as Signal],
      plan: [{ id: 'i', date: '', text: 'x', projectId: null, hours: 0, done: true, doneAt: date } as PlanItem],
      dailySeconds: 3600,
    }
    // Para que el test no dependa del sorteo, miramos cada tipo de misión posible en su día.
    const found = new Set<string>()
    for (let d = 0; d < 80; d++) {
      const day = addDays('2026-01-01', d)
      const shifted = { ...data, tasks: data.tasks.map((t) => ({ ...t, date: day })), payments: [pay({ date: day })], signals: [{ ...data.signals[0], date: day }], plan: [{ ...data.plan[0], doneAt: day }] }
      for (const q of questStatus(day, shifted)) { expect(q.done).toBe(true); found.add(q.id) }
    }
    expect(found).toEqual(new Set(['memo', 'larga', 'backlog', 'meta', 'pago', 'radar']))
  })
})

describe('nivel', () => {
  it('sube con los dólares ganados', () => {
    expect(levelFor(0).n).toBe(1)
    expect(levelFor(50).n).toBe(2)
    expect(levelFor(124).n).toBe(2)
    expect(levelFor(125)).toMatchObject({ n: 3, title: 'Novato', from: 125, to: 225, pct: 0 })
    expect(levelFor(350)).toMatchObject({ n: 5, title: 'Tasker' })
  })
})

describe('gemas', () => {
  it('antes de empezar a contar (sin gemsFrom) no pagan los datos viejos', () => {
    expect(gemBreakdown({ tasks: days(10) }, EMPTY_LOOT, '2026-03-10').balance).toBe(0)
  })
  it('un día con tareas da 1 gema, por más tareas que tenga', () => {
    const tasks = [task(1), task(2), task(3), task(4)]
    expect(gemBreakdown({ tasks }, started(), '2026-03-02')).toMatchObject({ days: 1 })
  })
  it('los días anteriores a gemsFrom no pagan', () => {
    const b = gemBreakdown({ tasks: days(5, '2026-02-20') }, started(), '2026-03-10')
    expect(b.days).toBe(0)
  })
  it('los pagos dan 1 gema cada uno, hasta 2 por día, y los pagos en 0 no cuentan', () => {
    const pays = [pay({ id: 'a' }), pay({ id: 'b' }), pay({ id: 'c' }), pay({ id: 'd', amount: 0 })]
    expect(gemBreakdown({ payments: pays }, started(), '2026-03-02').payments).toBe(2)
  })
  it('la revisión da 3 gemas y sólo una por semana', () => {
    const s = addReview(addReview(started(), '2026-03-01'), '2026-03-03') // domingo 1 y martes 3: semanas distintas (lunes 23/2 y lunes 2/3)
    expect(gemBreakdown({}, s, '2026-03-04').reviews).toBe(GEM_RULES.review * 2)
    const same = addReview(addReview(started(), '2026-03-02'), '2026-03-04') // misma semana
    expect(gemBreakdown({}, same, '2026-03-05').reviews).toBe(GEM_RULES.review)
  })
  it('los logros nuevos dan 5 gemas; los que ya tenías al empezar ("ya"), nada', () => {
    const s = started({ badges: { a: 'ya', b: '2026-03-02', c: '2026-03-03' } })
    expect(gemBreakdown({}, s, '2026-03-04').badges).toBe(GEM_RULES.badge * 2)
  })
  it('las misiones cumplidas dan 1 gema cada una, sin tener que reclamarlas', () => {
    const date = '2026-03-02'
    const tasks = [task(1, { seconds: 4000, note: 'n', ref: 'r', plan: true, date })]
    const done = questStatus(date, { tasks }).filter((q) => q.done).length
    expect(gemBreakdown({ tasks }, started(), date).quests).toBe(done * GEM_RULES.quest)
  })
  it('el saldo es lo ganado menos lo gastado en protectores, y no baja de 0', () => {
    const tasks = days(12)
    const earned = gemBreakdown({ tasks }, started(), '2026-03-12').earned
    expect(earned).toBeGreaterThanOrEqual(12)
    expect(gemBreakdown({ tasks }, started({ bought: 1 }), '2026-03-12').balance).toBe(Math.max(0, earned - PROTECTOR_COST))
    expect(gemBreakdown({}, started({ bought: 3 }), '2026-03-12').balance).toBe(0)
  })
  it('el saldo del sistema viejo pasa como base', () => {
    expect(gemBreakdown({}, started({ base: 3 }), '2026-03-02').balance).toBe(3)
  })
})

describe('protectores', () => {
  it('cuestan 10 gemas y se guardan hasta 2', () => {
    expect(buyProtector(started(), PROTECTOR_COST - 1)).toBeNull()
    const one = buyProtector(started(), PROTECTOR_COST)!
    expect(protectorsOwned(one)).toBe(1)
    const two = buyProtector(one, 50)!
    expect(protectorsOwned(two)).toBe(MAX_PROTECTORS)
    expect(buyProtector(two, 50)).toBeNull()
  })
  it('un día sin registrar gasta un protector; sin protectores, no se protege', () => {
    const tasks = days(5) // 1 al 5 de marzo
    const first = settleDays(tasks, EMPTY_LOOT, '2026-03-06')
    expect(first).toMatchObject({ since: '2026-03-06', settled: '2026-03-05', gemsFrom: '2026-03-06' })
    const none = settleDays(tasks, first, '2026-03-08') // faltaron el 6 y el 7, sin protectores
    expect(none.shields).toEqual([])
    const withOne = settleDays(tasks, { ...first, bought: 1 }, '2026-03-08')
    expect(withOne.shields).toEqual(['2026-03-06'])
    expect(protectorsOwned(withOne)).toBe(0)
    expect(settleDays(tasks, withOne, '2026-03-08')).toBe(withOne)
  })
  it('las gemas del sistema viejo pasan como saldo inicial y sus días protegidos no gastan protectores', () => {
    const old = migrateLoot({ shields: ['2026-03-04'], since: '2026-03-01', settled: '2026-03-05' })
    expect(old.legacy).toBe(1)
    const s = settleDays(days(10), old, '2026-03-12')
    expect(s.base).toBe(1) // 10 días con tareas → 2 gemas, 1 ya se gastó
    expect(protectorsOwned(s)).toBe(0)
    expect(protectorsOwned({ ...s, bought: 1 })).toBe(1)
  })
})

describe('guardado', () => {
  it('lee el formato viejo y descarta cofres, vidas, estrellas y premios', () => {
    const old = { opened: ['t:1'], claimed: ['2026-03-02:tareas'], rests: ['2026-03-03'], shields: ['2026-03-04'], extra: [{ id: 'm', tier: 'raro' }], since: '2026-03-01', settled: '2026-03-05' }
    expect(migrateLoot(old)).toEqual({ shields: ['2026-03-03', '2026-03-04'], bought: 0, legacy: 2, reviews: [], since: '2026-03-01', settled: '2026-03-05' })
    expect(migrateLoot(null)).toEqual(EMPTY_LOOT)
  })
  it('lo nuevo se lee tal cual', () => {
    const s: LootState = { shields: ['2026-03-04'], bought: 2, legacy: 0, reviews: ['2026-03-01'], since: '2026-03-01', gemsFrom: '2026-03-01', base: 2, badges: { a: 'ya' } }
    expect(migrateLoot(s)).toEqual(s)
  })
  it('al unir dos dispositivos nada se pierde', () => {
    const a: LootState = { shields: ['2026-03-01'], bought: 1, legacy: 0, reviews: ['2026-03-01'], gemsFrom: '2026-03-05', badges: { x: '2026-03-06' } }
    const b: LootState = { shields: ['2026-03-02'], bought: 2, legacy: 0, reviews: ['2026-03-08'], gemsFrom: '2026-03-01', base: 2, badges: { x: '2026-03-04', y: 'ya' } }
    expect(mergeLoot(a, b)).toEqual({ shields: ['2026-03-01', '2026-03-02'], bought: 2, legacy: 0, reviews: ['2026-03-01', '2026-03-08'], gemsFrom: '2026-03-01', base: 2, badges: { x: '2026-03-04', y: 'ya' } })
  })
  it('la semana empieza el lunes', () => {
    expect(weekStart('2026-03-01')).toBe('2026-02-23') // domingo
    expect(weekStart('2026-03-02')).toBe('2026-03-02') // lunes
  })
})

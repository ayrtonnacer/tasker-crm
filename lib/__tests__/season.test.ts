import { describe, expect, it } from 'vitest'
import { badgeStatus, unlockBadges } from '../badges'
import { DEFAULT_SETTINGS, type Goal, type Payment, type Project, type Task } from '../game'
import { EMPTY_LOOT, GEM_RULES, addDays, byDate, chestsToOpen, gemBreakdown, mergeLoot, migrateLoot, planDay, type LootState } from '../loot'
import { oficio } from '../oficio'
import { BET_PRIZE, BET_STAKE, REPAIR_COST, buyCosmetic, claimPick, comingBack, equipped, MONTH_GOAL_GEMS, MONTH_STEPS_GEMS, monthChests, needsProfileCheck, openChest, openMonthChest, pendingMonthChests, pendingPicks, placeBet, repairStreak, returnDays, toggleFreeWeek, weeklyStreak } from '../season'

let id = 0
const task = (date: string, over: Partial<Task> = {}): Task => ({ id: ++id, name: 't', client: 'C', project: 'P', projectId: null, seconds: 1800, billable: false, rate: 0, amount: 0, currency: 'USD', color: '#000', tags: [], date, long: false, ...over })
/** `n` días seguidos con un bloque de foco, desde un lunes. */
const week = (monday: string, n: number) => Array.from({ length: n }, (_, i) => task(addDays(monday, i)))
const state = (over: Partial<LootState> = {}): LootState => ({ ...EMPTY_LOOT, v2From: '2026-03-02', v3From: '2026-03-02', gemsFrom: '2026-03-02', ...over })
const days = (tasks: Task[], s = state()) => byDate({ tasks }, s)
const project = (history: Project['history'], over: Partial<Project> = {}): Project => ({ id: `p${++id}`, name: 'P', clientId: null, rate: 0, color: '#000', status: history?.at(-1)?.status, history, ...over })

describe('racha semanal', () => {
  const two = [...week('2026-03-02', 4), ...week('2026-03-09', 5)]
  it('cuenta semanas con al menos 4 días activos; la de ahora no corta', () => {
    expect(weeklyStreak(days(two), state(), '2026-03-17')).toMatchObject({ current: 2, best: 2, thisWeek: 0, repair: null })
  })
  it('una semana libre no suma ni corta', () => {
    const d = days([...two, ...week('2026-03-23', 4)])
    expect(weeklyStreak(d, state({ freeWeeks: ['2026-03-16'] }), '2026-03-30').current).toBe(3)
  })
  it('una semana floja se puede reparar de lunes a miércoles, con misión o con gemas', () => {
    const d = days(two)
    const broken = weeklyStreak(d, state(), '2026-03-23')
    expect(broken.repair).toMatchObject({ week: '2026-03-16', until: '2026-03-25', lost: 2 })
    expect(broken.current).toBe(2)
    expect(repairStreak(state(), broken, REPAIR_COST - 1)).toBeNull()
    expect(weeklyStreak(d, repairStreak(state(), broken, REPAIR_COST)!, '2026-03-23').current).toBe(3)
    const mission = byDate({ tasks: [...two, task('2026-03-23')], signals: [{ id: 's', date: '2026-03-23', kind: 'otro', title: 'x' }] })
    expect(weeklyStreak(mission, state(), '2026-03-24')).toMatchObject({ current: 3, repair: null })
    expect(weeklyStreak(d, state(), '2026-03-27').current).toBe(0)
  })
  it('las semanas libres se marcan antes', () => {
    expect(toggleFreeWeek(state(), '2026-03-02', '2026-03-06').freeWeeks).toBeUndefined()
    expect(toggleFreeWeek(state(), '2026-03-09', '2026-03-06').freeWeeks).toEqual(['2026-03-09'])
  })
})

describe('volver', () => {
  it('después de más de 3 días quietos te recibe y paga al hacer algo', () => {
    expect(comingBack(days([task('2026-03-02')]), '2026-03-06')).toBe(true)
    expect(comingBack(days([task('2026-03-06')]), '2026-03-09')).toBe(false) // fin de semana
    const tasks = [task('2026-03-02'), task('2026-03-09')]
    expect(returnDays(days(tasks), '2026-03-02', '2026-03-09')).toEqual(['2026-03-09'])
    expect(gemBreakdown({ tasks }, state(), '2026-03-09').returns).toBe(3)
    expect(oficio({ tasks }, state(), DEFAULT_SETTINGS, '2026-03-09').today.find((l) => l.id === 'regreso')?.xp).toBe(10)
  })
  it('antes de la temporada no paga nada', () => {
    const tasks = [task('2026-02-01'), task('2026-02-20')]
    expect(gemBreakdown({ tasks }, state(), '2026-03-02').returns).toBe(0)
  })
})

describe('cofre de la semana', () => {
  it('se sabe lo que trae, se abre desde el domingo y una sola vez', () => {
    const data = { tasks: week('2026-03-02', 4) }
    const s = state()
    expect(chestsToOpen(data, s, '2026-03-07')).toEqual([])
    const [chest] = chestsToOpen(data, s, '2026-03-08')
    expect(chest).toMatchObject({ week: '2026-03-02', active: true })
    expect(chest.gems).toBeGreaterThanOrEqual(5)
    const opened = openChest(s, chest)
    expect(openChest(opened, chest)).toBe(opened)
    expect(chestsToOpen(data, opened, '2026-03-08')).toEqual([])
    expect(gemBreakdown(data, opened, '2026-03-08').chests).toBe(chest.gems)
  })
})

describe('cofres del mes', () => {
  const goal: Goal = { baseline: 0, pct: 0, months: 3, start: '2026-03', milestones: [], actions: [], fixed: 1000 }
  const pay = (amount: number, date = '2026-03-03', paid = true): Payment => ({ id: `x${date}${amount}`, projectId: null, label: 'x', amount, date, paid })
  const s4 = state({ v4From: '2026-03-02' })
  it('uno por micro objetivo y otro en la meta; sólo los abre lo cobrado', () => {
    const list = monthChests(s4, goal, [pay(500), pay(5000, '2026-03-04', false)], '2026-03')
    expect(list.map((c) => [c.value, c.done, c.ready, c.gems])).toEqual([[250, true, true, 15], [500, true, true, 15], [750, false, false, 15], [1000, false, false, MONTH_GOAL_GEMS]])
    expect(monthChests(s4, null, [pay(500)], '2026-03')).toEqual([])
  })
  it('se abre una vez, no vence y se guarda lo que trajo', () => {
    const paid = [pay(300)]
    const [chest] = pendingMonthChests(s4, goal, paid, '2026-05-10')
    const opened = openMonthChest(s4, chest)
    expect(gemBreakdown({}, opened, '2026-05-10').chests).toBe(15)
    expect(openMonthChest(opened, chest)).toBe(opened)
    expect(pendingMonthChests(opened, goal, paid, '2026-05-10')).toEqual([])
    const synced = mergeLoot(migrateLoot(JSON.parse(JSON.stringify(opened))), s4)
    expect(synced.monthChests).toEqual({ '2026-03:1': 15 })
    // Cambiar los micro objetivos después no lo vuelve a cerrar ni cambia lo que trajo.
    expect(monthChests(opened, { ...goal, milestones: [100, 200, 300, 400, 500] }, paid, '2026-03')[0]).toMatchObject({ opened: true, ready: false, gems: 15 })
  })
  it('poner más micro objetivos no paga más', () => {
    const many = { ...goal, milestones: [100, 200, 300, 400, 500, 600, 700, 800, 900] }
    const total = monthChests(s4, many, [pay(950)], '2026-03').filter((c) => !c.goal).reduce((n, c) => n + c.gems, 0)
    expect(total).toBeLessThanOrEqual(MONTH_STEPS_GEMS)
  })
  it('los meses de antes de la regla no pagan', () => {
    expect(pendingMonthChests(state({ v4From: '2026-04-02' }), goal, [pay(900)], '2026-04-03')).toEqual([])
    expect(pendingMonthChests(state(), goal, [pay(900)], '2026-04-03')).toEqual([])
  })
})

describe('premios a elección del sistema anterior', () => {
  const goal: Goal = { baseline: 0, pct: 0, months: 3, start: '2026-03', milestones: [], actions: [], fixed: 1000 }
  const paid: Payment[] = [{ id: 'x', projectId: null, label: 'x', amount: 300, date: '2026-03-03', paid: true }]
  it('desde los cofres del mes no se suman nuevos, pero los ganados se pueden elegir', () => {
    const later = [...paid, { ...paid[0], id: 'y', amount: 700, date: '2026-03-20' }]
    expect(pendingPicks(state({ v4From: '2026-03-10' }), goal, later, '2026-05-02').map((p) => p.id)).toEqual(['camino:2026-03:10', 'camino:2026-03:25'])
  })
  it('cada nodo da un premio a elección, sin gastar gemas y una sola vez', () => {
    const picks = pendingPicks(state(), goal, paid, '2026-04-02')
    expect(picks.map((p) => p.id)).toEqual(['camino:2026-03:10', 'camino:2026-03:25'])
    const treat = { id: 't', name: 'Café', cost: 12 }
    const s = claimPick(state({ treats: [treat] }), picks[0], treat, '2026-04-02')!
    expect(claimPick(s, picks[0], treat, '2026-04-02')).toBeNull()
    expect(claimPick(s, picks[1] ?? picks[0], { ...treat, cost: 500 }, '2026-04-02')).toBeNull()
    expect(migrateLoot(JSON.parse(JSON.stringify(s))).redeemed).toEqual(s.redeemed)
    expect(gemBreakdown({}, s, '2026-04-02').spent).toBe(0)
    // Lo elegido cuando había pase del mes se sigue leyendo.
    const old = [{ id: 'pase:2026-03:5', name: 'Café', cost: 0, date: '2026-03-20' }]
    expect(migrateLoot({ redeemed: old }).redeemed).toEqual(old)
  })
})

describe('apuesta y cosméticos', () => {
  it('se apuesta lunes o martes, se paga al cumplir', () => {
    const none = days([])
    expect(placeBet(state(), none, 'activa', 4, '2026-03-04', 50)).toBeNull()
    const s = placeBet(state(), none, 'activa', 4, '2026-03-02', 50)!
    expect(s.bets).toEqual([{ week: '2026-03-02', kind: 'activa', target: 4 }])
    expect(gemBreakdown({ tasks: week('2026-03-02', 3) }, s, '2026-03-04')).toMatchObject({ bets: 0, spent: BET_STAKE })
    expect(gemBreakdown({ tasks: week('2026-03-02', 4) }, s, '2026-03-05').bets).toBe(BET_PRIZE)
  })
  it('un cosmético se compra una vez y queda puesto', () => {
    const s = buyCosmetic(state(), 'accent:celeste', 40, '2026-03-02T10:00:00Z')!
    expect(equipped(s, 'accent')?.label).toBe('Color celeste')
    expect(buyCosmetic(s, 'accent:celeste', 100, 'x')).toBeNull()
    expect(gemBreakdown({}, s, '2026-03-02').spent).toBe(40)
  })
})

describe('postulaciones sin respuesta', () => {
  it('avisa a las 10 en 14 días, hasta que revisás el perfil', () => {
    const projects = Array.from({ length: 10 }, () => project([{ status: 'postulado', date: '2026-03-05' }]))
    expect(needsProfileCheck(state(), projects, [], '2026-03-10')).toBe(10)
    expect(needsProfileCheck(state(), projects.slice(1), [], '2026-03-10')).toBe(0)
    expect(needsProfileCheck(state({ profileChecks: ['2026-03-09'] }), projects, [], '2026-03-10')).toBe(0)
  })
})

describe('guardado', () => {
  it('lo nuevo se lee, se une entre dispositivos y lo viejo sigue andando', () => {
    const a = state({ chests: { '2026-03-02': 5 }, owned: ['sound:arcade'], equipped: { sound: 'sound:arcade' }, equippedAt: '2', weekDays: 3, weekDaysAt: '1', bets: [{ week: '2026-03-02', kind: 'activa', target: 4 }] })
    expect(migrateLoot(JSON.parse(JSON.stringify(a)))).toMatchObject(a)
    const merged = mergeLoot(a, state({ freeWeeks: ['2026-03-09'], weekDays: 5, weekDaysAt: '3' }))
    expect(merged).toMatchObject({ weekDays: 5, freeWeeks: ['2026-03-09'], owned: ['sound:arcade'], chests: { '2026-03-02': 5 }, equipped: { sound: 'sound:arcade' } })
    expect(mergeLoot(merged, a)).toEqual(mergeLoot(a, merged))
    expect(planDay(migrateLoot({ v2From: '2026-03-02' }), '2026-03-05', {}).v3From).toBe('2026-03-05')
  })
  it('los logros agregados que ya tenías no pagan gemas', () => {
    const payments: Payment[] = [{ id: 'x', projectId: null, label: 'x', amount: 12000, date: '2026-03-03', paid: true }]
    const list = badgeStatus({ tasks: [], payments, projects: [], clients: [], settings: DEFAULT_SETTINGS, goal: null, reviews: [], bestStreak: 0, today: '2026-03-10' })
    const old = state({ badges: { 'primer-cobro': 'ya' } })
    const { state: s, fresh } = unlockBadges(list, old, '2026-03-10')
    expect(s.badges!['cobrado-10000']).toBe('ya')
    expect(fresh.map((b) => b.id)).not.toContain('cobrado-10000')
    const later = unlockBadges(list, { ...s, badges: { 'primer-cobro': 'ya' } }, '2026-03-11')
    expect(later.fresh.map((b) => b.id)).toContain('cobrado-10000')
    expect(gemBreakdown({}, state({ badges: { 'cobrado-10000': '2026-03-11' } }), '2026-03-11').badges).toBe(GEM_RULES.majorBadge)
  })
})

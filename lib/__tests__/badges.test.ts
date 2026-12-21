import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type Goal, type Payment, type Project, type Task } from '../game'
import { EMPTY_LOOT } from '../loot'
import { badgeStatus, goalMonthsRun, healthyWeeks, platformsInOneMonth, reviewRun, unlockBadges, unlockedIds, type BadgeInput } from '../badges'

const task = (id: number, date: string, seconds = 3600): Task => ({ id, name: 't', client: 'C', project: 'P', projectId: null, seconds, billable: false, rate: 0, amount: 0, currency: 'USD', color: '#000', tags: [], date, long: false })
const pay = (over: Partial<Payment> = {}): Payment => ({ id: 'p', projectId: null, label: 'x', date: '2026-03-02', amount: 10, paid: true, ...over })
const project = (over: Partial<Project> = {}): Project => ({ id: 'pr', name: 'P', clientId: 'c1', rate: 20, color: '#000', ...over })
const input = (over: Partial<BadgeInput> = {}): BadgeInput => ({ tasks: [], payments: [], projects: [], clients: [], settings: DEFAULT_SETTINGS, goal: null, reviews: [], bestStreak: 0, today: '2026-03-20', ...over })
const get = (list: ReturnType<typeof badgeStatus>, id: string) => list.find((b) => b.id === id)!

describe('logros de plata', () => {
  it('el primer cobro y los hitos de dólares cobrados (sólo lo cobrado)', () => {
    const none = badgeStatus(input({ payments: [pay({ paid: false, amount: 5000 })] }))
    expect(get(none, 'primer-cobro').done).toBe(false)
    expect(get(none, 'cobrado-100').now).toBe(0)
    const some = badgeStatus(input({ payments: [pay({ amount: 150 })] }))
    expect(get(some, 'primer-cobro').done).toBe(true)
    expect(get(some, 'cobrado-100').done).toBe(true)
    expect(get(some, 'cobrado-1000')).toMatchObject({ done: false, now: 150, goal: 1000 })
  })
  it('la meta del mes y las metas seguidas', () => {
    const goal: Goal = { baseline: 0, pct: 0, months: 1, start: '2026-01', milestones: [], actions: [], fixed: 100 }
    const pays = [pay({ date: '2026-01-10', amount: 120 }), pay({ date: '2026-02-10', amount: 100 }), pay({ date: '2026-03-10', amount: 100 })]
    expect(goalMonthsRun(goal, pays, '2026-03-20')).toEqual({ hits: 3, best: 3 })
    expect(goalMonthsRun(goal, [pays[0], pays[2]], '2026-03-20')).toEqual({ hits: 2, best: 1 })
    expect(goalMonthsRun(null, pays, '2026-03-20')).toEqual({ hits: 0, best: 0 })
    // el mes en curso sin cumplir todavía no corta la racha
    expect(goalMonthsRun(goal, pays.slice(0, 2), '2026-03-20')).toEqual({ hits: 2, best: 2 })
  })
})

describe('no depender de una plataforma', () => {
  it('cuenta las plataformas con cobros en el mismo mes', () => {
    const projects = [project({ id: 'a', clientId: 'c1' }), project({ id: 'b', clientId: 'c2' })]
    const pays = [pay({ projectId: 'a', date: '2026-03-01' }), pay({ projectId: 'b', date: '2026-03-05' }), pay({ clientId: 'c3', date: '2026-02-01', kind: 'payout' }), pay({ projectId: 'a', date: '2026-04-01', paid: false })]
    expect(platformsInOneMonth(pays, projects)).toBe(2)
    const list = badgeStatus(input({ payments: pays, projects }))
    expect(get(list, 'plataformas-2').done).toBe(true)
    expect(get(list, 'plataformas-3')).toMatchObject({ done: false, now: 2 })
  })
  it('postulación y examen aprobado salen del historial de etapas', () => {
    const applied = project({ status: 'postulado', history: [{ status: 'postulado', date: '2026-03-01' }] })
    expect(get(badgeStatus(input({ projects: [applied] })), 'postulacion').done).toBe(true)
    expect(get(badgeStatus(input({ projects: [applied] })), 'examen').done).toBe(false)
    const passed = project({ status: 'activo', history: [{ status: 'postulado', date: '2026-03-01' }, { status: 'examen', date: '2026-03-03' }, { status: 'activo', date: '2026-03-09' }] })
    expect(get(badgeStatus(input({ projects: [passed] })), 'examen').done).toBe(true)
    const failed = project({ status: 'rechazado', history: [{ status: 'examen', date: '2026-03-03' }, { status: 'rechazado', date: '2026-03-05' }] })
    expect(get(badgeStatus(input({ projects: [failed] })), 'examen').done).toBe(false)
  })
})

describe('constancia y cuidarte', () => {
  it('rachas con protectores', () => {
    const list = badgeStatus(input({ bestStreak: 31 }))
    expect(get(list, 'racha-7').done && get(list, 'racha-30').done).toBe(true)
    expect(get(list, 'racha-100')).toMatchObject({ done: false, now: 31 })
  })
  it('revisiones seguidas: semanas consecutivas', () => {
    expect(reviewRun(['2026-03-01', '2026-03-08', '2026-03-15', '2026-03-22'])).toBe(4)
    expect(reviewRun(['2026-03-01', '2026-03-15'])).toBe(1)
    expect(reviewRun(['2026-03-02', '2026-03-04'])).toBe(1) // misma semana
    expect(reviewRun([])).toBe(0)
  })
  it('semana sana: llegar a tus horas sin pasar el techo, en una semana ya terminada', () => {
    const settings = { ...DEFAULT_SETTINGS, weeklyHours: 10, maxWeeklyHours: 12 }
    const week = (d: string, h: number) => [task(1, d, h * 3600)]
    expect(healthyWeeks(week('2026-03-04', 11), settings, '2026-03-20')).toBe(1)
    expect(healthyWeeks(week('2026-03-04', 13), settings, '2026-03-20')).toBe(0) // se pasó del techo
    expect(healthyWeeks(week('2026-03-04', 8), settings, '2026-03-20')).toBe(0) // no llegó
    expect(healthyWeeks(week('2026-03-18', 11), settings, '2026-03-20')).toBe(0) // la semana en curso no cuenta
    expect(healthyWeeks(week('2026-03-04', 11), { ...settings, maxWeeklyHours: 0 }, '2026-03-20')).toBe(0) // sin techo cargado
  })
})

describe('crecer', () => {
  it('la tarifa efectiva sube respecto de los 90 días anteriores', () => {
    const projects = [project({ id: 'a' })]
    const t = (id: number, date: string, amount: number): Task => ({ ...task(id, date, 3600), projectId: 'a', amount })
    const up = badgeStatus(input({ projects, tasks: [t(1, '2025-11-01', 10), t(2, '2026-03-15', 30)] }))
    expect(get(up, 'tarifa-sube').done).toBe(true)
    const down = badgeStatus(input({ projects, tasks: [t(1, '2025-11-01', 30), t(2, '2026-03-15', 10)] }))
    expect(get(down, 'tarifa-sube').done).toBe(false)
  })
})

describe('desbloquear', () => {
  const list = badgeStatus(input({ payments: [pay({ amount: 150 })] }))
  it('la primera vez los que ya tenías quedan como "ya" (no pagan gemas) y no se festejan', () => {
    const { state, fresh } = unlockBadges(list, EMPTY_LOOT, '2026-03-20')
    expect(fresh).toEqual([])
    expect(state.badges).toMatchObject({ 'primer-cobro': 'ya', 'cobrado-100': 'ya' })
  })
  it('después, cada logro nuevo guarda su fecha y se festeja una sola vez', () => {
    const first = unlockBadges([], EMPTY_LOOT, '2026-03-01').state // ya se miró: sin logros
    expect(first.badges).toEqual({})
    const a = unlockBadges(list, first, '2026-03-20')
    expect(a.fresh.map((b) => b.id)).toEqual(['primer-cobro', 'cobrado-100'])
    expect(a.state.badges).toEqual({ 'primer-cobro': '2026-03-20', 'cobrado-100': '2026-03-20' })
    const b = unlockBadges(list, a.state, '2026-03-21')
    expect(b.state).toBe(a.state)
    expect(b.fresh).toEqual([])
  })
  it('un logro festejado sigue en color aunque el dato cambie', () => {
    const ids = unlockedIds(badgeStatus(input()), { ...EMPTY_LOOT, badges: { 'tarifa-sube': '2026-03-01' } })
    expect(ids.has('tarifa-sube')).toBe(true)
  })
})

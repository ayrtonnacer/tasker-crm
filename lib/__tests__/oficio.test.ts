import { describe, expect, it } from 'vitest'
import { withClientStatus, type Client, type Contact, type Payment, type PlanItem, type Project, type Task } from '../game'
import { EMPTY_LOOT, GEM_RULES, activeTreats, addDays, addStart, addTreat, gemBreakdown, mergeLoot, metQuests, migrateLoot, planDay, planQuests, questStatus, redeemTreat, removeTreat, swapQuest, type LootState } from '../loot'
import { leversOf, oficio, rankFor, xpByDay } from '../oficio'
import { applicationDates, examDates } from '../pipeline'
import { checkContact } from '../radar'
import { onTheWay } from '../stack'

const D = '2026-03-04' // miércoles
const task = (id: number, over: Partial<Task> = {}): Task => ({ id, name: 't', client: 'C', project: 'P', projectId: null, seconds: 600, billable: false, rate: 0, amount: 0, currency: 'USD', color: '#000', tags: [], date: D, long: false, ...over })
const pay = (over: Partial<Payment> = {}): Payment => ({ id: 'p', projectId: null, label: 'x', date: D, amount: 10, paid: true, ...over })
const project = (over: Partial<Project> = {}): Project => ({ id: 'pr', name: 'P', clientId: 'c1', rate: 20, color: '#000', ...over })
const client = (over: Partial<Client> = {}): Client => ({ id: 'c1', name: 'C', color: '#000', ...over })
const applied = (id: string, date = D) => project({ id, clientId: null, status: 'postulado', history: [{ status: 'postulado', date }] })
const v2 = (over: Partial<LootState> = {}): LootState => ({ ...EMPTY_LOOT, gemsFrom: '2026-03-01', since: '2026-03-01', settled: '2026-03-03', v2From: '2026-03-01', ...over })
const noCap = { maxWeeklyHours: 0 }
const xpOf = (data: Parameters<typeof xpByDay>[0], state = v2(), settings = noCap, date = D) => Object.fromEntries((xpByDay(data, state, settings, date, date).get(date) ?? []).map((l) => [l.id, l.xp]))

describe('postulaciones y exámenes con fecha', () => {
  it('una por proyecto y una por plataforma, sin contar dos veces la misma del mismo día', () => {
    const projects = [project({ history: [{ status: 'postulado', date: D }, { status: 'examen', date: '2026-03-06' }] }), project({ id: 'x', history: [{ status: 'activo', date: D }] })]
    const same = client({ history: [{ status: 'vista', date: '2026-03-01' }, { status: 'aplicado', date: D }] })
    const other = client({ id: 'c2', history: [{ status: 'aplicado', date: '2026-03-02' }] })
    expect(applicationDates(projects, [same, other])).toEqual(['2026-03-02', D])
  })
  it('una plataforma vieja, sin historial, que avanza de etapa no cuenta como postulación nueva', () => {
    expect(applicationDates([], [withClientStatus(client({ status: 'aplicado' }), 'evaluacion', D)])).toEqual([])
    expect(applicationDates([], [withClientStatus(client({ status: 'vista' }), 'aplicado', D)])).toEqual([D])
  })
  it('examen rendido y aprobado', () => {
    const ok = project({ history: [{ status: 'examen', date: '2026-03-01' }, { status: 'espera', date: '2026-03-02' }, { status: 'activo', date: '2026-03-05' }] })
    const no = project({ history: [{ status: 'examen', date: '2026-03-01' }, { status: 'rechazado', date: '2026-03-03' }] })
    const pending = project({ history: [{ status: 'examen', date: '2026-03-01' }] })
    expect(examDates([ok, no, pending])).toEqual({ done: ['2026-03-02', '2026-03-03'], passed: ['2026-03-05'] })
  })
  it('revisar de nuevo a alguien no borra el seguimiento viejo', () => {
    const c: Contact = { id: 'a', name: 'Ana', checkedAt: '2026-03-02' }
    const again = checkContact(c, D)
    expect(again).toMatchObject({ checkedAt: D, checks: ['2026-03-02', D] })
    expect(xpOf({ contacts: [again] }, v2(), noCap, '2026-03-02').seguimiento).toBe(10)
  })
})

describe('XP de oficio', () => {
  it('las postulaciones pagan menos desde la sexta y valen doble si conseguir trabajo es la restricción', () => {
    const projects = Array.from({ length: 7 }, (_, i) => applied(`p${i}`))
    expect(xpOf({ projects }).postulacion).toBe(120)
    expect(xpOf({ projects }, v2({ days: { [D]: { stage: 'trabajo', quests: ['memo:1'] } } })).postulacion).toBe(240)
    expect(xpOf({ projects }, v2({ days: { [D]: { stage: 'cobro', quests: ['memo:1'] } } })).postulacion).toBe(120)
  })
  it('las tareas sueltas rinden cada vez menos', () => {
    const tasks = Array.from({ length: 14 }, (_, i) => task(i + 1))
    expect(xpOf({ tasks }).tarea).toBe(5 * 3 + 5)
  })
  it('pasarse de las horas del día, del techo de la semana o trabajar de madrugada no suma', () => {
    const long = (id: number, h: number, start: string, date = D) => task(id, { seconds: h * 3600, start, date })
    const tasks = [long(1, 6, '08:00'), long(2, 2, '14:00'), long(3, 1, '17:00')]
    expect(xpOf({ tasks }).foco).toBe(15)
    expect(xpOf({ tasks, dailySeconds: 6 * 3600 }).foco).toBe(10) // a las 8 h ya se pasó del tope
    expect(xpOf({ tasks: [long(9, 10, '08:00', '2026-03-02'), ...tasks] }, v2(), { maxWeeklyHours: 10 }).foco).toBeUndefined()
    expect(xpOf({ tasks: [long(1, 1, '02:00')] }).foco).toBeUndefined()
  })
  it('subir la tarifa cuenta sólo si supera la más alta que tuvo', () => {
    const rateChanges = [{ from: 20, to: 10, date: '2026-03-02' }, { from: 10, to: 20, date: '2026-03-03' }, { from: 20, to: 25, date: D }]
    const data = { projects: [project({ rateChanges })] }
    expect(xpOf(data, v2(), noCap, '2026-03-03').tarifa).toBeUndefined()
    expect(xpOf(data).tarifa).toBe(150)
  })
  it('cobrar suma poco y sólo lo cobrado; el primer cobro de una plataforma se nota', () => {
    expect(xpOf({ payments: [pay({ amount: 95, clientId: 'c1' }), pay({ id: 'q', amount: 900, paid: false })] })).toEqual({ nueva: 100, pago: 20, cobrado: 9 })
  })
  it('arrancar algo que te cuesta, y la revisión una vez por semana', () => {
    expect(xpOf({}, addStart(v2(), D, true)).arranque).toBe(15)
    expect(xpOf({}, addStart(v2(), D, false)).arranque).toBeUndefined()
    const s = v2({ reviews: ['2026-03-03', D] })
    expect(xpOf({}, s, noCap, '2026-03-03').revision).toBe(25)
    expect(xpOf({}, s).revision).toBeUndefined()
  })
  it('el rango vuelve a empezar cada mes y tiene final', () => {
    const projects = [applied('a', '2026-02-27'), applied('b', '2026-03-02'), applied('c')]
    expect(oficio({ projects }, v2(), noCap, D)).toMatchObject({ todayXp: 20, rank: { xp: 40, n: 1 } })
    expect(rankFor(50)).toMatchObject({ n: 2, into: 0 })
    expect(rankFor(5000)).toMatchObject({ n: 20, full: true, pct: 100 })
  })
  it('las palancas de los últimos 7 días', () => {
    const data = { projects: [applied('a', '2026-02-25'), applied('b', '2026-02-26'), applied('c')] }
    expect(leversOf(data, D)).toEqual({ applied: 2, exams: 0, follow: 0 })
  })
})

describe('misiones por restricción', () => {
  const ids = (q: string[]) => q.map((x) => x.split(':')[0])
  it('la primera ataca la restricción, la segunda es arrancar y no se repiten', () => {
    expect(ids(planQuests(D, { stage: 'trabajo' }).quests).slice(0, 2)).toEqual(['postular', 'arranque'])
    expect(ids(planQuests(D, { stage: 'cobro' }).quests)[0]).toBe('cobro')
    expect(planQuests(D, { stage: 'tiempo', dailySeconds: 6 * 3600 }).quests[0]).toBe('meta:360')
    for (let i = 0; i < 60; i++) for (const stage of ['trabajo', 'tiempo', 'tarifa', 'cobro', 'cuidado', undefined] as const) {
      const q = ids(planQuests(addDays(D, i), { stage, hasExam: i % 2 === 0 }).quests)
      expect(new Set(q).size).toBe(3)
    }
  })
  it('se fijan una vez por día aunque la restricción cambie', () => {
    const a = planDay(EMPTY_LOOT, D, { stage: 'cobro' })
    expect(a.v2From).toBe(D)
    expect(planDay(a, D, { stage: 'trabajo' })).toBe(a)
  })
  it('se puede cambiar una sola por día, y nunca por una que ya cumpliste', () => {
    const a = planDay(EMPTY_LOOT, D, { stage: 'trabajo' })
    const avoid = metQuests(D, { contacts: [{ id: 'a', name: 'A', checkedAt: D }] }, a)
    expect(avoid).toEqual(['radar'])
    const b = swapQuest(a, D, 0, {}, avoid)!
    expect(ids(b.days![D].quests)).not.toContain('postular')
    expect(ids(b.days![D].quests)[0]).not.toBe('radar')
    expect(swapQuest(b, D, 1, {})).toBeNull()
  })
  it('arrancar cumple la misión en el momento; reclamar un pago del backlog también cuenta', () => {
    const a = planDay(EMPTY_LOOT, D, { stage: 'cobro' })
    expect(questStatus(D, {}, a).some((q) => q.done)).toBe(false)
    const plan: PlanItem[] = [{ id: 'i', date: '', text: 'Reclamar pagos atrasados', projectId: null, hours: 0, done: true, doneAt: D }]
    const q = questStatus(D, { plan }, addStart(a, D, false))
    expect(q[0]).toMatchObject({ id: 'cobro', done: true, focus: true })
    expect(q[1]).toMatchObject({ id: 'arranque', done: true })
  })
})

describe('gemas con las reglas nuevas', () => {
  it('las tres misiones dan el extra, y registrar tareas o pagos ya no paga solo', () => {
    const s = v2({ days: { [D]: { quests: ['postular:1', 'arranque:1', 'cobro:1'] } }, starts: { [D]: 'backlog' } })
    const data = { projects: [applied('a')], payments: [pay()], tasks: [task(1)] }
    expect(gemBreakdown(data, s, D)).toMatchObject({ days: 0, payments: 0, quests: 3, bonus: GEM_RULES.allQuests, earned: 5 })
  })
  it('actualizar la app no saca gemas ya ganadas, tampoco las de hoy', () => {
    const before: LootState = { ...EMPTY_LOOT, gemsFrom: '2026-03-01' }
    const data = { tasks: [task(1, { date: '2026-03-02', note: 'n', plan: true, seconds: 4000 }), task(2)], payments: [pay(), pay({ id: 'q' })] }
    const old = gemBreakdown(data, before, D).balance
    expect(old).toBeGreaterThanOrEqual(4)
    expect(gemBreakdown(data, planDay(before, D, { stage: 'trabajo' }), D).balance).toBeGreaterThanOrEqual(old)
  })
})

describe('antojos', () => {
  const s = addTreat(v2({ base: 20 }), '  Café  ', 12, 't1')
  it('se canjean con gemas y lo gastado no cambia si después lo borrás', () => {
    expect(activeTreats(s)).toEqual([{ id: 't1', name: 'Café', cost: 12 }])
    expect(redeemTreat(s, 't1', 11, D, 'r1')).toBeNull()
    const r = removeTreat(redeemTreat(s, 't1', 20, D, 'r1')!, 't1')
    expect(gemBreakdown({}, r, D).balance).toBe(8)
    expect(activeTreats(r)).toEqual([])
  })
  it('sin nombre o sin precio no se agrega', () => {
    expect(addTreat(s, ' ', 12, 'x')).toBe(s)
    expect(addTreat(s, 'x', 0, 'x')).toBe(s)
  })
  it('entre dispositivos: los canjes se suman una vez y lo borrado no vuelve', () => {
    const a = redeemTreat(s, 't1', 20, D, 'r1')!
    const b = removeTreat(a, 't1')
    for (const m of [mergeLoot(a, b), mergeLoot(b, a)]) {
      expect(activeTreats(m)).toEqual([])
      expect(m.redeemed).toHaveLength(1)
    }
  })
  it('todo lo nuevo se guarda y se lee igual, y lo roto se descarta', () => {
    const full = swapQuest(addStart(planDay(redeemTreat(s, 't1', 20, D, 'r1')!, D, { stage: 'trabajo' }), D, true), D, 0, {})!
    expect(migrateLoot(JSON.parse(JSON.stringify(full)))).toEqual(full)
    expect(migrateLoot({ days: { x: 3 }, treats: [{ id: 1 }], starts: { x: 'otro' }, redeemed: 'no' })).toMatchObject({ days: {}, treats: [], starts: {}, redeemed: [] })
  })
  it('el mismo día armado en dos dispositivos termina igual sin importar el orden', () => {
    const a = planDay(EMPTY_LOOT, D, {})
    const b = planDay(EMPTY_LOOT, D, { stage: 'cobro' })
    expect(mergeLoot(a, b).days).toEqual(mergeLoot(b, a).days)
    expect(mergeLoot(a, b).days![D].stage).toBe('cobro')
  })
})

describe('plata en camino', () => {
  const projects = [project()]
  const work = (id: number, date: string, amount: number) => task(id, { projectId: 'pr', date, amount })
  it('suma lo posterior al último pago por horas y los pagos pendientes, sin contar dos veces', () => {
    const tasks = [work(1, '2026-02-10', 100), work(2, '2026-02-20', 50), work(3, D, 30)]
    const paid = pay({ clientId: 'c1', kind: 'payout', date: '2026-02-15', amount: 100 })
    expect(onTheWay([client()], projects, tasks, [paid], D)).toEqual({ total: 80, atRisk: 0 })
    const pending = pay({ id: 'q', clientId: 'c1', kind: 'payout', date: '2026-02-25', amount: 48, paid: false })
    expect(onTheWay([client()], projects, tasks, [paid, pending], D)).toEqual({ total: 78, atRisk: 0 })
  })
  it('lo que espera hace más de 60 días está en riesgo; sin pagos cargados sólo mira los últimos 60', () => {
    const tasks = [work(1, '2025-12-01', 40), work(2, D, 30)]
    expect(onTheWay([client()], projects, tasks, [], D)).toEqual({ total: 30, atRisk: 0 })
    const paid = pay({ clientId: 'c1', kind: 'payout', date: '2025-11-20' })
    expect(onTheWay([client()], projects, tasks, [paid], D)).toEqual({ total: 70, atRisk: 40 })
  })
})

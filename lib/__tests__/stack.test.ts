import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, type Client, type Payment, type Project, type Task } from '../game'
import { incomeHealth } from '../health'
import { availability, emptyWeeks, lastWeekHours, overlaps, survival, todayOrder, toggleEmpty, trialStatus, unpaidWork, yearIncome } from '../stack'

const T = '2026-12-14'
const client = (id: string, extra: Partial<Client> = {}): Client => ({ id, name: id.toUpperCase(), color: '#000', status: 'activo', ...extra })
const project = (id: string, clientId: string, rate = 20, extra: Partial<Project> = {}): Project => ({ id, name: `proy ${id}`, clientId, rate, color: '#000', billing: 'hora', ...extra })
let n = 0
const task = (projectId: string, date: string, hours = 1, extra: Partial<Task> = {}): Task => ({ id: ++n, name: `t${n}`, client: 'X', project: '', projectId, seconds: hours * 3600, billable: true, rate: 20, amount: 20 * hours, currency: 'USD', color: '#000', tags: [], date, long: false, ...extra })
const pay = (extra: Partial<Payment>): Payment => ({ id: String(++n), projectId: null, label: 'p', amount: 100, date: T, paid: true, ...extra })
const health = (o: { clients?: Client[]; projects?: Project[]; tasks?: Task[]; payments?: Payment[]; settings?: Partial<typeof DEFAULT_SETTINGS> }) =>
  incomeHealth({ clients: o.clients ?? [], projects: o.projects ?? [], tasks: o.tasks ?? [], payments: o.payments ?? [], today: T, settings: { ...DEFAULT_SETTINGS, ...o.settings } })

describe('stack', () => {
  it('marca y desmarca el día sin tareas, y poda lo viejo', () => {
    const c = toggleEmpty(client('a', { emptyDays: ['2026-01-01', '2026-12-10'] }), T)
    expect(c.emptyDays).toEqual(['2026-12-10', T])
    expect(toggleEmpty(c, T).emptyDays).toEqual(['2026-12-10'])
  })

  it('por dónde empezar: la que mejor paga primero, las vacías de hoy al final', () => {
    const clients = [client('ancla', { role: 'ancla' }), client('earn', { role: 'earner' }), client('vacia', { emptyDays: [T] }), client('pausa', { status: 'pausado' })]
    const projects = [project('p1', 'ancla', 15), project('p2', 'earn', 65), project('p3', 'vacia', 90), project('p4', 'earn', 99, { status: 'terminado' })]
    const rows = todayOrder(clients, projects, [task('p2', T)], T)
    expect(rows.map((r) => r.client.id)).toEqual(['earn', 'ancla', 'vacia'])
    expect(rows[0]).toMatchObject({ rate: 65, workedToday: true, empty: false })
  })

  it('disponibilidad: días con tareas contra días que fuiste y no había', () => {
    const c = client('a', { emptyDays: ['2026-12-01', '2026-12-02', '2026-12-03'] })
    const ts = [task('p', '2026-12-03'), task('p', '2026-12-10'), task('p', '2026-12-10')]
    expect(availability(c, ts, T)).toEqual({ worked: 2, empty: 2, pct: 50 })
    expect(availability(client('b'), [], T).pct).toBeNull()
  })

  it('semanas sin tareas desde que estás en la plataforma', () => {
    expect(emptyWeeks([task('p', T), task('p', '2026-11-30')], '2026-11-20', T)).toEqual({ empty: 2, total: 4 })
  })

  it('horas superpuestas: sólo facturables con hora de inicio', () => {
    const ts = [
      task('a', T, 1, { start: '10:00' }),
      task('b', T, 1, { start: '10:30' }),
      task('c', T, 1, { start: '11:30' }),
      task('d', T, 1, { start: '10:15', billable: false }),
      task('e', '2026-12-13', 1),
    ]
    const o = overlaps(ts, '2026-11-15', T)
    // 10:00-11:00 y 10:30-11:30 se pisan; 11:30 arranca justo cuando termina la anterior; la no facturable no cuenta.
    expect(o).toHaveLength(1)
    expect(o[0]).toMatchObject({ date: T, minutes: 30 })
  })

  it('horas de la última semana', () => {
    expect(lastWeekHours([task('a', T, 2), task('a', '2026-12-08', 3), task('a', '2026-12-07', 9)], T)).toBe(5)
  })

  it('prueba de supervivencia', () => {
    const clients = [client('a'), client('b')]
    const projects = [project('pa', 'a'), project('pb', 'b')]
    const tasks = [task('pa', T, 30), task('pb', T, 15)] // 600 y 300 en 90 días
    expect(survival(clients, projects, tasks, [], T, 0)).toMatchObject({ monthlyRest: 100, covers: null })
    expect(survival(clients, projects, tasks, [], T, 150)?.covers).toBe(false)
    expect(survival(clients, projects, tasks, [], T, 80)?.covers).toBe(true)
  })

  it('fecha de salida: promedio semanal contra el objetivo', () => {
    const c = client('a', { since: '2026-11-16', trial: { until: '2026-12-13', minHours: 5 } })
    const t = trialStatus(c, [task('p', '2026-11-20', 8), task('p', '2026-12-01', 4)], T)
    expect(t).toMatchObject({ due: true, avg: 3, met: false })
    expect(trialStatus(client('b'), [], T)).toBeNull()
  })

  it('trabajo sin cobrar después del último pago', () => {
    const c = client('a')
    const projects = [project('p', 'a')]
    const ts = [task('p', '2026-11-01'), task('p', '2026-11-10'), task('p', '2026-11-20')]
    expect(unpaidWork(c, projects, ts, [], T)).toBeNull()
    const u = unpaidWork(c, projects, ts, [pay({ clientId: 'a', kind: 'payout', date: '2026-11-08', to: '2026-11-05' })], T)
    expect(u).toEqual({ amount: 40, since: '2026-11-10', days: 34 })
  })

  it('facturación de 12 meses: cobrado si hay pagos, si no estimado', () => {
    expect(yearIncome([task('p', T, 10)], [], T)).toEqual({ amount: 200, real: false })
    expect(yearIncome([task('p', T, 10)], [pay({ amount: 500 }), pay({ amount: 50, date: '2025-01-01' })], T)).toEqual({ amount: 500, real: true })
  })
})

describe('semáforo con el stack', () => {
  it('horas superpuestas ponen el semáforo en rojo', () => {
    const h = health({ clients: [client('a'), client('b')], projects: [project('pa', 'a'), project('pb', 'b')], tasks: [task('pa', T, 1, { start: '09:00' }), task('pb', T, 1, { start: '09:30' })] })
    expect(h.signals.find((s) => s.id === 'superpuestas')?.level).toBe('bad')
    expect(h.level).toBe('bad')
  })

  it('concentración: no avisa si con el resto cubrís los gastos fijos', () => {
    const o = { clients: [client('a'), client('b')], projects: [project('pa', 'a'), project('pb', 'b')], tasks: [task('pa', T, 40), task('pb', T, 10)] }
    expect(health(o).signals.some((s) => s.id === 'concentracion')).toBe(true)
    expect(health({ ...o, settings: { fixedCosts: 1000 } }).signals.find((s) => s.id === 'concentracion')?.detail).toContain('no llegás')
    expect(health({ ...o, settings: { fixedCosts: 50 } }).signals.some((s) => s.id === 'concentracion')).toBe(false)
  })

  it('techo de horas, tope anual y fecha de salida', () => {
    const o = { clients: [client('a', { since: '2026-11-01', trial: { until: '2026-12-10', minHours: 20 } })], projects: [project('pa', 'a')], tasks: [task('pa', T, 50)] }
    const ids = health({ ...o, settings: { maxWeeklyHours: 40, taxCap: 1000 } }).signals.map((s) => s.id)
    expect(ids).toContain('techo')
    expect(ids).toContain('tope')
    expect(ids).toContain('prueba-a')
    expect(health(o).signals.map((s) => s.id)).not.toContain('techo')
  })

  it('stack: falta Ancla sólo si ya usás roles; exclusividad con otras plataformas', () => {
    const clients = [client('a', { role: 'earner', others: 'limitado' }), client('b')]
    const projects = [project('pa', 'a'), project('pb', 'b')]
    const ids = health({ clients, projects, tasks: [task('pa', T), task('pb', T)] }).signals.map((s) => s.id)
    expect(ids).toContain('stack-ancla')
    expect(ids).not.toContain('stack-earner')
    expect(ids).toContain('exclusiva-a')
    expect(health({ clients: [client('x')], tasks: [] }).signals.map((s) => s.id)).not.toContain('stack-ancla')
  })
})

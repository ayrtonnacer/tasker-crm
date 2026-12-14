import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, withRate, withStatus, type Client, type Payment, type Project, type Task } from '../game'
import { incomeHealth } from '../health'
import { entrySeconds, followUpItem, funnel, addDays, daysInStage } from '../pipeline'

const T = '2026-12-14'
const client = (id: string, status: Client['status'] = 'activo', extra: Partial<Client> = {}): Client => ({ id, name: id.toUpperCase(), color: '#000', status, ...extra })
const project = (id: string, clientId: string | null, extra: Partial<Project> = {}): Project => ({ id, name: `proy ${id}`, clientId, rate: 20, color: '#000', billing: 'hora', ...extra })
const task = (n: number, projectId: string, date: string, hours = 1, amount = 20, clientName = ''): Task => ({ id: n, name: 't', client: clientName, project: '', projectId, seconds: hours * 3600, billable: true, rate: 20, amount, currency: 'USD', color: '#000', tags: [], date, long: false })
const pay = (id: string, extra: Partial<Payment> = {}): Payment => ({ id, projectId: null, label: 'p', amount: 100, date: T, paid: true, ...extra })
const health = (o: { clients?: Client[]; projects?: Project[]; tasks?: Task[]; payments?: Payment[]; settings?: Partial<typeof DEFAULT_SETTINGS> }) =>
  incomeHealth({ clients: o.clients ?? [], projects: o.projects ?? [], tasks: o.tasks ?? [], payments: o.payments ?? [], today: T, settings: { ...DEFAULT_SETTINGS, ...o.settings } })

describe('pipeline', () => {
  it('withStatus guarda el historial y no hace nada si no cambia', () => {
    const p = project('a', 'x')
    expect(withStatus(p, 'activo', T)).toBe(p)
    const q = withStatus(withStatus(p, 'postulado', '2026-12-01'), 'examen', '2026-12-03')
    expect(q.status).toBe('examen')
    expect(q.history).toEqual([{ status: 'postulado', date: '2026-12-01' }, { status: 'examen', date: '2026-12-03' }])
    expect(daysInStage(q, T)).toBe(11)
  })
  it('el recordatorio vence a los 5 días', () => {
    const i = followUpItem({ id: 'p', name: 'Meridial' }, 'Invisible', T, 'k')
    expect(i).toMatchObject({ text: 'Ver resultado: Meridial (Invisible)', due: '2026-12-19', projectId: 'p', done: false, date: '' })
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
  })
  it('embudo: postuladas, esperando, aceptadas, rechazadas y días de respuesta', () => {
    const ps = [
      { ...project('a', 'x'), status: 'activo' as const, history: [{ status: 'postulado' as const, date: '2026-11-01' }, { status: 'activo' as const, date: '2026-11-07' }] },
      { ...project('b', 'x'), status: 'rechazado' as const, history: [{ status: 'examen' as const, date: '2026-11-01' }, { status: 'rechazado' as const, date: '2026-11-03' }] },
      { ...project('c', 'x'), status: 'espera' as const, history: [{ status: 'espera' as const, date: '2026-12-01' }] },
      project('d', 'x'), // asignado directo: no es una postulación
    ]
    expect(funnel(ps)).toEqual({ applied: 3, waiting: 1, accepted: 1, rejected: 1, avgDays: 4 })
    expect(funnel([])).toEqual({ applied: 0, waiting: 0, accepted: 0, rejected: 0, avgDays: null })
  })
  it('costo de entrada: horas antes de pasar a activo', () => {
    const p = { ...project('a', 'x'), status: 'activo' as const, history: [{ status: 'examen' as const, date: '2026-11-01' }, { status: 'activo' as const, date: '2026-11-10' }] }
    const ts = [task(1, 'a', '2026-11-02', 2), task(2, 'a', '2026-11-12', 5)]
    expect(entrySeconds(p, ts)).toBe(2 * 3600)
    expect(entrySeconds(project('b', 'x'), [task(3, 'b', '2026-11-02', 4)])).toBe(0)
    expect(entrySeconds({ ...project('c', 'x'), status: 'rechazado' }, [task(4, 'c', '2026-11-02', 3)])).toBe(3 * 3600)
  })
})

describe('semáforo de ingresos', () => {
  it('sin datos no alerta', () => {
    expect(health({})).toMatchObject({ level: 'ok', signals: [] })
  })
  const three = [client('a'), client('b'), client('c')]
  const projs = [project('pa', 'a'), project('pb', 'b'), project('pc', 'c')]
  const busy = [task(1, 'pa', '2026-12-13'), task(2, 'pb', '2026-12-12'), task(3, 'pc', '2026-12-11')]

  it('tres plataformas con trabajo reciente: verde', () => {
    // horas bajas contra la meta no aplican con menos de dos semanas de historia
    const h = health({ clients: three, projects: projs, tasks: busy, settings: { weeklyHours: 0 } })
    expect(h.working).toBe(3)
    expect(h.signals.filter((s) => s.level !== 'info')).toEqual([])
    expect(h.level).toBe('ok')
  })
  it('ninguna plataforma con trabajo: rojo, y pide postulaciones si no hay nada en camino', () => {
    const h = health({ clients: [client('a')], projects: [project('pa', 'a')], tasks: [task(1, 'pa', '2026-11-01')], settings: { weeklyHours: 0 } })
    expect(h.level).toBe('bad')
    expect(h.signals.map((s) => s.id)).toContain('cuentas')
    expect(h.signals.map((s) => s.id)).toContain('pipeline')
  })
  it('siempre buscando: pide postulaciones hasta llegar al mínimo', () => {
    const one = health({ clients: [client('a'), client('b', 'aplicado')], projects: [project('pa', 'a')], tasks: [task(1, 'pa', '2026-11-01')], settings: { weeklyHours: 0 } })
    expect(one.signals.find((s) => s.id === 'pipeline')).toMatchObject({ level: 'warn', title: 'Tenés 1 postulación en curso y te conviene tener 3', todo: 'Postularme a 2 proyectos o plataformas esta semana' })
    const three3 = health({ clients: [client('a'), client('b', 'aplicado'), client('c', 'evaluacion'), client('d', 'onboarding')], projects: [project('pa', 'a')], tasks: [task(1, 'pa', '2026-11-01')], settings: { weeklyHours: 0 } })
    expect(three3.signals.map((s) => s.id)).not.toContain('pipeline')
    expect(health({ clients: [client('a')], projects: [project('pa', 'a')], tasks: [task(1, 'pa', '2026-11-01')], settings: { weeklyHours: 0, minProcesses: 0 } }).signals.map((s) => s.id)).not.toContain('pipeline')
  })
  it('con trabajo en 3 plataformas, faltar postulaciones es sólo sugerencia', () => {
    const h = health({ clients: three, projects: projs, tasks: busy, settings: { weeklyHours: 0 } })
    expect(h.signals.find((s) => s.id === 'pipeline')?.level).toBe('info')
  })
  it('baja de tarifa reciente avisa; una suba o una vieja no', () => {
    const down = withRate(project('pa', 'a', { rate: 20 }), 15, '2026-12-01')
    const h = health({ clients: [client('a')], projects: [down, withRate(project('pb', 'a'), 30, T), withRate(project('pc', 'a'), 10, '2026-09-01')], tasks: [], settings: { weeklyHours: 0 } })
    expect(h.signals.filter((s) => s.id.startsWith('baja-tarifa')).map((s) => s.title)).toEqual(['proy pa: la tarifa bajó de 20 a 15 US$/h'])
    expect(withRate(down, 15, T)).toBe(down)
  })
  it('examen pendiente hace una semana', () => {
    const p = withStatus(project('px', 'a'), 'examen', '2026-12-01')
    expect(health({ clients: [client('a')], projects: [p], tasks: [], settings: { weeklyHours: 0 } }).signals.find((s) => s.id === 'examen-px')).toMatchObject({ level: 'info', todo: 'Hacer el examen de proy px' })
  })
  it('radar: señales malas de una plataforma tuya y gente sin revisar', () => {
    const h = incomeHealth({ clients: [client('a')], projects: [], tasks: [], payments: [], today: T, settings: { ...DEFAULT_SETTINGS, weeklyHours: 0 },
      contacts: [{ id: 'c', name: 'Ana', checkedAt: '2026-10-01' }],
      radar: [{ id: '1', date: '2026-12-10', kind: 'tarifa', platform: 'A', title: 'x' }, { id: '2', date: '2026-12-11', kind: 'despidos', platform: 'a', title: 'y' }] })
    expect(h.signals.find((s) => s.id === 'radar-a')?.title).toBe('A: 2 señales malas en 30 días')
    expect(h.signals.find((s) => s.id === 'gente')?.level).toBe('info')
  })
  it('plataforma activa sin tareas hace 14 días sugiere pasarla a En pausa', () => {
    const h = health({ clients: [client('a')], projects: [project('pa', 'a')], tasks: [task(1, 'pa', '2026-11-20')], settings: { weeklyHours: 0 } })
    const s = h.signals.find((x) => x.id === 'sequia-a')
    expect(s?.title).toBe('A: 24 días sin tareas')
    expect(s?.fix).toEqual({ type: 'pause', clientId: 'a', label: 'Pasar a En pausa' })
  })
  it('plataforma en pausa con trabajo reciente sugiere reactivarla sin cambiar el semáforo', () => {
    const h = health({ clients: [...three.slice(1), client('a', 'pausado')], projects: projs, tasks: busy, settings: { weeklyHours: 0 } })
    expect(h.signals.find((x) => x.id === 'revive-a')?.level).toBe('info')
    expect(h.level).toBe('ok')
  })
  it('horas bajo la meta, con historia suficiente', () => {
    const ts = [task(1, 'pa', '2026-11-01', 1), task(2, 'pa', '2026-12-12', 10)]
    const h = health({ clients: three, projects: projs, tasks: [...ts, task(3, 'pb', '2026-12-13', 0.1), task(4, 'pc', '2026-12-13', 0.1)], settings: { weeklyHours: 30 } })
    const s = h.signals.find((x) => x.id === 'horas')
    expect(s?.level).toBe('bad') // ~5 h por semana contra 30
    expect(health({ clients: three, projects: projs, tasks: ts, settings: { weeklyHours: 0 } }).signals.map((x) => x.id)).not.toContain('horas')
  })
  it('tarifa efectiva bajo el piso, contando horas sin pago', () => {
    const p = { ...project('pa', 'a'), status: 'activo' as const, history: [{ status: 'examen' as const, date: '2026-11-01' }, { status: 'activo' as const, date: '2026-11-20' }] }
    const ts = [task(1, 'pa', '2026-11-05', 4, 0), task(2, 'pa', '2026-12-10', 4, 40)] // 40 US$ en 8 h = 5/h
    const h = health({ clients: [client('a')], projects: [p], tasks: ts, settings: { weeklyHours: 0, rateFloor: 15 } })
    const s = h.signals.find((x) => x.id === 'tarifa-a')
    expect(s?.title).toBe('A: te rinde 5 US$/h y tu piso es 15')
    expect(s?.detail).toContain('4 h fueron de exámenes')
    expect(health({ clients: [client('a')], projects: [p], tasks: ts, settings: { weeklyHours: 0, rateFloor: 0 } }).signals.map((x) => x.id)).not.toContain('tarifa-a')
  })
  it('concentración, postulaciones que esperan y pagos atrasados', () => {
    const waiting = { ...project('w', 'a'), status: 'espera' as const, history: [{ status: 'espera' as const, date: '2026-12-01' }] }
    const h = health({ clients: three, projects: [...projs, waiting], tasks: [task(1, 'pa', '2026-12-13', 1, 100), task(2, 'pb', '2026-12-12', 1, 5), task(3, 'pc', '2026-12-11', 1, 5)], payments: [pay('x', { paid: false, date: '2026-11-01', amount: 50 })], settings: { weeklyHours: 0 } })
    const ids = h.signals.map((s) => s.id)
    expect(ids).toContain('concentracion')
    expect(ids).toContain('espera-w')
    expect(h.signals.find((s) => s.id === 'pagos')?.title).toBe('1 pago sin cobrar hace más de 14 días')
    expect(h.level).toBe('warn')
    expect(h.headline).toBe('Conviene sumar postulaciones')
  })
})

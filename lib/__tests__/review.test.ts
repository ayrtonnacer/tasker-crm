import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, withStatus, type Client, type Project } from '../game'
import { incomeHealth } from '../health'
import { lastReviewDay, reviewDue, weeklyReview } from '../review'

// 2026-12-14 es lunes.
const T = '2026-12-14'
const client = (id: string, status: Client['status']): Client => ({ id, name: id.toUpperCase(), color: '#000', status })
const project = (id: string): Project => ({ id, name: id, clientId: null, rate: 0, color: '#000' })

describe('revisión semanal', () => {
  it('último día de revisión', () => {
    expect(lastReviewDay(T)).toBe('2026-12-13') // domingo
    expect(lastReviewDay(T, 1)).toBe(T) // lunes: hoy
    expect(lastReviewDay(T, 2)).toBe('2026-12-08') // martes anterior
  })
  it('vence si nunca revisaste o si pasó el día', () => {
    expect(reviewDue(null, T)).toBe(true)
    expect(reviewDue('2026-12-12', T)).toBe(true)
    expect(reviewDue('2026-12-13', T)).toBe(false)
    expect(reviewDue('2026-12-13', T, 1)).toBe(true)
  })
  it('arma los pasos con lo que pide atención', () => {
    const clients = [client('a', 'activo'), client('v', 'vista')]
    const projects = [withStatus(project('p'), 'espera', '2026-12-01')]
    const steps = weeklyReview({
      health: incomeHealth({ clients, projects, tasks: [], payments: [], today: T, settings: DEFAULT_SETTINGS }),
      clients, projects, today: T, settings: DEFAULT_SETTINGS,
      payments: [{ id: 'x', projectId: null, label: 'Outlier nov', amount: 120, date: '2026-12-01', paid: false }],
      plan: [{ id: '1', date: '', text: 'vencida', projectId: null, hours: 0, done: false, due: '2026-12-10' }, { id: '2', date: '', text: 'otra', projectId: null, hours: 0, done: false }],
      contacts: [{ id: 'c', name: 'Ana', platform: 'Mercor' }],
      signals: [{ id: 's', date: '2026-12-12', kind: 'oportunidad', platform: 'Handshake', title: 'x' }],
    })
    const by = Object.fromEntries(steps.map((s) => [s.id, s]))
    expect(steps.map((s) => s.id)).toEqual(['semaforo', 'gente', 'mercado', 'postulaciones', 'pagos', 'backlog'])
    expect(by.gente.items).toEqual(['Ana (Mercor)'])
    expect(by.mercado.items).toEqual(['Para mirar: Handshake', 'Para mirar: Mercor'])
    // "En vista" no cuenta como proceso abierto: 1 de 3.
    expect(by.postulaciones).toMatchObject({ count: 3, todo: 'Postularme a 2 proyectos o plataformas', items: ['p: 13 días en espera'] })
    expect(by.pagos.count).toBe(1)
    expect(by.backlog).toMatchObject({ count: 1, items: ['vencida'] })
    // Cada alerta del semáforo que sugiere algo se puede mandar al backlog desde la revisión.
    for (const [item, todo] of Object.entries(by.semaforo.todos ?? {})) {
      expect(by.semaforo.items).toContain(item)
      expect(todo.length).toBeGreaterThan(0)
    }
  })
})

describe('informe del sprint', () => {
  it('una línea por cosa, con su tarea; lo que está en orden va junto', async () => {
    const { reportItems } = await import('../review')
    const { alerts, calm } = reportItems([
      { id: 'semaforo', title: 'Semáforo', detail: 'x', count: 2, items: ['Horas bajas', 'Una sola plataforma'], todos: { 'Una sola plataforma': 'Postularme' }, go: 'semaforo' },
      { id: 'gente', title: 'Gente', detail: 'Ya revisaste a todos.', count: 0, go: 'radar' },
      { id: 'postulaciones', title: 'Postulaciones', detail: 'Tenés 0 procesos abiertos: te faltan 2. Seguí.', count: 2, items: [], todo: 'Postularme a 2', go: 'postulaciones' },
      { id: 'pagos', title: 'Pagos', detail: 'Confirmá.', count: 1, items: ['Outlier · US$ 120'], go: 'pagos' },
    ], ['Horas bajas'])
    expect(alerts.map((a) => [a.text, a.todo ?? null])).toEqual([
      ['Una sola plataforma', 'Postularme'],
      ['Tenés 0 procesos abiertos: te faltan 2.', 'Postularme a 2'],
      ['Outlier · US$ 120', null],
    ])
    expect(calm).toEqual(['Gente'])
  })
})

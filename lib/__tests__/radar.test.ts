import { describe, expect, it } from 'vitest'
import type { Client, Contact, Signal } from '../game'
import { parseBackup } from '../backup'
import { mergeConflict, parseFiles, serialize } from '../sync'
import { moveContact, platformKey, radarRanking, signalTodo, staleContacts, troubledPlatforms } from '../radar'

const T = '2026-12-14'
const contact = (id: string, extra: Partial<Contact> = {}): Contact => ({ id, name: id.toUpperCase(), ...extra })
const signal = (id: string, extra: Partial<Signal> = {}): Signal => ({ id, date: T, kind: 'oportunidad', title: id, ...extra })
const client = (id: string, name: string, status: Client['status']): Client => ({ id, name, color: '#000', status })

describe('radar', () => {
  it('normaliza nombres de plataforma', () => expect(platformKey('  Outlier   AI ')).toBe('outlier ai'))

  it('cambio de plataforma: historial y señal; misma plataforma sólo marca revisado', () => {
    const c = contact('ana', { platform: 'Scale', url: 'https://linkedin.com/in/ana' })
    const moved = moveContact(c, 'Mercor', T, 's1')
    expect(moved.contact).toMatchObject({ platform: 'Mercor', checkedAt: T, history: [{ platform: 'Mercor', date: T }] })
    expect(moved.signal).toMatchObject({ id: 's1', kind: 'gente', platform: 'Mercor', title: 'ANA pasó de Scale a Mercor', contactId: 'ana' })
    const same = moveContact(c, ' scale ', T, 's2')
    expect(same.signal).toBeNull()
    expect(same.contact.checkedAt).toBe(T)
    expect(moveContact(contact('b'), 'Mercor', T, 's3').signal?.title).toBe('B está en Mercor')
  })

  it('contactos para revisar: nunca o hace 30 días o más, los más viejos primero', () => {
    const list = [contact('a', { checkedAt: '2026-12-01' }), contact('b', { checkedAt: '2026-11-01' }), contact('c'), contact('d', { checkedAt: '2026-11-14' })]
    expect(staleContacts(list, T).map((c) => c.id)).toEqual(['c', 'b', 'd'])
  })

  it('ranking: primero lo que no probaste, por gente y señales recientes', () => {
    const clients = [client('o', 'Outlier', 'activo'), client('a', 'Alignerr', 'vista')]
    const contacts = [contact('x', { platform: 'mercor' }), contact('y', { platform: 'Mercor' }), contact('z', { platform: 'Outlier' })]
    const signals = [
      signal('s1', { platform: 'Alignerr', kind: 'despidos' }),
      signal('s2', { platform: 'Handshake' }),
      signal('s3', { platform: 'Mercor', kind: 'gente', contactId: 'x' }), // ya contado como contacto
      signal('s4', { platform: 'Handshake', date: '2026-10-01' }), // vieja: no suma
    ]
    const rows = radarRanking({ clients, contacts, signals, today: T })
    expect(rows.map((r) => [r.name, r.score, r.mine])).toEqual([['Mercor', 2, false], ['Handshake', 1, false], ['Alignerr', -1, false], ['Outlier', 1, true]])
    expect(rows[0].contacts).toHaveLength(2)
    expect(rows[1].last).toBe(T)
  })

  it('plataformas propias con señales malas', () => {
    const rows = radarRanking({ clients: [client('o', 'Outlier', 'activo')], contacts: [], signals: [signal('a', { platform: 'Outlier', kind: 'tarifa' }), signal('b', { platform: 'outlier', kind: 'pagos' })], today: T })
    expect(troubledPlatforms(rows).map((r) => r.name)).toEqual(['Outlier'])
  })

  it('señal al backlog', () => {
    expect(signalTodo(signal('s', { platform: 'Mercor', title: 'proyecto de finanzas', url: 'https://x' }), 'p').text).toBe('Mirar Mercor: proyecto de finanzas')
    expect(signalTodo(signal('s', { kind: 'pagos', platform: 'Outlier', title: 'atrasos' }), 'p')).toMatchObject({ text: 'Revisar señal de Outlier: atrasos', date: '', done: false })
  })
})

describe('radar en el repo y el backup', () => {
  const base = { tasks: [], clients: [], projects: [], payments: [], goal: null, plan: [], routines: [], wiki: [] }

  it('ida y vuelta por radar.md', () => {
    const d = { ...base, contacts: [contact('a', { platform: 'Mercor' })], signals: [signal('s', { platform: 'Mercor', url: 'https://x.com/<b>' })] }
    const files = serialize(d)
    expect(files['radar.md']).toContain('| A | Mercor |')
    const back = parseFiles(files).data
    expect(back.contacts).toEqual(d.contacts)
    expect(back.signals).toEqual(d.signals)
  })
  it('sin radar no hay archivo, y un repo viejo no pisa el radar local', () => {
    expect(serialize(base)['radar.md']).toBeUndefined()
    expect(parseFiles({ 'metas.md': '<!-- tasker:data\n{"goal":null,"plan":[],"routines":[]}\n-->' }).data.contacts).toBeUndefined()
  })
  it('conflicto: se juntan por id', () => {
    const mine = serialize({ ...base, contacts: [contact('a')] })['radar.md']
    const theirs = serialize({ ...base, signals: [signal('s')] })['radar.md']
    const merged = parseFiles({ 'radar.md': mergeConflict('radar.md', mine, theirs)! }).data
    expect(merged.contacts?.map((c) => c.id)).toEqual(['a'])
    expect(merged.signals?.map((s) => s.id)).toEqual(['s'])
  })
  it('ideas de contenido: ida y vuelta, conflicto y backup viejo', () => {
    const ideas = [{ id: 'i1', date: T, title: 'Cómo detecto una estafa', status: 'idea' as const }]
    const files = serialize({ ...base, ideas })
    expect(parseFiles(files).data.ideas).toEqual(ideas)
    expect(serialize(base)['contenido.md']).toBeUndefined()
    const theirs = serialize({ ...base, ideas: [{ id: 'i2', date: T, title: 'otra', status: 'guion' as const }] })['contenido.md']
    expect(parseFiles({ 'contenido.md': mergeConflict('contenido.md', files['contenido.md'], theirs)! }).data.ideas?.map((i) => i.id).sort()).toEqual(['i1', 'i2'])
    expect(parseBackup(JSON.stringify({ app: 'tasker-crm', data: { tasks: [], clients: [], projects: [] } }))).toMatchObject({ ideas: [] })
  })
  it('backups viejos sin radar se leen', () => {
    const d = parseBackup(JSON.stringify({ app: 'tasker-crm', data: { tasks: [], clients: [], projects: [] } }))
    expect(d).toMatchObject({ contacts: [], signals: [] })
  })
})

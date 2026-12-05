import { describe, expect, it } from 'vitest'
import { clock, meetingBody, meetingNoteInput, meetingSource, meetingTitle, sanitizeMeeting } from '../meeting'

const start = new Date(2026, 11, 5, 10, 0, 0).getTime()
const raw = {
  id: 'm-abc123',
  title: 'Sync con Acme',
  projectId: 'p1',
  startedAt: start,
  endedAt: start + 42 * 60000,
  lines: [
    { t: 12.4, en: 'Hello everyone', es: 'Hola a todos' },
    { t: 75, en: 'Let us start', es: 'Empecemos' },
  ],
}

describe('sanitizeMeeting', () => {
  it('acepta una reunión válida y redondea los segundos', () => {
    const m = sanitizeMeeting(raw)!
    expect(m.lines.map((l) => l.t)).toEqual([12, 75])
    expect(m.projectId).toBe('p1')
  })
  it('rechaza lo que no sirve', () => {
    expect(sanitizeMeeting(null)).toBeNull()
    expect(sanitizeMeeting({ ...raw, id: 'con espacios!' })).toBeNull()
    expect(sanitizeMeeting({ ...raw, lines: [] })).toBeNull()
    expect(sanitizeMeeting({ ...raw, lines: [{ t: 1, en: '', es: '  ' }] })).toBeNull()
  })
  it('limpia saltos de línea y limita el largo', () => {
    const m = sanitizeMeeting({ ...raw, lines: [{ t: 1, en: 'a\n\nb', es: 'x'.repeat(5000) }] })!
    expect(m.lines[0].en).toBe('a b')
    expect(m.lines[0].es).toHaveLength(2000)
  })
  it('endedAt nunca queda antes de startedAt', () => {
    expect(sanitizeMeeting({ ...raw, endedAt: 1 })!.endedAt).toBe(start)
  })
})

describe('nota de reunión', () => {
  const m = sanitizeMeeting(raw)!
  it('reloj', () => {
    expect(clock(75)).toBe('01:15')
    expect(clock(3725)).toBe('1:02:05')
    expect(clock(-3)).toBe('00:00')
  })
  it('título con fecha, o genérico sin título', () => {
    expect(meetingTitle(m)).toBe('Sync con Acme (2026-12-05)')
    expect(meetingTitle({ ...m, title: '' })).toBe('Reunión 2026-12-05')
  })
  it('cuerpo: traducción primero, original en cita', () => {
    const b = meetingBody(m)
    expect(b).toContain('**Duración:** 42 min · **Frases:** 2')
    expect(b).toContain('**[00:12]** Hola a todos\n> Hello everyone')
    expect(b).toContain('**[01:15]** Empecemos\n> Let us start')
  })
  it('si falta la traducción muestra sólo el original', () => {
    const b = meetingBody({ ...m, lines: [{ t: 3, en: 'Only english', es: '' }] })
    expect(b).toContain('**[00:03]** Only english')
    expect(b).not.toContain('> ')
  })
  it('campos de la nota: etiqueta, proyecto y fuente para no duplicar', () => {
    const n = meetingNoteInput(m, 'p1')
    expect(n.tags).toEqual(['reunión'])
    expect(n.projectId).toBe('p1')
    expect(n.source).toBe(meetingSource('m-abc123'))
    expect(meetingNoteInput(m, null).projectId).toBeNull()
  })
})

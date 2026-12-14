import { describe, expect, it } from 'vitest'
import { parseCapture } from '../capture'

describe('captura rápida', () => {
  it('sin prefijo es un pendiente', () => {
    expect(parseCapture('  Actualizar CV: agregar Scale ')).toEqual({ kind: 'plan', text: 'Actualizar CV: agregar Scale' })
  })
  it('s: señal con plataforma, link y tipo', () => {
    expect(parseCapture('s: abrieron proyectos de finanzas @Mercor https://x.com/a')).toEqual({ kind: 'signal', title: 'abrieron proyectos de finanzas', signal: 'oportunidad', platform: 'Mercor', url: 'https://x.com/a' })
    expect(parseCapture('S:bajaron la tarifa #tarifa @Scale_AI')).toMatchObject({ signal: 'tarifa', platform: 'Scale AI', title: 'bajaron la tarifa' })
    expect(parseCapture('s: @Outlier https://y')).toMatchObject({ kind: 'signal', title: 'Novedad de Outlier' })
    expect(parseCapture('s: algo #raro')).toMatchObject({ signal: 'oportunidad', title: 'algo #raro' })
  })
  it('g: persona', () => {
    expect(parseCapture('g: Ana Pérez @Mercor https://www.linkedin.com/in/ana')).toEqual({ kind: 'contact', name: 'Ana Pérez', platform: 'Mercor', url: 'https://www.linkedin.com/in/ana' })
  })
  it('prefijo vacío queda como pendiente', () => {
    expect(parseCapture('g:   ')).toEqual({ kind: 'plan', text: 'g:' })
    expect(parseCapture('s:')).toEqual({ kind: 'plan', text: 's:' })
  })
})

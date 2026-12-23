import { describe, expect, it } from 'vitest'
import { grayPalette, toGray } from '../color'
import { GEM_RULES } from '../loot'
import { XP_RULES } from '../oficio'
import { initialOf, isPhoto, squareCrop } from '../photo'
import { pointGroups } from '../points'

describe('tabla de puntos', () => {
  const rows = pointGroups().flatMap((g) => g.rows)
  it('están todas las reglas de XP, una sola vez y con su número', () => {
    expect(rows.filter((r) => r.xp).map((r) => r.xp).sort()).toEqual(XP_RULES.map((r) => r.xp).sort())
    expect(new Set(rows.map((r) => r.label)).size).toBe(rows.length)
  })
  it('registrar una tarea da XP y gemas', () => {
    expect(rows.find((r) => r.label === 'Registrar una tarea')).toMatchObject({ xp: XP_RULES.find((r) => r.id === 'tarea')!.xp, gems: `+${GEM_RULES.task}` })
  })
})

describe('foto de perfil', () => {
  it('sólo se muestra una imagen guardada por la app', () => {
    expect(isPhoto('data:image/jpeg;base64,/9j/4AAQ')).toBe(true)
    for (const bad of [undefined, '', 'https://x.com/a.jpg', 'data:image/svg+xml;base64,PHN2Zz4=', 'javascript:alert(1)', `data:image/png;base64,${'A'.repeat(300_000)}`]) expect(isPhoto(bad)).toBe(false)
  })
  it('recorta un cuadrado: al medio en las apaisadas, un poco arriba en las verticales', () => {
    expect(squareCrop(400, 300)).toEqual({ x: 50, y: 0, side: 300 })
    expect(squareCrop(300, 500)).toEqual({ x: 0, y: 70, side: 300 })
  })
  it('sin foto, la inicial', () => {
    expect(initialOf('  ñata')).toBe('Ñ')
    expect(initialOf('')).toBe('')
  })
})

it('el gris conserva qué es más claro que qué', () => {
  const g = grayPalette({ a: '#ffffff', b: '#cc3340', c: '#2b2b33' })
  expect(g.a > g.b && g.b > g.c).toBe(true)
  expect(toGray('none')).toBe('none')
})

import { describe, expect, it } from 'vitest'
import { GUIDES, findGuide } from '../guides'
import { buildNote } from '../wiki'

describe('guías', () => {
  it('encuentra la nota por etiqueta, sin importar mayúsculas ni tildes; gana la fijada y después la más nueva', () => {
    const a = buildNote({ title: 'a', tags: ['Sequía'] }, new Date('2026-12-01'))
    const b = buildNote({ title: 'b', tags: ['sequia'] }, new Date('2026-12-10'))
    const c = { ...buildNote({ title: 'c', tags: ['sequia'] }, new Date('2026-11-01')), pinned: true }
    expect(findGuide([a, b], 'sequia')?.title).toBe('b')
    expect(findGuide([a, b, c], 'sequia')?.title).toBe('c')
    expect(findGuide([a], 'estafas')).toBeNull()
  })
  it('las etiquetas de las guías son únicas', () => expect(new Set(GUIDES.map((g) => g.tag)).size).toBe(GUIDES.length))
})

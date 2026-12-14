import { describe, expect, it } from 'vitest'
import type { ContentIdea } from '../game'
import { contentStats, ideaFromSignal, moveIdea, nextStatus, workOrder } from '../content'

const T = '2026-12-14'
const idea = (id: string, status: ContentIdea['status'], extra: Partial<ContentIdea> = {}): ContentIdea => ({ id, date: '2026-12-01', title: id, status, ...extra })

describe('contenido', () => {
  it('mover etapa: publicar guarda la fecha, volver atrás la borra, la misma etapa no hace nada', () => {
    const i = idea('a', 'grabado')
    expect(moveIdea(i, 'grabado', T)).toBe(i)
    const p = moveIdea(i, 'publicado', T)
    expect(p).toMatchObject({ status: 'publicado', publishedAt: T })
    expect(moveIdea(p, 'guion', T)).not.toHaveProperty('publishedAt')
    expect(nextStatus('idea')).toBe('guion')
    expect(nextStatus('publicado')).toBeNull()
  })
  it('idea desde una señal', () => {
    expect(ideaFromSignal({ id: 's', date: T, kind: 'oportunidad', platform: 'Mercor', title: 'Abren finanzas' }, 'i', T)).toEqual({ id: 'i', date: T, title: 'Abren finanzas', status: 'idea', source: 'Señal de Mercor' })
  })
  it('orden de trabajo: lo más avanzado primero y lo publicado al final', () => {
    expect(workOrder([idea('i', 'idea'), idea('p', 'publicado'), idea('g', 'grabado'), idea('s', 'guion')]).map((x) => x.id)).toEqual(['g', 's', 'i', 'p'])
  })
  it('ritmo de publicación', () => {
    const ideas = [idea('a', 'publicado', { publishedAt: '2026-12-10' }), idea('b', 'publicado', { publishedAt: '2026-11-20' }), idea('c', 'publicado', { publishedAt: '2026-10-01' }), idea('d', 'idea')]
    expect(contentStats(ideas, T)).toEqual({ published30: 2, perWeek: 0.5, weeksSinceLast: 0, pipeline: 1 })
    expect(contentStats([], T)).toEqual({ published30: 0, perWeek: 0, weeksSinceLast: null, pipeline: 0 })
  })
})

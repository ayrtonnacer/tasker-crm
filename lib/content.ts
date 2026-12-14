// Contenido de marca personal: ideas, avance y ritmo de publicación. Funciones puras.
import { CONTENT_STATUSES, type ContentIdea, type ContentStatus, type Signal } from './game'
import { addDays, daysBetween } from './pipeline'

const ORDER = CONTENT_STATUSES.map((s) => s.id)

/** Pasa la idea a otra etapa. Al publicarla queda la fecha; si vuelve atrás se borra. */
export function moveIdea(i: ContentIdea, status: ContentStatus, today: string): ContentIdea {
  if (i.status === status) return i
  const { publishedAt: _drop, ...rest } = i
  return { ...rest, status, ...(status === 'publicado' ? { publishedAt: today } : {}) }
}

export const nextStatus = (s: ContentStatus): ContentStatus | null => ORDER[ORDER.indexOf(s) + 1] ?? null

/** Idea a partir de una señal del radar: la señal queda como origen. */
export function ideaFromSignal(s: Signal, id: string, today: string): ContentIdea {
  return { id, date: today, title: s.title, status: 'idea', source: `Señal${s.platform ? ` de ${s.platform}` : ''}` }
}

/** Ideas ordenadas para trabajar: lo más avanzado primero (lo que falta publicar), después lo más reciente. Las publicadas al final. */
export function workOrder(ideas: ContentIdea[]): ContentIdea[] {
  const w = (i: ContentIdea) => (i.status === 'publicado' ? -1 : ORDER.indexOf(i.status))
  return [...ideas].sort((a, b) => w(b) - w(a) || b.date.localeCompare(a.date) || a.title.localeCompare(b.title))
}

export type ContentStats = { published30: number; perWeek: number; weeksSinceLast: number | null; pipeline: number }

/** Ritmo: publicadas en 30 días, promedio por semana y semanas desde la última. */
export function contentStats(ideas: ContentIdea[], today: string): ContentStats {
  const done = ideas.filter((i) => i.status === 'publicado' && i.publishedAt)
  const since = addDays(today, -29)
  const published30 = done.filter((i) => i.publishedAt! >= since && i.publishedAt! <= today).length
  const last = done.reduce((m, i) => (i.publishedAt! > m ? i.publishedAt! : m), '')
  return { published30, perWeek: Math.round((published30 / (30 / 7)) * 10) / 10, weeksSinceLast: last ? Math.floor(daysBetween(last, today) / 7) : null, pipeline: ideas.filter((i) => i.status !== 'publicado').length }
}

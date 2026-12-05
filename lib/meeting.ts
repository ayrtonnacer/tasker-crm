// Reuniones: lo que graba la extensión (frases con su traducción) pasa a ser una nota de la wiki.
// La extensión manda el comando { type: 'meeting', meeting } y la app lo valida acá antes de guardarlo.

export type MeetingLine = { t: number; en: string; es: string } // t = segundos desde que empezó la reunión
export type Meeting = { id: string; title: string; projectId: string | null; startedAt: number; endedAt: number; lines: MeetingLine[] }

const MAX_LINES = 5000
const MAX_TEXT = 2000

/** Marca con la que la nota recuerda de qué reunión salió (evita guardarla dos veces). */
export const meetingSource = (id: string) => `reunión:${id}`

const oneLine = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')

/** Valida lo que llega de la extensión. Devuelve null si no es una reunión usable. */
export function sanitizeMeeting(raw: unknown): Meeting | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const id = typeof r.id === 'string' && /^[\w-]{1,60}$/.test(r.id) ? r.id : ''
  if (!id || !Array.isArray(r.lines)) return null
  const startedAt = Number.isFinite(r.startedAt) ? Number(r.startedAt) : 0
  const endedAt = Number.isFinite(r.endedAt) ? Math.max(Number(r.endedAt), startedAt) : startedAt
  const lines: MeetingLine[] = []
  for (const l of r.lines.slice(0, MAX_LINES)) {
    if (!l || typeof l !== 'object') continue
    const x = l as Record<string, unknown>
    const en = oneLine(x.en, MAX_TEXT)
    const es = oneLine(x.es, MAX_TEXT)
    if (!en && !es) continue
    lines.push({ t: Number.isFinite(x.t) ? Math.max(0, Math.round(Number(x.t))) : 0, en, es })
  }
  if (!lines.length) return null
  return { id, title: oneLine(r.title, 140), projectId: typeof r.projectId === 'string' ? r.projectId : null, startedAt, endedAt, lines }
}

/** 75 → "01:15"; 3725 → "1:02:05". */
export function clock(seconds: number) {
  const s = Math.max(0, Math.floor(seconds))
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60
  const mm = String(m).padStart(2, '0'), ss = String(sec).padStart(2, '0')
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

const dateKey = (ms: number) => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function meetingTitle(m: Meeting) {
  const day = dateKey(m.startedAt)
  return m.title ? `${m.title} (${day})` : `Reunión ${day}`
}

/** Cuerpo en markdown: primero la traducción, y debajo (en cita) lo que se dijo en el idioma original. */
export function meetingBody(m: Meeting) {
  const minutes = Math.max(1, Math.round((m.endedAt - m.startedAt) / 60000))
  const head = `**Fecha:** ${dateKey(m.startedAt)} · **Duración:** ${minutes} min · **Frases:** ${m.lines.length}`
  const body = m.lines.map((l) => {
    const stamp = `**[${clock(l.t)}]**`
    if (l.es && l.en) return `${stamp} ${l.es}\n> ${l.en}`
    return `${stamp} ${l.es || l.en}`
  })
  return [head, '## Transcripción', body.join('\n\n')].join('\n\n')
}

/** Campos para buildNote. El proyecto lo resuelve la app (si ya no existe, queda como nota general). */
export function meetingNoteInput(m: Meeting, projectId: string | null) {
  return { title: meetingTitle(m), body: meetingBody(m), tags: ['reunión'], projectId, source: meetingSource(m.id) }
}

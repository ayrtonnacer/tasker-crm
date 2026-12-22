// Radar: a qué plataformas se mueve la gente que seguís y qué señales hay del mercado. Funciones puras.
import { SIGNAL_KINDS, clientStatus, type Client, type Contact, type PlanItem, type Signal, type SignalKind, type Stage } from './game'
import { daysBetween } from './pipeline'

/** Días a partir de los que conviene volver a mirar el perfil de un contacto. */
export const CONTACT_STALE_DAYS = 30
/** Ventana para contar señales recientes. */
export const SIGNAL_WINDOW_DAYS = 30

/** Clave para comparar nombres de plataforma ("Outlier ", "outlier" → "outlier"). */
export const platformKey = (name: string | undefined | null) => (name ?? '').trim().toLowerCase().replace(/\s+/g, ' ')

export const signalTone = (kind: SignalKind) => SIGNAL_KINDS.find((k) => k.id === kind)?.tone ?? 0

/** Lo revisaste hoy. Los días anteriores se conservan: revisarlo de nuevo no borra el seguimiento viejo. */
export function checkContact(c: Contact, today: string): Contact {
  return { ...c, checkedAt: today, checks: [...new Set([...(c.checks ?? []), ...(c.checkedAt ? [c.checkedAt] : []), today])].sort() }
}

/**
 * El contacto se pasó a otra plataforma: se actualiza, queda en el historial y se devuelve la señal.
 * Si ya estaba ahí, sólo se marca como revisado y no hay señal.
 */
export function moveContact(c: Contact, platform: string, today: string, signalId: string): { contact: Contact; signal: Signal | null } {
  const name = platform.trim()
  if (!name || platformKey(name) === platformKey(c.platform)) return { contact: checkContact(c, today), signal: null }
  const contact: Contact = { ...checkContact(c, today), platform: name, history: [...(c.history ?? []), { platform: name, date: today }] }
  const signal: Signal = { id: signalId, date: today, kind: 'gente', platform: name, title: `${c.name} ${c.platform ? `pasó de ${c.platform.trim()} a` : 'está en'} ${name}`, url: c.url, contactId: c.id }
  return { contact, signal }
}

/** Días desde la última revisión (null = nunca). */
export const daysSinceCheck = (c: Contact, today: string) => (c.checkedAt ? Math.max(0, daysBetween(c.checkedAt, today)) : null)

/** Contactos para revisar: nunca revisados o hace más de CONTACT_STALE_DAYS. Los más viejos primero. */
export function staleContacts(contacts: Contact[], today: string, days = CONTACT_STALE_DAYS): Contact[] {
  const age = (c: Contact) => daysSinceCheck(c, today) ?? Infinity
  return contacts.filter((c) => age(c) >= days).sort((a, b) => age(b) - age(a) || a.name.localeCompare(b.name))
}

export const recentSignals = (signals: Signal[], today: string, days = SIGNAL_WINDOW_DAYS) =>
  signals.filter((s) => { const d = daysBetween(s.date, today); return d >= 0 && d <= days })

export type RadarRow = {
  key: string
  name: string
  clientId: string | null
  stage: Stage | null // null = no la tenés cargada
  mine: boolean // ya tenés cuenta o estás en proceso (todo menos "en vista")
  contacts: Contact[]
  positive: number
  negative: number
  last: string // fecha de la señal más reciente ('' si no hay)
  score: number
}

/**
 * Plataformas que aparecen en tu radar: las que tenés "en vista", donde trabaja tu gente y las que tienen señales.
 * Primero las que todavía no probaste, ordenadas por puntaje (gente + señales buenas − señales malas recientes).
 */
export function radarRanking({ clients, contacts, signals, today }: { clients: Client[]; contacts: Contact[]; signals: Signal[]; today: string }): RadarRow[] {
  const rows = new Map<string, RadarRow>()
  const row = (name: string) => {
    const key = platformKey(name)
    if (!key) return null
    let r = rows.get(key)
    if (!r) {
      const c = clients.find((x) => platformKey(x.name) === key)
      const stage = c ? clientStatus(c) : null
      r = { key, name: c?.name ?? name.trim(), clientId: c?.id ?? null, stage, mine: !!stage && stage !== 'vista', contacts: [], positive: 0, negative: 0, last: '', score: 0 }
      rows.set(key, r)
    } else if (!r.clientId && r.name === r.name.toLowerCase() && name.trim() !== name.trim().toLowerCase()) r.name = name.trim() // mejor "Mercor" que "mercor"
    return r
  }
  clients.filter((c) => clientStatus(c) === 'vista').forEach((c) => row(c.name))
  contacts.forEach((c) => { if (c.platform) row(c.platform)?.contacts.push(c) })
  recentSignals(signals, today).forEach((s) => {
    const r = s.platform ? row(s.platform) : null
    if (!r) return
    const t = signalTone(s.kind)
    // Un cambio de plataforma ya cuenta como contacto: no se suma dos veces.
    if (t > 0 && !(s.kind === 'gente' && s.contactId && r.contacts.some((c) => c.id === s.contactId))) r.positive++
    if (t < 0) r.negative++
    if (s.date > r.last) r.last = s.date
  })
  signals.forEach((s) => { const r = rows.get(platformKey(s.platform)); if (r && s.date > r.last) r.last = s.date })
  const out = [...rows.values()]
  out.forEach((r) => { r.score = r.contacts.length + r.positive - r.negative })
  return out.sort((a, b) => Number(a.mine) - Number(b.mine) || b.score - a.score || b.last.localeCompare(a.last) || a.name.localeCompare(b.name))
}

/** Plataformas donde trabajás que acumulan señales malas recientes (para el semáforo). */
export function troubledPlatforms(rows: RadarRow[], min = 2) {
  return rows.filter((r) => r.mine && r.negative >= min)
}

/** Pendiente para el backlog a partir de una señal. */
export function signalTodo(s: Signal, id: string): PlanItem {
  const text = s.kind === 'oportunidad' || s.kind === 'gente' ? `Mirar ${s.platform ? `${s.platform}: ` : ''}${s.title}` : `Revisar señal${s.platform ? ` de ${s.platform}` : ''}: ${s.title}`
  return { id, date: '', text, projectId: null, hours: 0, done: false, note: s.url }
}

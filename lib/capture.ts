// Captura rápida: una sola línea en Inicio que puede ser un pendiente, una señal del radar o una persona. Funciones puras.
import { SIGNAL_KINDS, type SignalKind } from './game'

export type Capture =
  | { kind: 'plan'; text: string }
  | { kind: 'signal'; title: string; signal: SignalKind; platform?: string; url?: string }
  | { kind: 'contact'; name: string; platform?: string; url?: string }

const URL_RE = /https?:\/\/\S+/i
const PLATFORM_RE = /(?:^|\s)@([^\s@]+)/
const KIND_RE = /(?:^|\s)#([a-záéíóú]+)/i

/** Ayuda para mostrar junto al campo. */
export const CAPTURE_HELP = 's: señal · g: persona · @Plataforma · #tarifa #despidos #pagos #estafa · link'

/**
 * "s: abrieron proyectos de finanzas @Mercor https://…" → señal (oportunidad, salvo #tarifa, #despidos, #pagos, #estafa, #gente, #otro).
 * "g: Ana Pérez @Scale_AI https://linkedin.com/in/…" → persona. "_" en la plataforma es un espacio.
 * Cualquier otra cosa es un pendiente, sin tocar.
 */
export function parseCapture(raw: string): Capture {
  const text = raw.trim()
  const m = /^([sg])\s*:\s*(.*)$/i.exec(text)
  if (!m) return { kind: 'plan', text }
  let rest = m[2]
  const url = URL_RE.exec(rest)?.[0]
  if (url) rest = rest.replace(url, ' ')
  const p = PLATFORM_RE.exec(rest)
  const platform = p ? p[1].replace(/_/g, ' ') : undefined
  if (p) rest = rest.replace(p[0], ' ')
  if (m[1].toLowerCase() === 'g') {
    const name = rest.replace(/\s+/g, ' ').trim()
    return name ? { kind: 'contact', name, platform, url } : { kind: 'plan', text }
  }
  const k = KIND_RE.exec(rest)
  const found = k && SIGNAL_KINDS.find((x) => x.id === k[1].toLowerCase())
  if (found) rest = rest.replace(k![0], ' ')
  const title = rest.replace(/\s+/g, ' ').trim() || (platform ? `Novedad de ${platform}` : '')
  return title ? { kind: 'signal', title, signal: found ? found.id : 'oportunidad', platform, url } : { kind: 'plan', text }
}

// Título de un link pegado (como Notion). Funciones puras; la red va en app/api/link-title.

const decode = (s: string) =>
  s.replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()

/** og:title o <title> de un HTML. */
export function parseTitle(html: string): string | null {
  const head = html.slice(0, 200_000)
  for (const tag of head.match(/<meta\b[^>]*>/gi) ?? []) {
    if (!/(?:property|name)=["'](?:og:title|twitter:title)["']/i.test(tag)) continue
    const c = /content=(?:"([^"]*)"|'([^']*)')/i.exec(tag)
    const v = decode(c?.[1] ?? c?.[2] ?? '')
    if (v) return v
  }
  const t = decode(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(head)?.[1] ?? '')
  return t || null
}

/** Si el texto pegado es solamente un link http(s), lo devuelve. */
export function loneUrl(text: string): string | null {
  const t = text.trim()
  if (!/^https?:\/\/[^\s<>]+$/i.test(t)) return null
  try { return new URL(t).toString() === '' ? null : t } catch { return null }
}

/** Sólo hosts públicos: el servidor no debe pedir redes internas. */
export function isPublicHttpUrl(raw: string): boolean {
  let u: URL
  try { u = new URL(raw) } catch { return false }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return false
  if (u.username || u.password) return false
  const h = u.hostname.toLowerCase()
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')) return false
  if (h.includes(':')) return false // IPv6 literal
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) return false // IP literal
  return h.includes('.')
}

/** `[título](url)`; los corchetes del título se quitan para no romper el markdown. */
export function linkMarkdown(title: string, url: string): string {
  const label = title.replace(/[\[\]]/g, '').replace(/\s+/g, ' ').trim().slice(0, 200)
  return label ? `[${label}](${url})` : url
}

/** Dominio sin www, para el ícono del link. */
export function linkLabel(href: string): string | null {
  try { return new URL(href).hostname.replace(/^www\./, '') } catch { return null }
}

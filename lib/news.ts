// Novedades de Anthropic (news + engineering). Anthropic no publica RSS, así que se leen
// los listados HTML. Se evita depender de las clases (cambian con cada deploy): sólo
// <article>, <time> y el primer <a href> que envuelve un <h3>.

export type NewsItem = { title: string; url: string; date: string; source: 'news' | 'engineering' | 'feed'; /** Nombre de la fuente (feeds propios y Anthropic). */ feed?: string; summary?: string }

/** Una fuente que agregás vos: un feed RSS o Atom. */
export type NewsFeed = { url: string; label: string }

const MONTHS: Record<string, number> = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 }

const decode = (s: string) =>
  s.replace(/<[^>]+>/g, '').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim()

// "Nov 25, 2026" -> "2026-11-25"
export function parseNewsDate(s: string): string | null {
  const m = /^([A-Za-z]{3})[a-z]*\.? (\d{1,2}), (\d{4})$/.exec(s.trim())
  if (!m) return null
  const mo = MONTHS[m[1].toLowerCase()]
  if (mo === undefined) return null
  return `${m[3]}-${String(mo + 1).padStart(2, '0')}-${m[2].padStart(2, '0')}`
}

export function parseListing(html: string, source: NewsItem['source'], origin = 'https://www.anthropic.com'): NewsItem[] {
  const out: NewsItem[] = []
  for (const art of html.match(/<article[\s\S]*?<\/article>/g) ?? []) {
    const date = parseNewsDate(decode(/<time[^>]*>([\s\S]*?)<\/time>/.exec(art)?.[1] ?? ''))
    // El <h3> puede estar dentro del <a> (news) o el <a> dentro del <h3> (engineering).
    const a = /<a\b[^>]*href="([^"]+)"[^>]*>(?:(?!<\/a>)[\s\S])*?<h3[^>]*>([\s\S]*?)<\/h3>([\s\S]*?)<\/a>/.exec(art)
    const b = /<h3[^>]*>\s*<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/.exec(art)
    const link = a ?? (b && [b[0], b[1], b[2], ''])
    if (!date || !link) continue
    const title = decode(link[2])
    if (!title) continue
    const summary = decode(/<p[^>]*>([\s\S]*?)<\/p>/.exec(link[3])?.[1] ?? '') || undefined
    out.push({ title, url: new URL(link[1], origin).toString(), date, source, summary })
  }
  return out
}

// Junta listados, saca repetidos por URL y deja lo más nuevo primero.
export function mergeNews(lists: NewsItem[][], limit = 6): NewsItem[] {
  const seen = new Map<string, NewsItem>()
  for (const item of lists.flat()) if (!seen.has(item.url)) seen.set(item.url, item)
  return [...seen.values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit)
}

// ---------- feeds RSS / Atom propios ----------

const cdata = (s: string) => s.replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1')
const tag = (xml: string, name: string) => {
  const m = new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`, 'i').exec(xml)
  return m ? m[1] : ''
}
// Entidades dobles (&amp;lt;) son comunes en descripciones de RSS: se decodifica una vez el texto y después se sacan las etiquetas.
const text = (raw: string) => decode(cdata(raw).replace(/&lt;/g, '<').replace(/&gt;/g, '>'))
const isoDay = (raw: string) => {
  const t = Date.parse(raw.trim())
  return Number.isNaN(t) ? null : new Date(t).toISOString().slice(0, 10)
}

/** Lee un RSS 2.0 o un Atom. Los ítems sin título, link o fecha se ignoran. */
export function parseFeed(xml: string, label: string, limit = 20): NewsItem[] {
  const out: NewsItem[] = []
  for (const it of xml.match(/<(?:item|entry)\b[\s\S]*?<\/(?:item|entry)>/gi) ?? []) {
    const title = text(tag(it, 'title'))
    const href = /<link\b[^>]*\bhref=["']([^"']+)["'][^>]*>/i.exec(it)?.[1] ?? text(tag(it, 'link')) ?? ''
    const date = isoDay(text(tag(it, 'pubDate') || tag(it, 'published') || tag(it, 'updated') || tag(it, 'dc:date')))
    if (!title || !href || !date || !/^https?:\/\//i.test(href.trim())) continue
    const summary = text(tag(it, 'description') || tag(it, 'summary') || tag(it, 'content:encoded')).slice(0, 220) || undefined
    out.push({ title, url: href.trim().replace(/&amp;/g, '&'), date, source: 'feed', feed: label, summary })
    if (out.length >= limit) break
  }
  return out
}

/** Sólo https a un sitio público: el servidor no debe poder ir a localhost ni a la red interna. */
export function isSafeFeedUrl(raw: string): boolean {
  let u: URL
  try { u = new URL(raw) } catch { return false }
  if (u.protocol !== 'https:' || u.username || u.password || (u.port && u.port !== '443')) return false
  const h = u.hostname.toLowerCase()
  if (!h.includes('.') || h.startsWith('[') || /^\d+(\.\d+){3}$/.test(h)) return false
  return !/(^|\.)(localhost|local|internal|lan|home|corp)$/.test(h)
}

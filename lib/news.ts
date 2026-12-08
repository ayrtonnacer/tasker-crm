// Novedades de Anthropic (news + engineering). Anthropic no publica RSS, así que se leen
// los listados HTML. Se evita depender de las clases (cambian con cada deploy): sólo
// <article>, <time> y el primer <a href> que envuelve un <h3>.

export type NewsItem = { title: string; url: string; date: string; source: 'news' | 'engineering'; summary?: string }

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

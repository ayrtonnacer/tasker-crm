import { mergeNews, parseListing, type NewsItem } from '@/lib/news'

const SOURCES: { url: string; source: NewsItem['source'] }[] = [
  { url: 'https://www.anthropic.com/news', source: 'news' },
  { url: 'https://www.anthropic.com/engineering', source: 'engineering' },
]

async function load({ url, source }: (typeof SOURCES)[number]): Promise<NewsItem[]> {
  const res = await fetch(url, { next: { revalidate: 1800 }, headers: { 'user-agent': 'Mozilla/5.0 (compatible; TaskerCRM)' } })
  if (!res.ok) throw new Error(`${url} ${res.status}`)
  return parseListing(await res.text(), source)
}

// Si una fuente falla se muestra la otra; sólo da error si fallan las dos.
export async function GET() {
  const results = await Promise.allSettled(SOURCES.map(load))
  const lists = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))
  const items = mergeNews(lists, 12)
  if (!items.length) return Response.json({ items: [], error: true }, { status: 502 })
  return Response.json({ items }, { headers: { 'cache-control': 'public, s-maxage=1800, stale-while-revalidate=86400' } })
}

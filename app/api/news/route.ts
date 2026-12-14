import { isSafeFeedUrl, mergeNews, parseFeed, parseListing, type NewsFeed, type NewsItem } from '@/lib/news'

const SOURCES: { url: string; source: 'news' | 'engineering' }[] = [
  { url: 'https://www.anthropic.com/news', source: 'news' },
  { url: 'https://www.anthropic.com/engineering', source: 'engineering' },
]
const MAX_FEEDS = 8
const MAX_BYTES = 1_500_000
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; TaskerCRM)' }

async function fetchText(url: string, accept?: string) {
  const res = await fetch(url, { next: { revalidate: 1800 }, redirect: 'error', signal: AbortSignal.timeout(8000), headers: accept ? { ...UA, accept } : UA })
  if (!res.ok) throw new Error(`${url} ${res.status}`)
  const body = await res.text()
  if (body.length > MAX_BYTES) throw new Error(`${url} demasiado grande`)
  return body
}

const loadAnthropic = async ({ url, source }: (typeof SOURCES)[number]): Promise<NewsItem[]> =>
  parseListing(await fetchText(url), source).map((i) => ({ ...i, feed: 'Anthropic' }))
const loadFeed = async (f: NewsFeed): Promise<NewsItem[]> => parseFeed(await fetchText(f.url, 'application/rss+xml, application/atom+xml, application/xml, text/xml'), f.label)

function cleanFeeds(raw: unknown): NewsFeed[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((f): f is NewsFeed => !!f && typeof f.url === 'string' && typeof f.label === 'string' && isSafeFeedUrl(f.url))
    .slice(0, MAX_FEEDS)
    .map((f) => ({ url: f.url, label: f.label.trim().slice(0, 40) || new URL(f.url).hostname }))
}

// Anthropic más los feeds que sumó el usuario. Si una fuente falla se muestran las otras; `failed` dice cuáles.
// Sólo se piden https públicos (ver isSafeFeedUrl) y sin seguir redirecciones, para que no sirva de puerta a la red interna.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}))
  const feeds = cleanFeeds(body?.feeds)
  const jobs: { name: string; run: Promise<NewsItem[]> }[] = [
    ...(body?.anthropic === false ? [] : SOURCES.map((s) => ({ name: 'Anthropic', run: loadAnthropic(s) }))),
    ...feeds.map((f) => ({ name: f.label, run: loadFeed(f) })),
  ]
  const results = await Promise.allSettled(jobs.map((j) => j.run))
  const lists = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))
  const failed = [...new Set(results.flatMap((r, i) => (r.status === 'rejected' ? [jobs[i].name] : [])))]
  const items = mergeNews(lists, 40)
  if (!items.length && jobs.length) return Response.json({ items: [], failed, error: true }, { status: 502 })
  return Response.json({ items, failed })
}

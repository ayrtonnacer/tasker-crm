import { isPublicHttpUrl, parseTitle } from '@/lib/link-title'

const UA = 'Mozilla/5.0 (compatible; TaskerCRM)'

async function youtube(url: string): Promise<string | null> {
  const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(5000) })
  if (!res.ok) return null
  const j = (await res.json()) as { title?: string }
  return j.title ?? null
}

async function page(url: string): Promise<string | null> {
  const res = await fetch(url, { headers: { 'user-agent': UA, accept: 'text/html' }, redirect: 'follow', signal: AbortSignal.timeout(5000) })
  if (!res.ok || !/html/i.test(res.headers.get('content-type') ?? '')) return null
  if (!isPublicHttpUrl(res.url)) return null
  return parseTitle(await res.text())
}

export async function GET(req: Request) {
  const url = new URL(req.url).searchParams.get('url') ?? ''
  if (!isPublicHttpUrl(url)) return Response.json({ title: null }, { status: 400 })
  try {
    const host = new URL(url).hostname.replace(/^www\./, '')
    const title = /^(youtube\.com|m\.youtube\.com|youtu\.be)$/.test(host) ? (await youtube(url)) ?? (await page(url)) : await page(url)
    return Response.json({ title }, { headers: { 'cache-control': 'public, s-maxage=86400' } })
  } catch {
    return Response.json({ title: null })
  }
}

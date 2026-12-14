import { describe, expect, it } from 'vitest'
import { isSafeFeedUrl, mergeNews, parseFeed, parseListing, parseNewsDate } from '../news'

const eng = `<article class="x"><header><time>Nov 25, 2026</time></header><figure><img alt="a"/></figure><div><h3 class="y"><a href="/research/migrating-api-to-rust"> Migrating our Messages API to Rust</a></h3></div></article>`
const news = `<article class="t"><header><p><a href="/news/announcements">Announcements</a></p><time>Dec 5, 2026</time></header><a class="l" href="/news/joint-statement"><h3 class="h">Joint &amp; statement</h3><p class="b">We&#x27;re publishing it.</p></a></article>`

describe('news', () => {
  it('parsea fechas', () => {
    expect(parseNewsDate('Nov 5, 2026')).toBe('2026-11-05')
    expect(parseNewsDate('basura')).toBeNull()
  })
  it('lee listados con h3 dentro o fuera del link', () => {
    expect(parseListing(eng, 'engineering')[0]).toMatchObject({ title: 'Migrating our Messages API to Rust', url: 'https://www.anthropic.com/research/migrating-api-to-rust', date: '2026-11-25' })
    expect(parseListing(news, 'news')[0]).toMatchObject({ title: 'Joint & statement', url: 'https://www.anthropic.com/news/joint-statement', summary: "We're publishing it." })
  })
  it('ignora artículos sin fecha o sin título', () => {
    expect(parseListing('<article><h3>x</h3></article>', 'news')).toEqual([])
  })
  it('junta, ordena y saca repetidos', () => {
    const a = parseListing(eng, 'engineering'), b = parseListing(news, 'news')
    const m = mergeNews([a, b, a])
    expect(m.map((i) => i.date)).toEqual(['2026-12-05', '2026-11-25'])
  })
})

const rss = `<?xml version="1.0"?><rss><channel><title>Blog</title><link>https://b.example</link>
<item><title><![CDATA[Cortes en Alignerr & más]]></title><link>https://b.example/p/1?a=1&amp;b=2</link><pubDate>Tue, 08 Dec 2026 10:00:00 GMT</pubDate><description>&lt;p&gt;Resumen &lt;b&gt;corto&lt;/b&gt;&lt;/p&gt;</description></item>
<item><title>Sin fecha</title><link>https://b.example/p/2</link></item>
</channel></rss>`
const atom = `<feed xmlns="http://www.w3.org/2005/Atom"><title>X</title><link href="https://x.example/"/>
<entry><title>Nuevo proyecto</title><link rel="alternate" href="https://x.example/e/1"/><updated>2026-12-10T08:00:00Z</updated><summary>Hola</summary></entry></feed>`

describe('feeds propios', () => {
  it('lee RSS', () => {
    expect(parseFeed(rss, 'Blog')).toEqual([{ title: 'Cortes en Alignerr & más', url: 'https://b.example/p/1?a=1&b=2', date: '2026-12-08', source: 'feed', feed: 'Blog', summary: 'Resumen corto' }])
  })
  it('lee Atom', () => {
    expect(parseFeed(atom, 'X')[0]).toMatchObject({ title: 'Nuevo proyecto', url: 'https://x.example/e/1', date: '2026-12-10', summary: 'Hola' })
  })
  it('basura no rompe', () => expect(parseFeed('<html>hola</html>', 'x')).toEqual([]))
  it('sólo acepta https públicos', () => {
    expect(isSafeFeedUrl('https://breakingeven.online/feed')).toBe(true)
    for (const u of ['http://a.com/feed', 'https://localhost/x', 'https://127.0.0.1/x', 'https://10.0.0.5/x', 'https://u:p@a.com/x', 'https://a.com:8443/x', 'https://miservidor/x', 'https://foo.internal/x', 'no es url']) expect(isSafeFeedUrl(u)).toBe(false)
  })
})

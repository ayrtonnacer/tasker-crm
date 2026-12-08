import { describe, expect, it } from 'vitest'
import { mergeNews, parseListing, parseNewsDate } from '../news'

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

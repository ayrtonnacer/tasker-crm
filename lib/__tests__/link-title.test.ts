import { describe, expect, it } from 'vitest'
import { isPublicHttpUrl, linkMarkdown, loneUrl, parseTitle } from '../link-title'

describe('link-title', () => {
  it('lee og:title antes que <title>', () => {
    expect(parseTitle('<title>Otro</title><meta property="og:title" content="Un &amp; video">')).toBe('Un & video')
    expect(parseTitle('<head><title> Hola\n mundo </title></head>')).toBe('Hola mundo')
    expect(parseTitle('<p>nada</p>')).toBeNull()
  })
  it('detecta un link solo', () => {
    expect(loneUrl(' https://youtu.be/abc ')).toBe('https://youtu.be/abc')
    expect(loneUrl('mirá https://youtu.be/abc')).toBeNull()
    expect(loneUrl('https://a.com\nhttps://b.com')).toBeNull()
  })
  it('rechaza hosts internos', () => {
    expect(isPublicHttpUrl('https://www.youtube.com/watch?v=1')).toBe(true)
    for (const u of ['http://localhost:3000', 'http://127.0.0.1', 'http://192.168.0.1/x', 'file:///etc/passwd', 'http://[::1]/', 'http://intranet/']) expect(isPublicHttpUrl(u)).toBe(false)
  })
  it('arma el link markdown', () => {
    expect(linkMarkdown('Título [x]', 'https://a.com')).toBe('[Título x](https://a.com)')
    expect(linkMarkdown('', 'https://a.com')).toBe('https://a.com')
  })
})

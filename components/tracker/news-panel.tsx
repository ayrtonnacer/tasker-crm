'use client'

import { useEffect, useMemo, useState } from 'react'
import { ExternalLink, Plus, Radar, Settings2, Trash2 } from 'lucide-react'
import type { Settings } from '@/lib/game'
import type { NewsFeed, NewsItem } from '@/lib/news'

type Props = {
  settings: Settings
  setSettings: (s: Settings) => void
  /** Guarda la noticia como señal en el radar. */
  onSignal: (item: NewsItem) => void
  /** Es la pestaña propia: no se esconde cuando no hay novedades. */
  page?: boolean
}

function dayText(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })
}
const from = (n: NewsItem) => n.feed ?? 'Anthropic'

// Noticias de tus fuentes (Anthropic y los feeds RSS/Atom que sumes). Nada se guarda: si una importa, "→ señal" la lleva al radar.
export function NewsPanel({ settings, setSettings, onSignal, page }: Props) {
  const [items, setItems] = useState<NewsItem[] | null>(null)
  const [failed, setFailed] = useState<string[]>([])
  const [only, setOnly] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [url, setUrl] = useState('')
  const [label, setLabel] = useState('')
  const [noted, setNoted] = useState<Set<string>>(new Set())
  const key = JSON.stringify([settings.newsFeeds, settings.anthropicNews])

  useEffect(() => {
    let alive = true
    setItems(null)
    fetch('/api/news', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ feeds: settings.newsFeeds, anthropic: settings.anthropicNews }) })
      .then((r) => r.json())
      .then((d: { items?: NewsItem[]; failed?: string[] }) => { if (alive) { setItems(d.items ?? []); setFailed(d.failed ?? []) } })
      .catch(() => { if (alive) { setItems([]); setFailed(['Sin conexión']) } })
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const sources = useMemo(() => [...new Set((items ?? []).map(from))], [items])
  const shown = (items ?? []).filter((n) => !only || from(n) === only)
  const [first, ...rest] = shown
  const noFeeds = settings.newsFeeds.length === 0 && !settings.anthropicNews
  if (!page && items && !items.length && !editing && !noFeeds && !failed.length) return null

  function addFeed() {
    const u = url.trim()
    if (!/^https:\/\/[^\s/]+\.[^\s/]+/i.test(u)) return
    const name = label.trim() || new URL(u).hostname.replace(/^www\./, '')
    if (settings.newsFeeds.some((f) => f.url === u)) return
    setSettings({ ...settings, newsFeeds: [...settings.newsFeeds, { url: u, label: name }] })
    setUrl('')
    setLabel('')
  }
  const removeFeed = (f: NewsFeed) => setSettings({ ...settings, newsFeeds: settings.newsFeeds.filter((x) => x.url !== f.url) })

  const signalBtn = (n: NewsItem) => (
    <button className="news-signal" disabled={noted.has(n.url)} onClick={() => { onSignal(n); setNoted((cur) => new Set(cur).add(n.url)) }} title="Anotarla como señal en el radar">
      <Radar /> {noted.has(n.url) ? 'En el radar' : 'Señal'}
    </button>
  )

  return (
    <section className="panel news-panel" aria-label="Noticias">
      <div className="panel-heading">
        {page ? <h2>Noticias</h2> : <h3>Noticias</h3>}
        <span className="panel-links">
          {sources.length > 1 && sources.map((s) => <button key={s} className={`news-chip ${only === s ? 'on' : ''}`} onClick={() => setOnly(only === s ? null : s)}>{s}</button>)}
          <button className="text-button" onClick={() => setEditing((v) => !v)} aria-expanded={editing}><Settings2 size={12} /> Fuentes</button>
        </span>
      </div>

      {editing && (
        <div className="news-sources">
          <label className="check-line"><input type="checkbox" checked={settings.anthropicNews} onChange={(e) => setSettings({ ...settings, anthropicNews: e.target.checked })} /> Novedades de Anthropic</label>
          {settings.newsFeeds.map((f) => <div className="news-source" key={f.url}><b>{f.label}</b><small>{f.url}</small><button className="icon-button" onClick={() => removeFeed(f)} aria-label={`Quitar ${f.label}`}><Trash2 /></button></div>)}
          <form className="news-add" onSubmit={(e) => { e.preventDefault(); addFeed() }}>
            <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…/feed (RSS o Atom)" aria-label="Link del feed" />
            <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Nombre (opcional)" aria-label="Nombre de la fuente" />
            <button className="ghost-button" type="submit"><Plus /> Agregar</button>
          </form>
          <small className="field-help">Sólo links https de feeds RSS o Atom (newsletters, blogs, subreddits con /.rss al final). Quedan sólo en este navegador.</small>
        </div>
      )}
      {failed.length > 0 && <p className="news-loading">No pude leer: {failed.join(', ')}.</p>}

      {!items
        ? <p className="news-loading">Cargando…</p>
        : !first
          ? <p className="news-loading">{noFeeds ? 'Sumá una fuente para ver novedades.' : 'Sin novedades para mostrar.'}</p>
          : <>
              <div className="news-main-row">
                <a className="news-main" href={first.url} target="_blank" rel="noreferrer noopener">
                  <span className="news-meta">{from(first)} · {dayText(first.date)} <ExternalLink size={11} /></span>
                  <strong>{first.title}</strong>
                  {first.summary && <span className="news-summary">{first.summary}</span>}
                </a>
                {signalBtn(first)}
              </div>
              <ul className="news-list">
                {rest.slice(0, 6).map((n) => <li key={n.url}><a href={n.url} target="_blank" rel="noreferrer noopener"><span className="news-meta">{from(n)} · {dayText(n.date)}</span><span>{n.title}</span></a>{signalBtn(n)}</li>)}
              </ul>
            </>}
    </section>
  )
}

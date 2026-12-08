'use client'

import { useEffect, useState } from 'react'
import { ExternalLink } from 'lucide-react'
import type { NewsItem } from '@/lib/news'

const SOURCE_LABEL: Record<NewsItem['source'], string> = { news: 'News', engineering: 'Engineering' }

function dayText(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })
}

// Novedades de Anthropic. Si no hay red o falla la fuente, no ocupa lugar en el dashboard.
export function NewsPanel() {
  const [items, setItems] = useState<NewsItem[] | null>(null)

  useEffect(() => {
    let alive = true
    fetch('/api/news')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { items: NewsItem[] }) => { if (alive) setItems(d.items) })
      .catch(() => { if (alive) setItems([]) })
    return () => { alive = false }
  }, [])

  if (items && !items.length) return null
  const [first, ...rest] = items ?? []

  return (
    <section className="panel news-panel" aria-label="Novedades de Anthropic">
      <div className="panel-heading"><h3>Novedades de Anthropic</h3><a className="text-button" href="https://www.anthropic.com/news" target="_blank" rel="noreferrer">Ver todo <ExternalLink size={12} /></a></div>
      {!first
        ? <p className="news-loading">Cargando…</p>
        : <>
            <a className="news-main" href={first.url} target="_blank" rel="noreferrer">
              <span className="news-meta">{SOURCE_LABEL[first.source]} · {dayText(first.date)}</span>
              <strong>{first.title}</strong>
              {first.summary && <span className="news-summary">{first.summary}</span>}
            </a>
            <ul className="news-list">
              {rest.slice(0, 4).map((n) => <li key={n.url}><a href={n.url} target="_blank" rel="noreferrer"><span className="news-meta">{SOURCE_LABEL[n.source]} · {dayText(n.date)}</span><span>{n.title}</span></a></li>)}
            </ul>
          </>}
    </section>
  )
}

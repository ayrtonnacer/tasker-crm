'use client'

import { useMemo, useState } from 'react'
import { ArrowRight, BookOpen, ExternalLink, Pencil, Plus, Trash2, X, Check } from 'lucide-react'
import { CONTENT_STATUSES, uid, type ContentIdea, type ContentStatus } from '@/lib/game'
import { contentStats, moveIdea, nextStatus, workOrder } from '@/lib/content'
import { noteTitle, type WikiNote } from '@/lib/wiki'

type Props = {
  ideas: ContentIdea[]
  setIdeas: (fn: (cur: ContentIdea[]) => ContentIdea[]) => void
  wiki: WikiNote[]
  onOpenNote: (id: string) => void
  onNewScript: (title: string) => string
  today: string
}

type Draft = { id: string | null; title: string; channel: string; url: string; noteId: string; source?: string }

// Marca personal: ideas que salen de lo que aprendés y su camino hasta publicarse. El guion largo vive en la wiki.
export function ContentView({ ideas, setIdeas, wiki, onOpenNote, onNewScript, today }: Props) {
  const [draft, setDraft] = useState<Draft | null>(null)
  const [quick, setQuick] = useState('')
  const [showDone, setShowDone] = useState(false)
  const stats = useMemo(() => contentStats(ideas, today), [ideas, today])
  const ordered = useMemo(() => workOrder(ideas), [ideas])
  const noteOf = (id?: string) => (id ? wiki.find((n) => n.id === id) : undefined)

  const add = () => {
    const t = quick.trim()
    if (!t) return
    setIdeas((cur) => [...cur, { id: uid(), date: today, title: t, status: 'idea' }])
    setQuick('')
  }
  const move = (i: ContentIdea, status: ContentStatus) => setIdeas((cur) => cur.map((x) => (x.id === i.id ? moveIdea(x, status, today) : x)))
  const save = () => {
    const d = draft!
    if (!d.title.trim()) return
    const patch = { title: d.title.trim(), channel: d.channel.trim() || undefined, url: d.url.trim() || undefined, noteId: d.noteId || undefined }
    setIdeas((cur) => (d.id ? cur.map((x) => (x.id === d.id ? { ...x, ...patch } : x)) : [...cur, { id: uid(), date: today, status: 'idea', source: d.source, ...patch }]))
    setDraft(null)
  }

  return (
    <section className="view content-view">
      <div className="view-heading">
        <div><h2>Contenido</h2><p className="view-sub">Lo que aprendés trabajando es material para tu marca. Anotá la idea acá, escribí el guion en la wiki y llevala hasta publicarla.</p></div>
      </div>
      <div className="pipeline-head">
        <span>{ideas.length === 0 ? 'Todavía no anotaste ideas.' : <><b>{stats.pipeline}</b> en camino · <b>{stats.published30}</b> publicada{stats.published30 === 1 ? '' : 's'} en 30 días{stats.published30 > 0 && <> ({String(stats.perWeek).replace('.', ',')} por semana)</>}{stats.weeksSinceLast !== null && stats.weeksSinceLast >= 2 && <> · hace {stats.weeksSinceLast} semanas que no publicás</>}</>}</span>
      </div>
      <form className="quick-add" onSubmit={(e) => { e.preventDefault(); add() }}>
        <Plus />
        <input value={quick} onChange={(e) => setQuick(e.target.value)} placeholder="Una idea para contar… (Enter la anota)" aria-label="Nueva idea de contenido" maxLength={200} />
      </form>
      <ul className="content-list">
        {ordered.filter((i) => showDone || i.status !== 'publicado').map((i) => {
          const note = noteOf(i.noteId)
          const next = nextStatus(i.status)
          return (
            <li key={i.id}>
              <div className="content-main">
                <strong>{i.title}</strong>
                <small>
                  <span className={`status-pill content-${i.status}`}>{CONTENT_STATUSES.find((s) => s.id === i.status)!.label}</span>
                  {i.channel && <span>{i.channel}</span>}
                  {i.source && <span>{i.source}</span>}
                  {i.publishedAt && <span>publicada {i.publishedAt}</span>}
                  {i.url && <a href={i.url} target="_blank" rel="noreferrer noopener">link <ExternalLink size={11} /></a>}
                </small>
              </div>
              <div className="pipeline-actions">
                {note
                  ? <button className="ghost-button" onClick={() => onOpenNote(note.id)} title={noteTitle(note)}><BookOpen /> Guion</button>
                  : i.status !== 'publicado' && <button className="ghost-button" onClick={() => { const id = onNewScript(i.title); setIdeas((cur) => cur.map((x) => (x.id === i.id ? { ...x, noteId: id, status: x.status === 'idea' ? 'guion' : x.status } : x))) }} title="Crea una nota en la wiki para el guion"><Plus /> Guion</button>}
                {next && <button className="ghost-button" onClick={() => move(i, next)}>{CONTENT_STATUSES.find((s) => s.id === next)!.label} <ArrowRight /></button>}
                <button className="icon-button" onClick={() => setDraft({ id: i.id, title: i.title, channel: i.channel ?? '', url: i.url ?? '', noteId: i.noteId ?? '' })} aria-label={`Editar ${i.title}`} title="Editar"><Pencil /></button>
              </div>
            </li>
          )
        })}
      </ul>
      {ideas.some((i) => i.status === 'publicado') && <button className="text-button" onClick={() => setShowDone((v) => !v)}>{showDone ? 'Ocultar publicadas' : `Ver publicadas (${ideas.filter((i) => i.status === 'publicado').length})`}</button>}

      {draft && (
        <div className="modal-backdrop" onClick={() => setDraft(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setDraft(null)} aria-label="Cerrar"><X /></button>
            <h2>Editar idea</h2>
            <div className="form-grid">
              <label>Idea<input autoFocus value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></label>
              <div className="modal-fields two">
                <label>Canal<input value={draft.channel} onChange={(e) => setDraft({ ...draft, channel: e.target.value })} placeholder="LinkedIn, Instagram, YouTube…" /></label>
                <label>Link publicado<input type="url" value={draft.url} onChange={(e) => setDraft({ ...draft, url: e.target.value })} /></label>
              </div>
              <label>Nota con el guion<select value={draft.noteId} onChange={(e) => setDraft({ ...draft, noteId: e.target.value })}><option value="">Ninguna</option>{wiki.map((n) => <option key={n.id} value={n.id}>{noteTitle(n)}</option>)}</select></label>
            </div>
            <div className="modal-actions">
              <button className="ghost-button danger-text" onClick={() => { if (window.confirm('¿Borrar esta idea? La nota de la wiki no se toca.')) { setIdeas((cur) => cur.filter((x) => x.id !== draft.id)); setDraft(null) } }}><Trash2 /> Borrar</button>
              <button className="ghost-button" onClick={() => setDraft(null)}>Cancelar</button>
              <button className="primary-button" onClick={save}><Check /> Guardar</button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

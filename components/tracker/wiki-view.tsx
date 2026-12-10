'use client'

import { Fragment, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { ArrowLeft, Eye, FileUp, Link2, Pencil, Plus, Search, Star, Trash2 } from 'lucide-react'
import { resourceLinks, type Client, type Project } from '@/lib/game'
import { LinkChip } from './link-chip'
import { parseMarkdown, type Block, type Inline } from '@/lib/markdown'
import { insertMention, mentionAt, mentionMatches, backlinks, buildNote, filterNotes, findByTitle, migrateNote, noteScope, noteTitle, scopeFields, type Scope, parseNoteTags, snippet, tagCounts, wikiLinks, type WikiNote } from '@/lib/wiki'
import { AutoTextarea } from './memo'
import { parseImport, type RawFile } from '@/lib/import'
import { readZip } from '@/lib/zip'
import { linkLabel, linkMarkdown, loneUrl } from '@/lib/link-title'

type Props = { notes: WikiNote[]; setNotes: Dispatch<SetStateAction<WikiNote[]>>; projects: Project[]; clients: Client[]; focus?: { id: string; edit?: boolean } | null }

function Inlines({ items, onWiki, exists }: { items: Inline[]; onWiki: (title: string) => void; exists: (title: string) => boolean }) {
  return <>{items.map((x, i) => {
    switch (x.t) {
      case 'b': return <strong key={i}>{x.v}</strong>
      case 'i': return <em key={i}>{x.v}</em>
      case 'code': return <code key={i}>{x.v}</code>
      case 'link': { const host = /^https?:\/\//i.test(x.href) ? linkLabel(x.href) : null; return <a key={i} href={x.href} target="_blank" rel="noreferrer noopener" className={host ? 'wiki-ext' : undefined}>{host && /* eslint-disable-next-line @next/next/no-img-element */ <img src={`https://www.google.com/s2/favicons?domain=${host}&sz=32`} alt="" width={14} height={14} loading="lazy" />}{x.v}</a> }
      case 'wiki': return <button key={i} type="button" className={`wiki-link ${exists(x.v) ? '' : 'wiki-missing'}`} onClick={() => onWiki(x.v)} title={exists(x.v) ? 'Abrir nota' : 'No existe: tocá para crearla'}>{x.alias}</button>
      default: return <Fragment key={i}>{x.v}</Fragment>
    }
  })}</>
}

function Markdown({ blocks, onWiki, exists }: { blocks: Block[]; onWiki: (title: string) => void; exists: (title: string) => boolean }) {
  const inl = (items: Inline[]) => <Inlines items={items} onWiki={onWiki} exists={exists} />
  return <div className="wiki-md">{blocks.map((b, i) => {
    switch (b.t) {
      case 'h': { const H = `h${Math.min(6, b.level + 1)}` as 'h2'; return <H key={i}>{inl(b.inline)}</H> }
      case 'p': return <p key={i}>{inl(b.inline)}</p>
      case 'quote': return <blockquote key={i}>{inl(b.inline)}</blockquote>
      case 'hr': return <hr key={i} />
      case 'code': return <pre key={i}><code>{b.v}</code></pre>
      case 'ul':
      case 'ol': { const L = b.t; return <L key={i}>{b.items.map((it, j) => <li key={j} className={it.check !== undefined ? 'wiki-task' : ''}>{it.check !== undefined && <input type="checkbox" checked={it.check} readOnly aria-label={it.check ? 'Hecha' : 'Pendiente'} />}{inl(it.inline)}</li>)}</L> }
      case 'table': return <div key={i} className="wiki-table"><table><thead><tr>{b.head.map((c, j) => <th key={j}>{inl(c)}</th>)}</tr></thead><tbody>{b.rows.map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}>{inl(c)}</td>)}</tr>)}</tbody></table></div>
    }
  })}</div>
}

export function WikiView({ notes, setNotes, projects, clients, focus }: Props) {
  // `focus` llega cuando se abre una nota desde otra sección (timer, ficha de plataforma, memo).
  const [selected, setSelected] = useState<string | null>(focus?.id ?? null)
  const [editing, setEditing] = useState(!!focus?.edit)
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState<string | null>(null)
  const [scope, setScope] = useState<Scope>('all')
  const [tagsText, setTagsText] = useState<{ id: string; text: string } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')
  const [mention, setMention] = useState<{ start: number; caret: number; query: string; idx: number } | null>(null)
  const editRef = useRef<HTMLDivElement>(null)

  // Las notas nuevas o importadas quedan en el ámbito que estás mirando.
  const placement = scopeFields(scope === 'all' ? 'general' : scope)
  const list = useMemo(() => filterNotes(notes, { query, tag, scope }, projects), [notes, query, tag, scope, projects])
  const tags = useMemo(() => tagCounts(notes), [notes])
  const note = notes.find((n) => n.id === selected) ?? null
  const blocks = useMemo(() => (note ? parseMarkdown(note.body) : []), [note])
  const exists = (t: string) => !!findByTitle(notes, t)
  const clientOf = (p: Project) => clients.find((c) => c.id === p.clientId)?.name
  /** Dónde vive la nota, para mostrar: "Outlier · Webdev" o "Outlier". */
  const ownerLabel = (n: WikiNote) => {
    const p = n.projectId ? projects.find((x) => x.id === n.projectId) : undefined
    if (p) return [clientOf(p), p.name].filter(Boolean).join(' · ')
    return n.clientId ? clients.find((c) => c.id === n.clientId)?.name : undefined
  }
  // Opciones de ámbito: plataformas con sus proyectos debajo, después los proyectos personales.
  const scopeOptions = [
    ...clients.flatMap((c) => [{ value: `c:${c.id}` as Scope, label: c.name }, ...projects.filter((p) => p.clientId === c.id).map((p) => ({ value: `p:${p.id}` as Scope, label: `\u00a0\u00a0\u00a0${p.name}` }))]),
    ...projects.filter((p) => !p.clientId || !clients.some((c) => c.id === p.clientId)).map((p) => ({ value: `p:${p.id}` as Scope, label: `Personal · ${p.name}` })),
  ]

  // migrateNote normaliza (una nota con proyecto no guarda plataforma, sin campos vacíos): así el .md no cambia de más.
  const patch = (id: string, change: Partial<WikiNote>) => setNotes((cur) => cur.map((n) => (n.id === id ? migrateNote({ ...n, ...change, updated: new Date().toISOString() }) : n)))

  function create(init: { title?: string; body?: string; tags?: string[]; source?: string } = {}) {
    const n = buildNote({ ...init, ...placement })
    setNotes((cur) => [n, ...cur])
    setSelected(n.id)
    setEditing(true)
    return n
  }

  // Al pegar un link solo, queda el link y enseguida se reemplaza por [título](link), como en Notion.
  async function titleOnPaste(id: string, text: string) {
    const url = loneUrl(text)
    if (!url) return
    try {
      const res = await fetch(`/api/link-title?url=${encodeURIComponent(url)}`)
      const { title } = (await res.json()) as { title?: string | null }
      if (!title) return
      const md = linkMarkdown(title, url)
      if (md === url) return
      setNotes((cur) => cur.map((n) => {
        if (n.id !== id) return n
        let at = n.body.indexOf(url)
        while (at >= 0 && (n.body[at - 1] === '(' || /[^\s]/.test(n.body[at + url.length] ?? ' '))) at = n.body.indexOf(url, at + 1)
        if (at < 0) return n
        return migrateNote({ ...n, body: n.body.slice(0, at) + md + n.body.slice(at + url.length), updated: new Date().toISOString() })
      }))
    } catch { /* sin red: queda el link pelado */ }
  }

  function onBodyChange(e: React.ChangeEvent<HTMLTextAreaElement>, id: string) {
    patch(id, { body: e.target.value })
    const m = mentionAt(e.target.value, e.target.selectionStart)
    setMention(m ? { ...m, caret: e.target.selectionStart, idx: 0 } : null)
  }

  function pickMention(n: WikiNote) {
    if (!mention || !note) return
    const r = insertMention(note.body, mention.start, mention.caret, noteTitle(n))
    patch(note.id, { body: r.text })
    setMention(null)
    const ta = editRef.current?.querySelector('textarea')
    requestAnimationFrame(() => { ta?.focus(); ta?.setSelectionRange(r.caret, r.caret) })
  }

  function onBodyKey(e: React.KeyboardEvent<HTMLTextAreaElement>, options: WikiNote[]) {
    if (!mention || !options.length) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setMention({ ...mention, idx: (mention.idx + (e.key === 'ArrowDown' ? 1 : options.length - 1)) % options.length }) }
    else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); pickMention(options[Math.min(mention.idx, options.length - 1)]) }
    else if (e.key === 'Escape') { e.preventDefault(); setMention(null) }
  }

  function openWiki(title: string) {
    const target = findByTitle(notes, title)
    if (target) { setSelected(target.id); setEditing(false) } else create({ title })
  }

  async function importFiles(files: FileList | null) {
    if (!files?.length) return
    setMessage('Importando…')
    try {
      const raw: RawFile[] = []
      for (const f of Array.from(files)) {
        if (/\.zip$/i.test(f.name)) {
          if (f.size > 200_000_000) continue
          const dec = new TextDecoder()
          for (const e of await readZip(await f.arrayBuffer())) if (/\.(md|markdown|txt)$/i.test(e.path) && e.data.length < 2_000_000) raw.push({ path: e.path, text: dec.decode(e.data) })
        } else if (f.size < 2_000_000) raw.push({ path: f.name, text: await f.text() })
      }
      const { notes: added, skipped } = parseImport(raw, notes.map(noteTitle))
      // Las notas importadas quedan en el ámbito elegido (proyecto o general), salvo que se esté viendo toda la wiki.
      const placed = added.map((n) => migrateNote({ ...n, ...placement, source: n.source ?? (files.length === 1 ? files[0].name : undefined) }))
      if (placed.length) {
        setNotes((cur) => [...placed, ...cur])
        setSelected(placed.length === 1 ? placed[0].id : null)
        setEditing(false)
      }
      const sk = skipped.filter((x) => x.why !== 'ya existe en la wiki')
      const dup = skipped.length - sk.length
      setMessage([
        placed.length ? `Importé ${placed.length} nota${placed.length === 1 ? '' : 's'}.` : 'No encontré notas nuevas para importar.',
        dup ? `${dup} ya estaban.` : '',
        sk.length ? `Omití ${sk.length} que parecen tener claves o códigos: ${sk.slice(0, 4).map((x) => x.title).join(', ')}${sk.length > 4 ? '…' : ''}.` : '',
      ].filter(Boolean).join(' '))
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'No pude leer el archivo.')
    }
    if (fileRef.current) fileRef.current.value = ''
  }

  function remove(n: WikiNote) {
    if (!window.confirm(`¿Borrar “${noteTitle(n)}”?`)) return
    setNotes((cur) => cur.filter((x) => x.id !== n.id))
    setSelected(null)
  }

  const matches = mention && note ? mentionMatches(notes, mention.query, note.id) : []
  const back = note ? backlinks(notes, note) : []
  const out = note ? wikiLinks(note.body) : []

  return (
    <section className={`view wiki ${note ? 'wiki-open' : ''}`}>
      <aside className="wiki-side">
        <div className="wiki-actions">
          <label className="wiki-search"><Search /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar en la wiki" aria-label="Buscar en la wiki" /></label>
          <button className="primary-button" onClick={() => create()}><Plus /> Nota</button>
          <button className="icon-button" onClick={() => fileRef.current?.click()} title="Importar: el .zip del export de Notion (Markdown y CSV) o archivos .md" aria-label="Importar notas"><FileUp /></button>
          <input ref={fileRef} type="file" accept=".zip,.md,.markdown,.txt,text/markdown,text/plain,application/zip" multiple hidden onChange={(e) => void importFiles(e.target.files)} />
        </div>
        {scopeOptions.length > 0 && <select className="wiki-scope" value={scope} onChange={(e) => setScope(e.target.value as Scope)} aria-label="Ámbito">
          <option value="all">Toda la wiki</option>
          <option value="general">General (sin plataforma)</option>
          {scopeOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>}
        {tags.length > 0 && <div className="wiki-tags">{tags.slice(0, 24).map(([t, n]) => <button key={t} className={`chip ${tag === t ? 'chip-on' : ''}`} onClick={() => setTag(tag === t ? null : t)}>{t} <small>{n}</small></button>)}</div>}
        {message && <p className="wiki-msg" role="status">{message}</p>}
        <div className="wiki-list">
          {list.length === 0 && <p className="empty-list">{notes.length === 0 ? 'Todavía no hay notas. Creá una, pegá un artículo en una nota nueva o importá tu Notion con el botón de arriba (Export → Markdown y CSV, con subpáginas, y subí el .zip).' : 'Nada coincide con ese filtro.'}</p>}
          {list.map((n) => (
            <button key={n.id} className={`wiki-item ${n.id === selected ? 'wiki-item-on' : ''}`} onClick={() => { setSelected(n.id); setEditing(false) }}>
              <strong>{n.pinned && <Star className="wiki-star" />}{noteTitle(n)}</strong>
              <span>{snippet(n.body, query)}</span>
              {(n.tags.length > 0 || ownerLabel(n)) && <small>{[ownerLabel(n), ...n.tags].filter(Boolean).join(' · ')}</small>}
            </button>
          ))}
        </div>
      </aside>

      <article className="wiki-main">
        {!note && <div className="wiki-empty"><p>Elegí una nota o creá una nueva.</p><p className="muted">Tip: escribí <code>[[Título de otra nota]]</code> para enlazar notas entre sí; después aparecen los backlinks.</p></div>}
        {note && <>
          <div className="wiki-bar">
            <button className="text-button wiki-back" onClick={() => setSelected(null)}><ArrowLeft /> Wiki</button>
            <span className="wiki-bar-spacer" />
            <button className="icon-button" onClick={() => patch(note.id, { pinned: !note.pinned })} title={note.pinned ? 'Quitar de favoritas' : 'Agregar a favoritas'} aria-label={note.pinned ? 'Quitar de favoritas' : 'Agregar a favoritas'} aria-pressed={!!note.pinned}><Star className={note.pinned ? 'star-on' : ''} /></button>
            <button className="ghost-button" onClick={() => setEditing((e) => !e)}>{editing ? <><Eye /> Ver</> : <><Pencil /> Editar</>}</button>
            <button className="icon-button danger" onClick={() => remove(note)} title="Borrar nota" aria-label="Borrar nota"><Trash2 /></button>
          </div>
          {editing ? <div className="wiki-edit" ref={editRef}>
            <input className="wiki-title-input" autoFocus={!note.title && !note.body} value={note.title} onChange={(e) => patch(note.id, { title: e.target.value })} placeholder="Título" aria-label="Título" maxLength={140} />
            <div className="wiki-meta-edit">
              <label>Etiquetas<input value={tagsText?.id === note.id ? tagsText.text : note.tags.join(', ')} onChange={(e) => { setTagsText({ id: note.id, text: e.target.value }); patch(note.id, { tags: parseNoteTags(e.target.value) }) }} onBlur={() => setTagsText(null)} placeholder="claude, prompts, webdev" /></label>
              <label>Pertenece a<select value={noteScope(note)} onChange={(e) => patch(note.id, scopeFields(e.target.value as Scope))}>
                <option value="general">General</option>
                {scopeOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select></label>
            </div>
            <AutoTextarea className="wiki-body-input" max={900} value={note.body} onChange={(e) => onBodyChange(e, note.id)} onKeyDown={(e) => onBodyKey(e, matches)} onBlur={() => setTimeout(() => setMention(null), 150)} placeholder="Escribí o pegá en markdown: # títulos, listas, `código`, @ para enlazar otra nota…" aria-label="Contenido" onPaste={(e) => titleOnPaste(note.id, e.clipboardData.getData('text'))} />
            {mention && matches.length > 0 && <ul className="wiki-mention" role="listbox" aria-label="Enlazar nota">
              <li className="wiki-mention-h">Enlazar a una nota</li>
              {matches.map((n, i) => <li key={n.id} role="option" aria-selected={i === mention.idx}><button type="button" className={i === mention.idx ? 'on' : ''} onMouseDown={(e) => { e.preventDefault(); pickMention(n) }}>{n.pinned && <Star />}<span>{noteTitle(n)}</span><small>{ownerLabel(n) ?? 'General'}</small></button></li>)}
            </ul>}
          </div> : <div className="wiki-read">
            <h1>{noteTitle(note)}</h1>
            <p className="wiki-meta">{[ownerLabel(note), ...note.tags.map((t) => `#${t}`), note.updated && `editada ${note.updated.slice(0, 10)}`].filter(Boolean).join(' · ')}</p>
            {(() => {
              // Los links del proyecto (Instrucciones, Slack, manual…) viajan con la nota.
              const p = projects.find((x) => x.id === note.projectId)
              const links = p ? resourceLinks(p, clients.find((c) => c.id === p.clientId)) : note.clientId ? clients.find((c) => c.id === note.clientId)?.links ?? [] : []
              return links.length > 0 ? <div className="wiki-project-links">{links.map((l, i) => <LinkChip key={i} link={l} />)}</div> : null
            })()}
            {note.body.trim() ? <Markdown blocks={blocks} onWiki={openWiki} exists={exists} /> : <p className="muted">Nota vacía. Tocá Editar para escribir.</p>}
          </div>}
          {(back.length > 0 || out.length > 0) && !editing && <div className="wiki-links">
            {out.length > 0 && <div><h4><Link2 /> Enlaza a</h4>{out.map((t) => <button key={t} className={`wiki-link ${exists(t) ? '' : 'wiki-missing'}`} onClick={() => openWiki(t)}>{t}</button>)}</div>}
            {back.length > 0 && <div><h4><Link2 /> Mencionada en</h4>{back.map((n) => <button key={n.id} className="wiki-link" onClick={() => setSelected(n.id)}>{noteTitle(n)}</button>)}</div>}
          </div>}
        </>}
      </article>
    </section>
  )
}

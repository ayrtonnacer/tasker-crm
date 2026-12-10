// Wiki: notas en markdown con categorías, proyecto opcional y enlaces [[Título]] entre notas.
// Lógica pura: la vista sólo muestra. Los enlaces dan backlinks y un grafo (base para una vista de nodos).

export type WikiNote = {
  id: string
  title: string
  body: string // markdown
  tags: string[] // categorías / etiquetas libres
  projectId: string | null // proyecto al que pertenece
  clientId?: string | null // o plataforma entera (si no hay proyecto); ninguno = general
  pinned?: boolean
  created: string // YYYY-MM-DD
  updated: string // ISO
  source?: string // de dónde vino (link o "Claude")
}

export function migrateNote(n: Partial<WikiNote> & { id: string }): WikiNote {
  return {
    id: n.id,
    title: n.title ?? '',
    body: n.body ?? '',
    tags: Array.isArray(n.tags) ? n.tags.filter((t) => typeof t === 'string') : [],
    projectId: n.projectId ?? null,
    ...(!n.projectId && n.clientId ? { clientId: n.clientId } : {}),
    ...(n.pinned ? { pinned: true } : {}),
    created: n.created ?? (n.updated ?? '').slice(0, 10),
    updated: n.updated ?? '',
    ...(n.source ? { source: n.source } : {}),
  }
}

export function buildNote(input: { title?: string; body?: string; tags?: string[]; projectId?: string | null; clientId?: string | null; source?: string }, now = new Date()): WikiNote {
  const iso = now.toISOString()
  return migrateNote({ id: `w${now.getTime().toString(36)}${Math.random().toString(36).slice(2, 6)}`, title: input.title ?? '', body: input.body ?? '', tags: input.tags ?? [], projectId: input.projectId ?? null, clientId: input.clientId ?? null, source: input.source, created: iso.slice(0, 10), updated: iso })
}

export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

export const noteTitle = (n: WikiNote) => n.title.trim() || firstLine(n.body) || 'Sin título'
function firstLine(body: string) {
  const l = body.split('\n').find((x) => x.trim())
  return l ? l.replace(/^#+\s*/, '').trim().slice(0, 80) : ''
}

/** Títulos entre [[ ]] que aparecen en el texto (sin repetir; acepta [[Título|alias]]). */
export function wikiLinks(body: string): string[] {
  const out = new Set<string>()
  for (const m of body.matchAll(/\[\[([^\]\n]+?)\]\]/g)) out.add(m[1].split('|')[0].trim())
  return [...out].filter(Boolean)
}

/** Nota a la que apunta un [[título]] (ignora mayúsculas y tildes). */
export function findByTitle(notes: WikiNote[], title: string): WikiNote | undefined {
  const t = norm(title)
  return notes.find((n) => norm(noteTitle(n)) === t)
}

/** Notas que enlazan a `note`. */
export function backlinks(notes: WikiNote[], note: WikiNote): WikiNote[] {
  const mine = norm(noteTitle(note))
  return notes.filter((n) => n.id !== note.id && wikiLinks(n.body).some((l) => norm(l) === mine))
}

export type Graph = { nodes: { id: string; title: string; tags: string[]; projectId: string | null; degree: number }[]; edges: { from: string; to: string }[] }

/** Grafo de notas: un nodo por nota y una arista por cada [[enlace]] que resuelve a otra nota. */
export function buildGraph(notes: WikiNote[]): Graph {
  const edges: Graph['edges'] = []
  const seen = new Set<string>()
  for (const n of notes) {
    for (const l of wikiLinks(n.body)) {
      const to = findByTitle(notes, l)
      const key = to ? `${n.id}>${to.id}` : ''
      if (to && to.id !== n.id && !seen.has(key)) { seen.add(key); edges.push({ from: n.id, to: to.id }) }
    }
  }
  const degree = new Map<string, number>()
  edges.forEach((e) => { degree.set(e.from, (degree.get(e.from) ?? 0) + 1); degree.set(e.to, (degree.get(e.to) ?? 0) + 1) })
  return { nodes: notes.map((n) => ({ id: n.id, title: noteTitle(n), tags: n.tags, projectId: n.projectId, degree: degree.get(n.id) ?? 0 })), edges }
}

// ---------- a qué pertenece una nota ----------
// Tres niveles y nada más: general, una plataforma entera o un proyecto. Lo demás se organiza con etiquetas y [[enlaces]].
export type Scope = 'all' | 'general' | `c:${string}` | `p:${string}`
type ProjectRef = { id: string; clientId: string | null }

export const noteScope = (n: WikiNote): Scope => (n.projectId ? `p:${n.projectId}` : n.clientId ? `c:${n.clientId}` : 'general')
export const scopeFields = (s: Scope): { projectId: string | null; clientId: string | null } =>
  s.startsWith('p:') ? { projectId: s.slice(2), clientId: null } : s.startsWith('c:') ? { projectId: null, clientId: s.slice(2) } : { projectId: null, clientId: null }

/** ¿La nota entra en el ámbito? Una plataforma incluye las notas de sus proyectos. */
export function inScope(n: WikiNote, scope: Scope, projects: ProjectRef[]): boolean {
  if (scope === 'all') return true
  if (scope === 'general') return !n.projectId && !n.clientId
  if (scope.startsWith('p:')) return n.projectId === scope.slice(2)
  const c = scope.slice(2)
  return n.clientId === c || (!!n.projectId && projects.some((p) => p.id === n.projectId && p.clientId === c))
}

const byPinThenRecent = (a: WikiNote, b: WikiNote) => Number(!!b.pinned) - Number(!!a.pinned) || b.updated.localeCompare(a.updated)

/** Lo que conviene tener a mano al trabajar en un proyecto: sus notas y las de su plataforma. */
export function notesForProject(notes: WikiNote[], projectId: string | null, projects: ProjectRef[]): WikiNote[] {
  if (!projectId) return []
  const clientId = projects.find((p) => p.id === projectId)?.clientId ?? null
  return notes.filter((n) => n.projectId === projectId || (!!clientId && !n.projectId && n.clientId === clientId)).sort(byPinThenRecent)
}

export type WikiFilter = { query: string; tag: string | null; scope: Scope }

/** Filtra y ordena: primero las fijadas, después las más recientes. La búsqueda mira título, etiquetas y texto. */
export function filterNotes(notes: WikiNote[], f: WikiFilter, projects: ProjectRef[] = []): WikiNote[] {
  const q = norm(f.query)
  return notes
    .filter((n) => (f.tag === null || n.tags.includes(f.tag)) && inScope(n, f.scope, projects))
    .filter((n) => !q || norm(`${n.title} ${n.tags.join(' ')} ${n.body}`).includes(q))
    .sort(byPinThenRecent)
}

/** Pasa el memo de una tarea a una nota de la wiki: la nota queda con el texto y el memo, con el enlace (sin duplicar). */
export function memoToNote(input: { name: string; note: string; projectId: string | null; existing: WikiNote[]; date?: string }, now = new Date()) {
  const base = input.name.trim() || `Memo ${input.date ?? now.toISOString().slice(0, 10)}`
  let title = base
  for (let i = 2; findByTitle(input.existing, title); i++) title = `${base} (${i})`
  const note = buildNote({ title, body: input.note.trim(), projectId: input.projectId, tags: ['memo'] }, now)
  return { note, memo: `Pasado a la wiki: [[${title}]]` }
}

/** Etiquetas usadas, de la más a la menos frecuente. */
export function tagCounts(notes: WikiNote[]): [string, number][] {
  const c = new Map<string, number>()
  notes.forEach((n) => n.tags.forEach((t) => c.set(t, (c.get(t) ?? 0) + 1)))
  return [...c.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
}

export const parseNoteTags = (s: string) => [...new Set(s.split(',').map((t) => t.trim()).filter(Boolean))]

/** Fragmento del texto alrededor de la búsqueda, para la lista de resultados. */
export function snippet(body: string, query: string, len = 110): string {
  const flat = body.replace(/[#>*`_\[\]]/g, '').replace(/\s+/g, ' ').trim()
  const i = query.trim() ? norm(flat).indexOf(norm(query)) : -1
  const start = i > 30 ? i - 30 : 0
  return (start ? '…' : '') + flat.slice(start, start + len) + (flat.length > start + len ? '…' : '')
}

/** Lee un .md suelto (de Claude, Notion u Obsidian): título del frontmatter o del primer `# `, y etiquetas del frontmatter. */
export function importMarkdown(text: string, fileName = ''): { title: string; body: string; tags: string[] } {
  let body = text.replace(/^﻿/, '').replace(/\r\n/g, '\n')
  let title = ''
  let tags: string[] = []
  const fm = body.match(/^---\n([\s\S]*?)\n---\n?/)
  if (fm) {
    body = body.slice(fm[0].length)
    const t = fm[1].match(/^title:\s*(.+)$/m)
    if (t) title = t[1].trim().replace(/^["']|["']$/g, '')
    const tg = fm[1].match(/^tags:\s*\[?(.*?)\]?\s*$/m)
    if (tg && tg[1]) tags = parseNoteTags(tg[1].replace(/["']/g, ''))
    else {
      const list = fm[1].match(/^tags:\s*\n((?:\s*-\s*.+\n?)+)/m)
      if (list) tags = parseNoteTags(list[1].split('\n').map((l) => l.replace(/^\s*-\s*/, '')).join(','))
    }
  }
  if (!title) {
    const h = body.match(/^\s*#\s+(.+)\n?/)
    if (h) { title = h[1].trim(); body = body.slice(body.indexOf(h[0]) + h[0].length) }
  }
  if (!title && fileName) title = fileName.replace(/\.(md|markdown|txt)$/i, '').replace(/[-_]+/g, ' ').trim()
  return { title, body: body.replace(/^\n+/, '').replace(/\s+$/, ''), tags }
}

/**
 * Si se borró el proyecto de una nota, la nota sube a la plataforma que tenía el proyecto (si sigue existiendo);
 * si se borró la plataforma, pasa a General. Así ninguna nota se pierde ni queda fuera de los filtros.
 * `previous`: los proyectos antes del cambio, para saber de qué plataforma era el proyecto borrado.
 */
export function fixOrphans(notes: WikiNote[], projects: ProjectRef[], clientIds: string[], previous: ProjectRef[] = []): WikiNote[] {
  const ps = new Set(projects.map((p) => p.id))
  const cs = new Set(clientIds)
  let changed = false
  const out = notes.map((n) => {
    if (n.projectId && !ps.has(n.projectId)) {
      changed = true
      const owner = previous.find((p) => p.id === n.projectId)?.clientId
      return migrateNote({ ...n, projectId: null, clientId: owner && cs.has(owner) ? owner : null })
    }
    if (!n.projectId && n.clientId && !cs.has(n.clientId)) {
      changed = true
      return migrateNote({ ...n, clientId: null })
    }
    return n
  })
  return changed ? out : notes
}

/** "@algo" justo antes del cursor (al empezar o tras un espacio): dónde empieza y qué se escribió. */
export function mentionAt(text: string, caret: number): { start: number; query: string } | null {
  const m = /(?:^|[\s(])@([^\s@\[\]]{0,40})$/.exec(text.slice(0, caret))
  if (!m) return null
  return { start: caret - m[1].length - 1, query: m[1] }
}

/** Reemplaza "@consulta" por [[Título]] y devuelve el texto y dónde queda el cursor. */
export function insertMention(text: string, start: number, caret: number, title: string): { text: string; caret: number } {
  const link = `[[${title}]]`
  return { text: text.slice(0, start) + link + text.slice(caret), caret: start + link.length }
}

/** Notas que coinciden con lo escrito tras la "@" (por título), las más recientes primero. */
export function mentionMatches(notes: WikiNote[], query: string, exceptId?: string, limit = 6): WikiNote[] {
  const q = norm(query)
  return notes
    .filter((n) => n.id !== exceptId && noteTitle(n).trim() && norm(noteTitle(n)).includes(q))
    .sort(byPinThenRecent)
    .slice(0, limit)
}

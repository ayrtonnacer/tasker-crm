import { describe, expect, it } from 'vitest'
import { insertMention, mentionAt, mentionMatches, buildGraph, backlinks, filterNotes, importMarkdown, inScope, memoToNote, migrateNote, noteScope, notesForProject, scopeFields, snippet, wikiLinks } from '../wiki'
import { parseMarkdown, parseInline } from '../markdown'
import { mergeConflict, parseFiles, serialize, type AppData } from '../sync'

const note = (id: string, title: string, body = '', extra = {}) => migrateNote({ id, title, body, created: '2026-11-01', updated: `2026-11-0${id.length}T10:00:00.000Z`, ...extra })
const empty: AppData = { tasks: [], clients: [], projects: [], payments: [], goal: null, plan: [], routines: [], wiki: [] }

describe('enlaces y grafo', () => {
  const a = note('a', 'Claude Code', 'Ver [[Prompts]] y [[prompts|mis prompts]] y [[Inexistente]]')
  const b = note('bb', 'Prompts', 'Vuelve a [[Claude Code]]')
  it('extrae los títulos sin repetir', () => expect(wikiLinks(a.body)).toEqual(['Prompts', 'prompts', 'Inexistente']))
  it('backlinks ignoran mayúsculas y tildes', () => expect(backlinks([a, b], b).map((n) => n.id)).toEqual(['a']))
  it('el grafo sólo une notas que existen', () => {
    const g = buildGraph([a, b])
    expect(g.edges).toEqual([{ from: 'a', to: 'bb' }, { from: 'bb', to: 'a' }])
    expect(g.nodes.find((n) => n.id === 'a')!.degree).toBe(2)
  })
})

describe('búsqueda', () => {
  const notes = [note('a', 'Webdev', 'rúbrica de evaluación', { tags: ['trabajo'] }), note('bb', 'Música', 'playlist', { pinned: true })]
  it('busca sin tildes en título, etiquetas y texto', () => {
    expect(filterNotes(notes, { query: 'rubrica', tag: null, scope: 'all' }).map((n) => n.id)).toEqual(['a'])
    expect(filterNotes(notes, { query: '', tag: 'trabajo', scope: 'all' }).map((n) => n.id)).toEqual(['a'])
  })
  it('las fijadas van primero', () => expect(filterNotes(notes, { query: '', tag: null, scope: 'all' })[0].id).toBe('bb'))
  it('snippet centra el resultado', () => expect(snippet('x'.repeat(100) + ' aguja ' + 'y'.repeat(100), 'aguja')).toContain('aguja'))
})

describe('importar markdown', () => {
  it('lee frontmatter y título', () => {
    const r = importMarkdown('---\ntitle: "Buenas prácticas"\ntags: [claude, prompts]\n---\n\n# Otro\ntexto')
    expect(r).toEqual({ title: 'Buenas prácticas', body: '# Otro\ntexto', tags: ['claude', 'prompts'] })
  })
  it('usa el primer # y el nombre de archivo como respaldo', () => {
    expect(importMarkdown('# Hola\n\ncuerpo').title).toBe('Hola')
    expect(importMarkdown('cuerpo', 'mi-nota.md').title).toBe('mi nota')
  })
})

describe('markdown', () => {
  it('no deja pasar urls peligrosas', () => expect(parseInline('[x](javascript:alert)')).toEqual([{ t: 'text', v: 'x' }]))
  it('parsea bloques', () => {
    const b = parseMarkdown('# T\n\n- [x] a\n- b\n\n```js\ncode\n```\n\n| a | b |\n|---|---|\n| 1 | 2 |')
    expect(b.map((x) => x.t)).toEqual(['h', 'ul', 'code', 'table'])
  })
})

describe('sincronización de la wiki', () => {
  const n = note('w1', 'Claude Code', '# Sección\n\ntexto con [[Otra]]', { tags: ['claude'] })
  it('ida y vuelta sin perder nada', () => {
    const files = serialize({ ...empty, wiki: [n] })
    expect(files['wiki/w1.md']).toMatch(/^# Claude Code/)
    expect(parseFiles(files).data.wiki).toEqual([n])
  })
  it('lee un .md suelto como nota', () => {
    const w = parseFiles({ 'wiki/guia-claude.md': '---\ndate: 2026-12-01\ntags: [claude]\n---\n# Guía\n\nhola' }).data.wiki!
    expect(w[0]).toMatchObject({ id: 'guia-claude', title: 'Guía', body: 'hola', tags: ['claude'], updated: '2026-12-01' })
  })
  it('un repo sin wiki no pisa la local', () => expect(parseFiles({ 'metas.md': '<!-- tasker:data\n{"goal":null,"plan":[],"routines":[]}\n-->' }).data.wiki).toBeUndefined())
  it('ante un conflicto gana la más reciente', () => {
    const old = serialize({ ...empty, wiki: [{ ...n, body: 'viejo', updated: '2026-11-01T00:00:00.000Z' }] })['wiki/w1.md']
    const mine = serialize({ ...empty, wiki: [{ ...n, body: 'nuevo', updated: '2026-12-01T00:00:00.000Z' }] })['wiki/w1.md']
    expect(parseFiles({ 'wiki/w1.md': mergeConflict('wiki/w1.md', mine, old)! }).data.wiki![0].body).toBe('nuevo')
    expect(parseFiles({ 'wiki/w1.md': mergeConflict('wiki/w1.md', old, mine)! }).data.wiki![0].body).toBe('nuevo')
  })
})

describe('a qué pertenece una nota', () => {
  const projects = [{ id: 'p1', clientId: 'c1' }, { id: 'p2', clientId: 'c2' }, { id: 'p3', clientId: null }]
  const general = note('g', 'General')
  const outlier = note('o', 'Cómo pagan en Outlier', '', { clientId: 'c1' })
  const proyecto = note('pp', 'Guía del proyecto', '', { projectId: 'p1' })
  const otro = note('x', 'Otro', '', { projectId: 'p2' })
  const all = [general, outlier, proyecto, otro]

  it('nota con proyecto ignora la plataforma (un solo dueño)', () => {
    expect(migrateNote({ id: 'z', projectId: 'p1', clientId: 'c1' }).clientId).toBeUndefined()
    expect(noteScope(proyecto)).toBe('p:p1')
    expect(scopeFields('c:c1')).toEqual({ projectId: null, clientId: 'c1' })
  })
  it('la plataforma incluye las notas de sus proyectos', () => {
    expect(all.filter((n) => inScope(n, 'c:c1', projects)).map((n) => n.id)).toEqual(['o', 'pp'])
    expect(all.filter((n) => inScope(n, 'general', projects)).map((n) => n.id)).toEqual(['g'])
  })
  it('al trabajar en un proyecto se ven sus notas y las de su plataforma', () => {
    expect(notesForProject(all, 'p1', projects).map((n) => n.id).sort()).toEqual(['o', 'pp'])
    expect(notesForProject(all, 'p3', projects)).toEqual([])
    expect(notesForProject(all, null, projects)).toEqual([])
  })
  it('memo → wiki: la nota se lleva el texto y el memo queda con el enlace', () => {
    const r = memoToNote({ name: 'Guía del proyecto', note: '  pasos  ', projectId: 'p1', existing: all })
    expect(r.note).toMatchObject({ title: 'Guía del proyecto (2)', body: 'pasos', projectId: 'p1', tags: ['memo'] })
    expect(r.memo).toBe('Pasado a la wiki: [[Guía del proyecto (2)]]')
    expect(memoToNote({ name: '', note: 'x', projectId: null, existing: [], date: '2026-12-01' }).note.title).toBe('Memo 2026-12-01')
  })
})

describe('notas huérfanas', () => {
  it('proyecto borrado → su plataforma; plataforma borrada → General; sin cambios devuelve la misma lista', async () => {
    const { fixOrphans } = await import('../wiki')
    const ns = [note('a', 'A', '', { projectId: 'p1' }), note('bb', 'B', '', { clientId: 'c1' }), note('ccc', 'C')]
    const before = [{ id: 'p1', clientId: 'c1' }]
    expect(fixOrphans(ns, before, ['c1'])).toBe(ns)
    expect(fixOrphans(ns, [], ['c1'], before).map((n) => [n.projectId, n.clientId ?? null])).toEqual([[null, 'c1'], [null, 'c1'], [null, null]])
    expect(fixOrphans(ns, [], [], before).map((n) => [n.projectId, n.clientId ?? null])).toEqual([[null, null], [null, null], [null, null]])
  })
})

describe('menciones con @', () => {
  it('detecta @ antes del cursor', () => {
    expect(mentionAt('hola @stu', 9)).toEqual({ start: 5, query: 'stu' })
    expect(mentionAt('@', 1)).toEqual({ start: 0, query: '' })
    expect(mentionAt('mail a@b', 8)).toBeNull()
    expect(mentionAt('hola @stu y más', 15)).toBeNull()
  })
  it('inserta el enlace', () => {
    expect(insertMention('ver @stu hoy', 4, 8, 'Study log')).toEqual({ text: 'ver [[Study log]] hoy', caret: 17 })
  })
  it('filtra por título, sin la nota actual', () => {
    const ns = [note('a', 'Study log', ''), note('b', 'Studio', ''), note('c', 'Otra', '')]
    expect(mentionMatches(ns, 'stu', 'b').map((n) => n.id)).toEqual(['a'])
  })
})

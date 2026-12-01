// Importar notas: .md sueltos (Claude, Obsidian) y el export de Notion ("Markdown y CSV", con subpáginas).
// Del export de Notion se aprovecha: título, propiedades (Category → etiquetas, URL → fuente, Created time → fecha),
// los links entre páginas (pasan a [[enlaces]]) y la jerarquía de subpáginas (la hija queda enlazada a su madre).
import { buildNote, importMarkdown, norm, parseNoteTags, type WikiNote } from './wiki'

export type RawFile = { path: string; text: string }
export type ImportResult = { notes: WikiNote[]; skipped: { title: string; why: string }[] }

const ID = /\s+[0-9a-f]{32}$/i
const stripId = (s: string) => s.replace(ID, '').trim()
const baseName = (path: string) => stripId(decodeURIComponent(path.split('/').pop() ?? '').replace(/\.(md|markdown|txt)$/i, ''))

// Pinta de contener claves o códigos: esas notas no se importan (la wiki se sincroniza con GitHub).
const SECRET_TITLE = /\b(api[ _-]?keys?|tokens?|contrase(ñ|n)as?|passwords?|secretos?|secrets?|c(ó|o)digos? de (seguridad|autenticaci(ó|o)n|recuperaci(ó|o)n)|2fa|recovery codes?)\b/i
const SECRET_BODY = /\b(sk-[A-Za-z0-9_-]{20,}|gsk_[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|xox[bp]-[A-Za-z0-9-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/

const PROP_KEY = /^(Category|Tags?|Created time|Created|Last edited time|URL|Doc name|Type|Status|Date|Created by|Last edited by)(?: \(\d+\))*(?: \d+)?$/

/** Quita del principio las líneas de propiedades que Notion pone bajo el título (`Category: prompt, agentes`). */
function takeProps(body: string) {
  const lines = body.split('\n')
  const props: Record<string, string> = {}
  let i = 0
  while (i < lines.length && !lines[i].trim() && i < 1) i++
  let any = false
  while (i < lines.length) {
    const m = lines[i].match(/^([^:\n]{1,40}):[ \t]*(.*)$/)
    if (!m || !PROP_KEY.test(m[1])) break
    const key = m[1].replace(/ \(\d+\)| \d+$/g, '')
    props[key] = props[key] ? `${props[key]}, ${m[2]}` : m[2]
    any = true
    i++
  }
  return any ? { props, body: lines.slice(i).join('\n').replace(/^\n+/, '') } : { props, body }
}

const toDay = (s: string) => {
  const t = Date.parse(s)
  return Number.isNaN(t) ? '' : new Date(t).toISOString().slice(0, 10)
}

export function parseImport(files: RawFile[], existingTitles: string[] = []): ImportResult {
  type Draft = { path: string; title: string; body: string; tags: string[]; source?: string; created: string }
  const drafts: Draft[] = []
  const skipped: ImportResult['skipped'] = []
  for (const f of files) {
    if (!/\.(md|markdown|txt)$/i.test(f.path)) continue
    const imp = importMarkdown(f.text, baseName(f.path))
    const { props, body } = takeProps(imp.body)
    const title = stripId(imp.title)
    const tags = [...new Set([...imp.tags, ...parseNoteTags(props.Category ?? ''), ...parseNoteTags(props.Tags ?? '')])]
    const source = /^https?:\/\//.test(props.URL ?? '') ? props.URL : undefined
    drafts.push({ path: f.path, title, body, tags, source, created: toDay(props['Created time'] ?? props.Created ?? '') })
  }

  const seen = new Set(existingTitles.map(norm))
  const kept: Draft[] = []
  for (const d of drafts) {
    const name = d.title || baseName(d.path)
    if (!d.title && !d.body.trim()) continue
    if (SECRET_TITLE.test(name) || SECRET_BODY.test(d.body)) { skipped.push({ title: name, why: 'parece tener claves o códigos' }); continue }
    if (seen.has(norm(name))) { skipped.push({ title: name, why: 'ya existe en la wiki' }); continue }
    seen.add(norm(name))
    kept.push({ ...d, title: name })
  }

  const byTitle = new Set(kept.map((d) => norm(d.title)))
  const notes = kept.map((d, i) => {
    // Links entre páginas del export → [[enlaces]]; lo que no se importó queda como texto; las imágenes locales no viajan.
    let body = d.body
      .replace(/!\[([^\]]*)\]\((?!https?:)[^)]*\)/g, (_m, alt) => `*(imagen no importada${alt ? `: ${alt}` : ''})*`)
      .replace(/\[([^\]]*)\]\(((?!https?:)[^)]*?\.md)\)/g, (_m, label, href) => {
        const t = baseName(href)
        if (!byTitle.has(norm(t))) return label || t
        return !label || norm(label) === norm(t) ? `[[${t}]]` : `[[${t}|${label}]]`
      })
    // Subpágina: queda enlazada a su página madre (la carpeta con su nombre).
    const parts = d.path.split('/')
    const parent = parts.length > 1 ? stripId(decodeURIComponent(parts[parts.length - 2])) : ''
    if (parent && byTitle.has(norm(parent)) && norm(parent) !== norm(d.title)) body = `Parte de [[${parent}]]\n\n${body}`
    const note = buildNote({ title: d.title, body, tags: d.tags, source: d.source }, new Date(Date.now() + i))
    return d.created ? { ...note, created: d.created, updated: `${d.created}T12:00:00.000Z` } : note
  })
  return { notes, skipped }
}

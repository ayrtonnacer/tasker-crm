// Markdown mínimo a un árbol de datos (sin HTML crudo): la vista lo dibuja con elementos de React, así que
// lo pegado nunca se ejecuta. Soporta títulos, listas (con tareas), citas, código, tablas, líneas, links y [[enlaces]].

export type Inline =
  | { t: 'text'; v: string }
  | { t: 'b' | 'i' | 'code'; v: string }
  | { t: 'link'; v: string; href: string }
  | { t: 'wiki'; v: string; alias: string }

export type Block =
  | { t: 'h'; level: number; inline: Inline[] }
  | { t: 'p'; inline: Inline[] }
  | { t: 'quote'; inline: Inline[] }
  | { t: 'ul' | 'ol'; items: { inline: Inline[]; check?: boolean }[] }
  | { t: 'code'; lang: string; v: string }
  | { t: 'hr' }
  | { t: 'table'; head: Inline[][]; rows: Inline[][][] }

const SAFE_URL = /^(https?:\/\/|mailto:|\/|#)/i

export function parseInline(s: string): Inline[] {
  const out: Inline[] = []
  const re = /\[\[([^\]\n]+?)\]\]|`([^`\n]+)`|\*\*([^*\n]+)\*\*|__([^_\n]+)__|\[([^\]\n]+)\]\(([^)\s]+)\)|(?<![\w*])\*([^*\n]+)\*(?!\w)|(https?:\/\/[^\s<>)]+)/g
  let last = 0
  for (const m of s.matchAll(re)) {
    if (m.index > last) out.push({ t: 'text', v: s.slice(last, m.index) })
    if (m[1] !== undefined) { const [target, alias] = m[1].split('|'); out.push({ t: 'wiki', v: target.trim(), alias: (alias ?? target).trim() }) }
    else if (m[2] !== undefined) out.push({ t: 'code', v: m[2] })
    else if (m[3] !== undefined || m[4] !== undefined) out.push({ t: 'b', v: m[3] ?? m[4] })
    else if (m[5] !== undefined) out.push(SAFE_URL.test(m[6]) ? { t: 'link', v: m[5], href: m[6] } : { t: 'text', v: m[5] })
    else if (m[7] !== undefined) out.push({ t: 'i', v: m[7] })
    else if (m[8] !== undefined) out.push({ t: 'link', v: m[8], href: m[8] })
    last = m.index + m[0].length
  }
  if (last < s.length) out.push({ t: 'text', v: s.slice(last) })
  return out
}

const cells = (line: string) => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'))

export function parseMarkdown(src: string): Block[] {
  const lines = src.replace(/\r\n/g, '\n').split('\n')
  const out: Block[] = []
  let i = 0
  const startsBlock = (l: string) => /^(#{1,6}\s|>|```|\s*([-*+]|\d+[.)])\s|(-{3,}|\*{3,}|_{3,})\s*$)/.test(l) || (/^\s*\|/.test(l) && /\|/.test(l.trim().slice(1)))
  while (i < lines.length) {
    const line = lines[i]
    if (!line.trim()) { i++; continue }
    const fence = line.match(/^```\s*([\w+-]*)/)
    if (fence) {
      const buf: string[] = []
      i++
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++])
      i++
      out.push({ t: 'code', lang: fence[1], v: buf.join('\n') })
      continue
    }
    const h = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/)
    if (h) { out.push({ t: 'h', level: h[1].length, inline: parseInline(h[2]) }); i++; continue }
    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { out.push({ t: 'hr' }); i++; continue }
    if (/^>/.test(line)) {
      const buf: string[] = []
      while (i < lines.length && /^>/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''))
      out.push({ t: 'quote', inline: parseInline(buf.join(' ')) })
      continue
    }
    if (/^\s*\|/.test(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(lines[i + 1])) {
      const head = cells(line).map(parseInline)
      i += 2
      const rows: Inline[][][] = []
      while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(cells(lines[i++]).map(parseInline))
      out.push({ t: 'table', head, rows })
      continue
    }
    const li = line.match(/^\s*([-*+]|\d+[.)])\s+(.*)$/)
    if (li) {
      const ordered = /\d/.test(li[1])
      const items: { inline: Inline[]; check?: boolean }[] = []
      while (i < lines.length) {
        const m = lines[i].match(/^\s*([-*+]|\d+[.)])\s+(.*)$/)
        if (!m || /\d/.test(m[1]) !== ordered) break
        const task = m[2].match(/^\[( |x|X)\]\s+(.*)$/)
        items.push(task ? { inline: parseInline(task[2]), check: task[1] !== ' ' } : { inline: parseInline(m[2]) })
        i++
      }
      out.push({ t: ordered ? 'ol' : 'ul', items })
      continue
    }
    const buf = [line.trim()]
    i++
    while (i < lines.length && lines[i].trim() && !startsBlock(lines[i])) buf.push(lines[i++].trim())
    out.push({ t: 'p', inline: parseInline(buf.join(' ')) })
  }
  return out
}

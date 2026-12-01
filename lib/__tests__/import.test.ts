import { deflateRawSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { parseImport } from '../import'
import { readZip } from '../zip'

const ID1 = '41af80ee4c6a803db8edd4bf5c573ee5'
const ID2 = '3eaf80ee4c6a80cb9965f3c0b72c06e6'
const ID3 = '3ecf80ee4c6a8027b7ebe25be0932d58'

const files = [
  { path: `Wiki/WebApp Aesthetics Signals ${ID1}.md`, text: `# WebApp Aesthetics Signals\n\nCategory: prompt\nCreated time: November 16, 2026 1:50 AM\nURL: https://example.com/doc\n\nEres un traductor. Ver [Playbooks](Playbooks%20${ID2}.md) y [otra](Inexistente%20${'a'.repeat(32)}.md).\n\n![captura](WebApp/img.png)` },
  { path: `Wiki/Playbooks ${ID2}.md`, text: `# Playbooks\n\nCategory: productividad, sistemas\n\nÍndice de playbooks.` },
  { path: `Wiki/Playbooks ${ID2}/Playbook del Freelancer ${ID3}.md`, text: `# Playbook del Freelancer\n\nCategory: playbook, work\n\nNota: esto es texto normal, no una propiedad.` },
  { path: `Wiki/api key groq opencode ${'b'.repeat(32)}.md`, text: `# api key groq opencode\n\nlo que sea` },
  { path: `Wiki/Notas sueltas ${'c'.repeat(32)}.md`, text: `# Notas sueltas\n\nclave gsk_${'x'.repeat(30)}` },
  { path: 'Wiki/export.csv', text: 'a,b' },
]

describe('importar el export de Notion', () => {
  const { notes, skipped } = parseImport(files)
  const by = (t: string) => notes.find((n) => n.title === t)!

  it('lee título, categorías, URL y fecha', () => {
    expect(by('WebApp Aesthetics Signals')).toMatchObject({ tags: ['prompt'], source: 'https://example.com/doc', created: '2026-11-16' })
    expect(by('Playbooks').tags).toEqual(['productividad', 'sistemas'])
  })
  it('los links entre páginas pasan a [[enlaces]] y los rotos a texto', () => {
    const b = by('WebApp Aesthetics Signals').body
    expect(b).toContain('[[Playbooks]]')
    expect(b).toContain('Ver [[Playbooks]] y otra.')
    expect(b).toContain('imagen no importada: captura')
    expect(b).not.toContain('.md')
  })
  it('la subpágina queda enlazada a su madre y un "Nota: …" no es propiedad', () => {
    expect(by('Playbook del Freelancer').body).toBe('Parte de [[Playbooks]]\n\nNota: esto es texto normal, no una propiedad.')
  })
  it('omite lo que parece tener claves y lo ya existente', () => {
    expect(notes.map((n) => n.title)).not.toContain('api key groq opencode')
    expect(notes.map((n) => n.title)).not.toContain('Notas sueltas')
    expect(skipped.map((s) => s.title).sort()).toEqual(['Notas sueltas', 'api key groq opencode'])
    expect(parseImport(files, ['Playbooks']).notes.map((n) => n.title)).not.toContain('Playbooks')
  })
  it('un .md suelto con frontmatter sigue andando', () => {
    expect(parseImport([{ path: 'guia.md', text: '---\ntitle: Guía\ntags: [claude]\n---\nhola' }]).notes[0]).toMatchObject({ title: 'Guía', body: 'hola', tags: ['claude'] })
  })
})

// Zip armado a mano: un archivo comprimido, uno sin comprimir y un zip anidado.
function zip(entries: { name: string; data: Buffer; deflate?: boolean }[]) {
  const locals: Buffer[] = []
  const central: Buffer[] = []
  let offset = 0
  for (const e of entries) {
    const name = Buffer.from(e.name)
    const body = e.deflate ? deflateRawSync(e.data) : e.data
    const l = Buffer.alloc(30)
    l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(e.deflate ? 8 : 0, 8); l.writeUInt32LE(body.length, 18); l.writeUInt32LE(e.data.length, 22); l.writeUInt16LE(name.length, 26)
    const c = Buffer.alloc(46)
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(e.deflate ? 8 : 0, 10); c.writeUInt32LE(body.length, 20); c.writeUInt32LE(e.data.length, 24); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(offset, 42)
    locals.push(l, name, body)
    central.push(c, name)
    offset += 30 + name.length + body.length
  }
  const cd = Buffer.concat(central)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, cd, end])
}
const ab = (b: Buffer) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer

describe('leer .zip', () => {
  it('descomprime, respeta tildes y abre zips anidados', async () => {
    const inner = zip([{ name: 'Adentro.md', data: Buffer.from('# Adentro'), deflate: true }])
    const outer = zip([
      { name: 'Wiki/Canción ñandú.md', data: Buffer.from('# Hola\n'.repeat(50)), deflate: true },
      { name: 'Wiki/plano.md', data: Buffer.from('# Plano') },
      { name: 'Parte-1.zip', data: inner },
    ])
    const out = await readZip(ab(outer))
    const text = (p: string) => new TextDecoder().decode(out.find((e) => e.path === p)!.data)
    expect(out.map((e) => e.path)).toEqual(['Wiki/Canción ñandú.md', 'Wiki/plano.md', 'Parte-1/Adentro.md'])
    expect(text('Wiki/plano.md')).toBe('# Plano')
    expect(text('Parte-1/Adentro.md')).toBe('# Adentro')
    expect(text('Wiki/Canción ñandú.md').startsWith('# Hola')).toBe(true)
  })
  it('avisa si no es un zip', async () => {
    await expect(readZip(ab(Buffer.from('no soy un zip')))).rejects.toThrow('zip')
  })
})

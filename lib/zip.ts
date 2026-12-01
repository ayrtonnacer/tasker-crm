// Lector mínimo de .zip (métodos "sin compresión" y deflate) con las APIs del navegador, sin dependencias.
// Alcanza para el export de Notion ("Markdown y CSV"), que puede traer zips anidados.

export type ZipEntry = { path: string; data: Uint8Array }

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

export async function readZip(buf: ArrayBuffer, depth = 0): Promise<ZipEntry[]> {
  const bytes = new Uint8Array(buf)
  const v = new DataView(buf)
  // Fin del directorio central: se busca hacia atrás (puede haber un comentario al final).
  let eocd = -1
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break }
  if (eocd < 0) throw new Error('El archivo no es un .zip válido.')
  const count = v.getUint16(eocd + 10, true)
  let p = v.getUint32(eocd + 16, true)
  const out: ZipEntry[] = []
  const dec = new TextDecoder()
  for (let n = 0; n < count; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('El .zip está dañado.')
    const method = v.getUint16(p + 10, true)
    const size = v.getUint32(p + 20, true)
    const nameLen = v.getUint16(p + 28, true)
    const extraLen = v.getUint16(p + 30, true)
    const commentLen = v.getUint16(p + 32, true)
    const local = v.getUint32(p + 42, true)
    const path = dec.decode(bytes.subarray(p + 46, p + 46 + nameLen))
    p += 46 + nameLen + extraLen + commentLen
    if (path.endsWith('/') || path.startsWith('__MACOSX/')) continue
    const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true)
    const raw = bytes.subarray(start, start + size)
    let data: Uint8Array
    if (method === 0) data = raw
    else if (method === 8) data = await inflate(raw)
    else continue
    if (/\.zip$/i.test(path) && depth < 2) out.push(...(await readZip(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer, depth + 1)).map((e) => ({ ...e, path: `${path.replace(/\.zip$/i, '')}/${e.path}` })))
    else out.push({ path, data })
  }
  return out
}

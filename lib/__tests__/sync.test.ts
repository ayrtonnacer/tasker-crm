import { afterEach, describe, expect, it, vi } from 'vitest'
import { PROFILE_FILE, SYNCED_FILES, mergeProfile, parseFiles, pullAll, serialize, type AppData, type SyncConfig } from '../sync'

const cfg: SyncConfig = { repo: 'yo/datos', branch: '', dir: '', token: 't' }
const PREFIX = 'https://api.github.com/repos/yo/datos/contents/'

const b64 = (s: string) => {
  let bin = ''
  new TextEncoder().encode(s).forEach((b) => { bin += String.fromCharCode(b) })
  return btoa(bin)
}

/** Un repo de GitHub de mentira: responde la API de contents con los archivos dados. */
function fakeRepo(files: Record<string, string>) {
  return vi.fn(async (input: string | URL | Request) => {
    const path = decodeURIComponent(String(input).replace(PREFIX, '').replace(/\?.*$/, ''))
    if (path in files) return new Response(JSON.stringify({ content: b64(files[path]), sha: `sha-${path}` }), { status: 200 })
    const inDir = Object.keys(files).filter((p) => p.startsWith(`${path}/`))
    if (inDir.length) return new Response(JSON.stringify(inDir.map((p) => ({ name: p.slice(path.length + 1), type: 'file' }))), { status: 200 })
    return new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 })
  })
}

const full: AppData = {
  tasks: [{ id: 1, name: 'Tarea', project: 'P', client: 'C', date: '2026-12-01', seconds: 60, billable: true, amount: 1, tags: [] } as unknown as AppData['tasks'][number]],
  clients: [], projects: [], payments: [], goal: null, plan: [], routines: [],
  wiki: [{ id: 'n1', title: 'Nota', body: 'hola', tags: [], created: '2026-12-01', updated: '2026-12-01' } as unknown as AppData['wiki'][number]],
  contacts: [{ id: 'c1', name: 'Ana' } as unknown as NonNullable<AppData['contacts']>[number]],
  signals: [{ id: 's1', date: '2026-12-01', kind: 'oportunidad', title: 'Algo' } as unknown as NonNullable<AppData['signals']>[number]],
  ideas: [{ id: 'i1', date: '2026-12-01', status: 'idea', title: 'Video' } as unknown as NonNullable<AppData['ideas']>[number]],
  profile: { userName: 'Ayrton', lastReview: '2026-12-20' },
}

afterEach(() => vi.unstubAllGlobals())

describe('pullAll', () => {
  it('baja todo lo que serialize sube (si no, queda "cambios sin subir" y no llega a otros dispositivos)', async () => {
    const files = serialize(full)
    vi.stubGlobal('fetch', fakeRepo(files))
    const remote = await pullAll(cfg)
    expect(Object.keys(remote.files).sort()).toEqual(Object.keys(files).sort())
    expect(remote.shas[PROFILE_FILE]).toBe(`sha-${PROFILE_FILE}`)
  })

  it('perfil, radar y contenido vuelven del repo', async () => {
    vi.stubGlobal('fetch', fakeRepo(serialize(full)))
    const { data } = parseFiles((await pullAll(cfg)).files)
    expect(data.profile?.userName).toBe('Ayrton')
    expect(data.contacts?.map((c) => c.id)).toEqual(['c1'])
    expect(data.signals?.map((s) => s.id)).toEqual(['s1'])
    expect(data.ideas?.map((i) => i.id)).toEqual(['i1'])
  })

  it('cada archivo suelto que escribe serialize está en SYNCED_FILES', () => {
    const loose = Object.keys(serialize(full)).filter((p) => !p.includes('/'))
    loose.forEach((p) => expect(SYNCED_FILES).toContain(p))
  })
})

describe('mergeProfile', () => {
  it('un nombre vacío no pisa uno cargado y la revisión más nueva gana', () => {
    expect(mergeProfile({ userName: 'Ayrton', lastReview: '2026-12-20' }, { userName: ' ', lastReview: '2026-12-13' })).toEqual({ userName: 'Ayrton', lastReview: '2026-12-20' })
  })
})

'use client'

import { useMemo, useState } from 'react'
import { BookOpen, Check, ExternalLink, ListPlus, Megaphone, Pencil, Plus, Radar, Repeat, Trash2, UserPlus, X } from 'lucide-react'
import { CLIENT_STATUSES, SIGNAL_KINDS, uid, type Client, type Contact, type ContactKind, type PlanItem, type Signal, type SignalKind } from '@/lib/game'
import { GUIDES, findGuide } from '@/lib/guides'
import { noteTitle, type WikiNote } from '@/lib/wiki'
import { checkContact, daysSinceCheck, moveContact, platformKey, radarRanking, recentSignals, signalTodo, signalTone, staleContacts, CONTACT_STALE_DAYS, SIGNAL_WINDOW_DAYS } from '@/lib/radar'

type Props = {
  clients: Client[]
  contacts: Contact[]
  signals: Signal[]
  setContacts: (fn: (cur: Contact[]) => Contact[]) => void
  setSignals: (fn: (cur: Signal[]) => Signal[]) => void
  setClients: (fn: (cur: Client[]) => Client[]) => void
  onAddPlan: (item: PlanItem) => void
  onOpenClient: (id: string) => void
  wiki: WikiNote[]
  onOpenNote: (id: string) => void
  onNewGuide: (tag: string, title: string) => void
  /** Pasa una señal a Contenido. Sin ella (Contenido fuera del menú) no se ofrece. */
  onNewIdea?: (s: Signal) => void
  today: string
}

type ContactDraft = { id: string | null; name: string; url: string; kind: ContactKind; platform: string; note: string }
type SignalDraft = { id: string | null; date: string; kind: SignalKind; platform: string; title: string; url: string; note: string }

const PALETTE = ['#486cff', '#a066ff', '#2bcf5a', '#ff5c5c', '#ff8c1e', '#ffc925']
const ago = (n: number | null) => (n === null ? 'nunca revisado' : n === 0 ? 'revisado hoy' : `revisado hace ${n} día${n === 1 ? '' : 's'}`)
const kindLabel = (k: SignalKind) => SIGNAL_KINDS.find((x) => x.id === k)!.label
const fmtDay = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' }) }

// Radar: gente que seguís, señales del mercado y plataformas que todavía no probaste. Los cálculos están en lib/radar.ts.
export function RadarView({ clients, contacts, signals, setContacts, setSignals, setClients, onAddPlan, onOpenClient, wiki, onOpenNote, onNewGuide, onNewIdea, today }: Props) {
  const [contactDraft, setContactDraft] = useState<ContactDraft | null>(null)
  const [signalDraft, setSignalDraft] = useState<SignalDraft | null>(null)
  const [moving, setMoving] = useState<{ contact: Contact; platform: string } | null>(null)
  const [error, setError] = useState('')
  const [allSignals, setAllSignals] = useState(false)

  const ranking = useMemo(() => radarRanking({ clients, contacts, signals, today }), [clients, contacts, signals, today])
  const stale = useMemo(() => new Set(staleContacts(contacts, today).map((c) => c.id)), [contacts, today])
  const recent = recentSignals(signals, today)
  const platformNames = useMemo(() => [...new Map([...clients.map((c) => c.name), ...contacts.map((c) => c.platform ?? ''), ...signals.map((s) => s.platform ?? '')].filter((n) => n.trim()).map((n) => [platformKey(n), n.trim()])).values()].sort((a, b) => a.localeCompare(b)), [clients, contacts, signals])
  const people = [...contacts].sort((a, b) => Number(stale.has(b.id)) - Number(stale.has(a.id)) || (daysSinceCheck(b, today) ?? 1e9) - (daysSinceCheck(a, today) ?? 1e9) || a.name.localeCompare(b.name))
  const shownSignals = [...(allSignals ? signals : recent)].sort((a, b) => b.date.localeCompare(a.date))

  function saveContact() {
    const d = contactDraft!
    if (!d.name.trim()) return setError('Poné un nombre.')
    const data = { name: d.name.trim(), url: d.url.trim() || undefined, kind: d.kind, note: d.note.trim() || undefined }
    if (d.id) {
      const old = contacts.find((c) => c.id === d.id)!
      const res = moveContact({ ...old, ...data }, d.platform, today, uid())
      setContacts((cur) => cur.map((c) => (c.id === d.id ? (d.platform.trim() ? res.contact : { ...c, ...data, platform: undefined }) : c)))
      if (res.signal && old.platform) setSignals((cur) => [...cur, res.signal!])
    } else {
      const platform = d.platform.trim() || undefined
      setContacts((cur) => [...cur, { id: uid(), ...data, platform, checkedAt: today, history: platform ? [{ platform, date: today }] : [] }])
    }
    setContactDraft(null)
    setError('')
  }

  function saveSignal() {
    const d = signalDraft!
    if (!d.title.trim()) return setError('Escribí qué pasó.')
    const s: Signal = { id: d.id ?? uid(), date: d.date || today, kind: d.kind, platform: d.platform.trim() || undefined, title: d.title.trim(), url: d.url.trim() || undefined, note: d.note.trim() || undefined }
    setSignals((cur) => (d.id ? cur.map((x) => (x.id === d.id ? { ...x, ...s } : x)) : [...cur, s]))
    setSignalDraft(null)
    setError('')
  }

  function confirmMove() {
    const { contact, platform } = moving!
    if (!platform.trim()) return setError('¿A qué plataforma se pasó?')
    const res = moveContact(contact, platform, today, uid())
    setContacts((cur) => cur.map((c) => (c.id === contact.id ? res.contact : c)))
    if (res.signal) setSignals((cur) => [...cur, res.signal!])
    setMoving(null)
    setError('')
  }

  // La plataforma pasa a Plataformas "en vista" (si no estaba) y queda la tarea de postularse en el backlog.
  function apply(name: string, clientId: string | null) {
    if (!clientId) setClients((cur) => (cur.some((c) => platformKey(c.name) === platformKey(name)) ? cur : [...cur, { id: uid(), name, color: PALETTE[cur.length % PALETTE.length], status: 'vista' }]))
    onAddPlan({ id: uid(), date: '', text: `Postularme a ${name}`, projectId: null, hours: 0, done: false })
  }

  const newSignal = (platform = '') => { setError(''); setSignalDraft({ id: null, date: today, kind: 'oportunidad', platform, title: '', url: '', note: '' }) }
  const newContact = () => { setError(''); setContactDraft({ id: null, name: '', url: '', kind: 'excompa', platform: '', note: '' }) }

  return (
    <div className="radar">
      <div className="pipeline-head">
        <span>
          {contacts.length + signals.length === 0
            ? 'Anotá a quién seguís (ex compañeros, referentes) y lo que ves del mercado: el radar te dice dónde mirar.'
            : <><b>{contacts.length}</b> persona{contacts.length === 1 ? '' : 's'}{stale.size > 0 && <> · <b>{stale.size}</b> para revisar</>} · <b>{recent.length}</b> señal{recent.length === 1 ? '' : 'es'} en {SIGNAL_WINDOW_DAYS} días</>}
        </span>
        <span className="radar-head-actions">
          <button className="ghost-button" onClick={newContact}><UserPlus /> Persona</button>
          <button className="primary-button" onClick={() => newSignal()}><Plus /> Señal</button>
        </span>
      </div>

      <section className="panel radar-section">
        <div className="panel-heading"><h3><Radar /> Plataformas en el radar</h3></div>
        {ranking.length === 0
          ? <p className="empty-list">Aparecen solas: las que tenés “En vista”, donde trabaja tu gente y las que tienen señales.</p>
          : <ul className="radar-list">
              {ranking.map((r) => (
                <li key={r.key} className={r.mine ? 'radar-mine' : ''}>
                  <div className="radar-main">
                    <strong>{r.name}</strong>
                    {r.stage ? <span className={`status-pill status-${r.stage}`}>{CLIENT_STATUSES.find((s) => s.id === r.stage)!.label}</span> : <span className="status-pill">Sin cargar</span>}
                    <small>
                      {r.contacts.length > 0 && <span title={r.contacts.map((c) => c.name).join(', ')}>{r.contacts.length} persona{r.contacts.length === 1 ? '' : 's'}</span>}
                      {r.positive > 0 && <span className="tone-good">+{r.positive} señal{r.positive === 1 ? '' : 'es'}</span>}
                      {r.negative > 0 && <span className="tone-bad">−{r.negative} señal{r.negative === 1 ? '' : 'es'}</span>}
                      {r.last && <span>última {fmtDay(r.last)}</span>}
                    </small>
                  </div>
                  <div className="pipeline-actions">
                    {!r.mine && <button className="ghost-button" onClick={() => apply(r.name, r.clientId)} title="Agrega “Postularme a …” al backlog y la carga en Plataformas como En vista"><ListPlus /> Postularme</button>}
                    {r.clientId && <button className="ghost-button" onClick={() => onOpenClient(r.clientId!)}>Ficha</button>}
                    <button className="ghost-button" onClick={() => newSignal(r.name)} aria-label={`Señal de ${r.name}`} title="Anotar una señal"><Plus /></button>
                  </div>
                </li>
              ))}
            </ul>}
      </section>

      <div className="radar-cols">
        <section className="panel radar-section">
          <div className="panel-heading"><h3>Gente</h3><button className="text-button" onClick={newContact}>+ Persona</button></div>
          {people.length === 0
            ? <p className="empty-list">Ex compañeros de Scale, AI trainers que seguís en LinkedIn… Cuando uno cambia de plataforma, es una señal.</p>
            : <ul className="radar-list">
                {people.map((c) => (
                  <li key={c.id} className={stale.has(c.id) ? 'radar-stale' : ''}>
                    <div className="radar-main">
                      <strong>{c.url ? <a href={c.url} target="_blank" rel="noreferrer noopener">{c.name} <ExternalLink size={12} /></a> : c.name}</strong>
                      <small>
                        <span>{c.platform ?? 'Plataforma sin cargar'}</span>
                        <span>{c.kind === 'referente' ? 'referente' : 'ex compañero'}</span>
                        <span className={stale.has(c.id) ? 'tone-warn' : ''}>{ago(daysSinceCheck(c, today))}</span>
                      </small>
                    </div>
                    <div className="pipeline-actions">
                      <button className="ghost-button ok" onClick={() => setContacts((cur) => cur.map((x) => (x.id === c.id ? checkContact(x, today) : x)))} title="Miraste su perfil y sigue en el mismo lugar"><Check /> Revisé</button>
                      <button className="ghost-button" onClick={() => { setError(''); setMoving({ contact: c, platform: '' }) }} title="Se pasó a otra plataforma: queda como señal"><Repeat /> Se mudó</button>
                      <button className="icon-button" onClick={() => { setError(''); setContactDraft({ id: c.id, name: c.name, url: c.url ?? '', kind: c.kind ?? 'excompa', platform: c.platform ?? '', note: c.note ?? '' }) }} aria-label={`Editar ${c.name}`} title="Editar"><Pencil /></button>
                    </div>
                  </li>
                ))}
              </ul>}
          {stale.size > 0 && <p className="field-help radar-foot">Revisá cada {CONTACT_STALE_DAYS} días a dónde se movió tu gente.</p>}
        </section>

        <section className="panel radar-section">
          <div className="panel-heading"><h3>Señales</h3>{signals.length > recent.length && <button className="text-button" onClick={() => setAllSignals((v) => !v)}>{allSignals ? `Últimos ${SIGNAL_WINDOW_DAYS} días` : `Ver todas (${signals.length})`}</button>}</div>
          {shownSignals.length === 0
            ? <p className="empty-list">Nada en los últimos {SIGNAL_WINDOW_DAYS} días. Anotá lo que ves: proyectos nuevos, bajas de tarifa, despidos, pagos atrasados, estafas.</p>
            : <ul className="radar-list">
                {shownSignals.map((s) => {
                  const tone = signalTone(s.kind)
                  return (
                    <li key={s.id}>
                      <div className="radar-main">
                        <strong>{s.url ? <a href={s.url} target="_blank" rel="noreferrer noopener">{s.title} <ExternalLink size={12} /></a> : s.title}</strong>
                        <small>
                          <span className={tone > 0 ? 'tone-good' : tone < 0 ? 'tone-bad' : ''}>{kindLabel(s.kind)}</span>
                          {s.platform && <span>{s.platform}</span>}
                          <span>{fmtDay(s.date)}</span>
                        </small>
                        {s.note && <small className="radar-note">{s.note}</small>}
                      </div>
                      <div className="pipeline-actions">
                        <button className="ghost-button" onClick={() => onAddPlan(signalTodo(s, uid()))} title="Crear una tarea en el backlog"><ListPlus /> Al backlog</button>
                        {onNewIdea && <button className="ghost-button" onClick={() => onNewIdea(s)} title="Anotarla como idea de contenido para tu marca"><Megaphone /> Idea</button>}
                        <button className="icon-button" onClick={() => { setError(''); setSignalDraft({ id: s.id, date: s.date, kind: s.kind, platform: s.platform ?? '', title: s.title, url: s.url ?? '', note: s.note ?? '' }) }} aria-label="Editar señal" title="Editar"><Pencil /></button>
                      </div>
                    </li>
                  )
                })}
              </ul>}
        </section>
      </div>

      <section className="panel radar-section">
        <div className="panel-heading"><h3><BookOpen /> Mis guías</h3></div>
        <p className="field-help radar-foot">Viven en Docs (con la etiqueta de cada una); acá sólo las abrís. Las que no escribiste todavía quedan para armar.</p>
        <ul className="radar-guides">
          {GUIDES.map((g) => {
            const n = findGuide(wiki, g.tag)
            return (
              <li key={g.tag}>
                {n
                  ? <button className="ghost-button" onClick={() => onOpenNote(n.id)} title={g.help}><BookOpen /> {noteTitle(n)}</button>
                  : <button className="ghost-button guide-missing" onClick={() => onNewGuide(g.tag, g.title)} title={g.help}><Plus /> Escribir: {g.title}</button>}
              </li>
            )
          })}
        </ul>
      </section>

      <datalist id="radar-platforms">{platformNames.map((n) => <option key={n} value={n} />)}</datalist>

      {contactDraft && (
        <div className="modal-backdrop" onClick={() => setContactDraft(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setContactDraft(null)} aria-label="Cerrar"><X /></button>
            <h2>{contactDraft.id ? 'Editar persona' : 'Nueva persona'}</h2>
            <p>Alguien cuyo recorrido te da pistas: si se pasa a otra plataforma, capaz te conviene mirarla.</p>
            <div className="form-grid">
              <label>Nombre<input autoFocus value={contactDraft.name} onChange={(e) => setContactDraft({ ...contactDraft, name: e.target.value })} /></label>
              <label>Perfil (LinkedIn u otro)<input type="url" placeholder="https://www.linkedin.com/in/…" value={contactDraft.url} onChange={(e) => setContactDraft({ ...contactDraft, url: e.target.value })} /></label>
              <div className="modal-fields two">
                <label>Dónde trabaja ahora<input list="radar-platforms" value={contactDraft.platform} onChange={(e) => setContactDraft({ ...contactDraft, platform: e.target.value })} /></label>
                <label>Tipo<select value={contactDraft.kind} onChange={(e) => setContactDraft({ ...contactDraft, kind: e.target.value as ContactKind })}><option value="excompa">Ex compañero</option><option value="referente">Referente</option></select></label>
              </div>
              <label>Nota<input value={contactDraft.note} onChange={(e) => setContactDraft({ ...contactDraft, note: e.target.value })} placeholder="De qué proyecto lo conocés, qué hace…" /></label>
            </div>
            {error && <p className="form-error">{error}</p>}
            <div className="modal-actions">
              {contactDraft.id && <button className="ghost-button danger-text" onClick={() => { if (window.confirm(`¿Borrar a ${contactDraft.name}? Las señales que generó quedan.`)) { setContacts((cur) => cur.filter((c) => c.id !== contactDraft.id)); setContactDraft(null) } }}><Trash2 /> Borrar</button>}
              <button className="ghost-button" onClick={() => setContactDraft(null)}>Cancelar</button>
              <button className="primary-button" onClick={saveContact}><Check /> Guardar</button>
            </div>
          </div>
        </div>
      )}

      {signalDraft && (
        <div className="modal-backdrop" onClick={() => setSignalDraft(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setSignalDraft(null)} aria-label="Cerrar"><X /></button>
            <h2>{signalDraft.id ? 'Editar señal' : 'Nueva señal'}</h2>
            <p>Un hecho con fecha que te dice algo del mercado. Si te pide hacer algo, mandalo al backlog.</p>
            <div className="form-grid">
              <div className="modal-fields two">
                <label>Tipo<select value={signalDraft.kind} onChange={(e) => setSignalDraft({ ...signalDraft, kind: e.target.value as SignalKind })}>{SIGNAL_KINDS.map((k) => <option key={k.id} value={k.id} title={k.help}>{k.label}</option>)}</select></label>
                <label>Plataforma<input list="radar-platforms" value={signalDraft.platform} onChange={(e) => setSignalDraft({ ...signalDraft, platform: e.target.value })} /></label>
              </div>
              <small className="field-help">{SIGNAL_KINDS.find((k) => k.id === signalDraft.kind)!.help}</small>
              <label>Qué pasó<input autoFocus value={signalDraft.title} onChange={(e) => setSignalDraft({ ...signalDraft, title: e.target.value })} placeholder="Ej.: abrieron proyectos de finanzas en español" /></label>
              <div className="modal-fields two">
                <label>Link<input type="url" value={signalDraft.url} onChange={(e) => setSignalDraft({ ...signalDraft, url: e.target.value })} /></label>
                <label>Fecha<input type="date" value={signalDraft.date} onChange={(e) => setSignalDraft({ ...signalDraft, date: e.target.value })} /></label>
              </div>
              <label>Nota<input value={signalDraft.note} onChange={(e) => setSignalDraft({ ...signalDraft, note: e.target.value })} /></label>
            </div>
            {error && <p className="form-error">{error}</p>}
            <div className="modal-actions">
              {signalDraft.id && <button className="ghost-button danger-text" onClick={() => { setSignals((cur) => cur.filter((s) => s.id !== signalDraft.id)); setSignalDraft(null) }}><Trash2 /> Borrar</button>}
              <button className="ghost-button" onClick={() => setSignalDraft(null)}>Cancelar</button>
              <button className="primary-button" onClick={saveSignal}><Check /> Guardar</button>
            </div>
          </div>
        </div>
      )}

      {moving && (
        <div className="modal-backdrop" onClick={() => setMoving(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setMoving(null)} aria-label="Cerrar"><X /></button>
            <h2>¿A dónde se pasó {moving.contact.name}?</h2>
            <p>{moving.contact.platform ? <>Estaba en <b>{moving.contact.platform}</b>. </> : null}Queda anotado como señal y suma a esa plataforma en el radar.</p>
            <div className="form-grid">
              <label>Plataforma nueva<input autoFocus list="radar-platforms" value={moving.platform} onChange={(e) => setMoving({ ...moving, platform: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') confirmMove() }} /></label>
            </div>
            {error && <p className="form-error">{error}</p>}
            <div className="modal-actions"><button className="ghost-button" onClick={() => setMoving(null)}>Cancelar</button><button className="primary-button" onClick={confirmMove}><Check /> Guardar</button></div>
          </div>
        </div>
      )}
    </div>
  )
}

'use client'

import { useEffect, useState } from 'react'
import { availability, emptyWeeks, trialStatus } from '@/lib/stack'
import { BookPlus, CircleSlash, Target, NotebookText, Radar as RadarIcon, Check, ChevronDown, ChevronRight, ExternalLink, FileText, FolderPlus, IdCard, Landmark, LayoutList, Pencil, Plus, Search, StickyNote, Trash2, UserPlus, Users, X } from 'lucide-react'
import {
  BILLING_LABEL,
  CLIENT_STATUSES,
  IDLE_DAYS,
  ACCOUNT_BUCKETS,
  MIN_ACCOUNTS,
  accountBucket,
  type AccountBucket,
  clientStatus,
  NO_CLIENT,
  PAY_METHODS,
  PLATFORM_ROLES,
  AI_POLICIES,
  OTHERS_POLICIES,
  type PlatformRole,
  type AiPolicy,
  type OthersPolicy,
  PAYMENT_KIND_LABEL,
  PERSONAL,
  PERSONAL_FILTER,
  PALETTE,
  billingOf,
  dateKey,
  fmtHours,
  fmtMoney,
  fmtShort,
  goldFor,
  normalizeUrl,
  parseAmount,
  paymentClientId,
  paymentKind,
  uid,
  type Billing,
  type Client,
  type ClientStatus,
  type Contact,
  type Link,
  canonicalLinkLabel,
  linkNameSuggestions,
  type Payment,
  type PlanItem,
  type Project,
  type ProjectStatus,
  type Settings,
  type Signal as RadarSignal,
  type Task,
  PROJECT_STAGES,
  isPipeline,
  projectStatus as stageOf,
  withRate,
  withClientStatus,
  withStatus,
} from '@/lib/game'
import type { Health, Signal } from '@/lib/health'
import { followUpItem } from '@/lib/pipeline'
import { HealthPanel } from './health-panel'
import { PipelineView } from './pipeline-view'
import { RadarView } from './radar-view'
import { findGuide } from '@/lib/guides'
import { toggleEmpty } from '@/lib/stack'
import { CONCENTRATION_LIMIT, concentration, platformFinance, reconcile, type ReconRow } from '@/lib/finance'
import { download, evidenceMarkdown, slug } from '@/lib/export'
import { ExportMenu } from './export-menu'
import { MultiFilter } from './multi-filter'
import { LinkChip, LinksEditor } from './link-chip'
import { inScope, noteTitle, type WikiNote } from '@/lib/wiki'
import { PaymentForm, defaultClientId } from './payments-view'

type Props = {
  clients: Client[]
  projects: Project[]
  tasks: Task[]
  payments: Payment[]
  setClients: (fn: (c: Client[]) => Client[]) => void
  setProjects: (fn: (p: Project[]) => Project[]) => void
  setTasks: (fn: (t: Task[]) => Task[]) => void
  setPayments: (fn: (p: Payment[]) => Payment[]) => void
  wiki: WikiNote[]
  onOpenNote: (id: string) => void
  onNewNote: (fields: { projectId: string | null; clientId: string | null }) => void
  health: Health
  settings: Settings
  setSettings: (s: Settings) => void
  onAddPlan: (item: PlanItem) => void
  contacts: Contact[]
  signals: RadarSignal[]
  setContacts: (fn: (c: Contact[]) => Contact[]) => void
  setSignals: (fn: (s: RadarSignal[]) => RadarSignal[]) => void
  radarAlerts: number
  onNewGuide: (tag: string, title: string) => void
  onNewIdea?: (s: RadarSignal) => void
  /** Pedido de abrir una pestaña (desde la revisión semanal): n cambia en cada pedido. */
  layoutRequest?: { layout: 'clientes' | 'postulaciones' | 'radar'; n: number } | null
}

type ClientDraft = { id?: string; name: string; color: string; url: string; status: ClientStatus; notes: string; links: Link[]; since: string; payer: string; payMethod: string; payDay: string; role: PlatformRole | ''; ai: AiPolicy | ''; others: OthersPolicy | ''; tracker: string; trialUntil: string; trialHours: string }
type ProjectDraft = { id?: string; name: string; clientId: string; billing: Billing; rate: string; price: string; color: string; status: ProjectStatus; links: Link[] }
type PaymentDraft = { projectId: string; label: string; amount: string; date: string }

const STATUSES = CLIENT_STATUSES
const cleanLinks = (links: Link[], names: string[]) => links.filter((l) => l.url.trim()).map((l) => ({ label: canonicalLinkLabel(l.label, names) || hostOf(l.url), url: normalizeUrl(l.url) }))
const PROJECT_STATUSES = PROJECT_STAGES
/** Filtro de la lista: una etapa, o 'proceso' = todo lo que sigue en postulación. */
type StageFilter = ProjectStatus | 'proceso' | ''
const filterLabel = (f: StageFilter) => (f === 'proceso' ? 'en proceso' : PROJECT_STAGES.find((x) => x.id === f)?.label.toLowerCase() ?? '')
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const fmtDate = (d: string) => { const [y, m, day] = d.split('-').map(Number); return `${day} ${MONTHS[m - 1]} ${y}` }
const statusOf = (p: Project): ProjectStatus => p.status ?? 'activo'
// Como en Upwork: o cobrás por hora, o arreglás un presupuesto cerrado y vas registrando lo que te pagan.
const BILLINGS: Billing[] = ['hora', 'fijo']
const BILLING_HELP: Record<Billing, string> = {
  hora: 'El monto se calcula solo: horas × tarifa. Ideal para plataformas como Outlier.',
  fijo: 'Un precio total acordado. Cada vez que te pagan (ej. el adelanto) lo registrás y ves cuánto falta cobrar y cuánto te rindió la hora.',
  entrega: 'Cobrás un monto por cada entrega y lo registrás como cobro.',
  interno: '',
}

/** Las plataformas no tienen tarifa propia: cada proyecto por hora tiene la suya. Acá se resume el rango. */
function rateRange(projects: Project[]) {
  const rates = projects.filter((p) => billingOf(p) === 'hora' && p.rate > 0 && (p.status ?? 'activo') === 'activo').map((p) => p.rate)
  if (!rates.length) return null
  const lo = Math.min(...rates), hi = Math.max(...rates)
  return <> · <b>{lo === hi ? fmtShort(lo) : `${fmtShort(lo)}–${fmtShort(hi)}`} US$/h</b></>
}

/** Días desde la última tarea registrada; Infinity si nunca. */
function idleDays(tasks: Task[]) {
  const last = tasks.reduce((m, t) => (t.date > m ? t.date : m), '')
  if (!last) return Infinity
  return Math.floor((new Date(`${dateKey()}T12:00:00`).getTime() - new Date(`${last}T12:00:00`).getTime()) / 86400000)
}

function hostOf(url: string) {
  try {
    return new URL(normalizeUrl(url)).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

export function ClientsView({ clients, projects, tasks, payments, setClients, setProjects, setTasks, setPayments, wiki, onOpenNote, onNewNote, health, settings, setSettings, onAddPlan, contacts, signals, setContacts, setSignals, radarAlerts, onNewGuide, onNewIdea, layoutRequest }: Props) {
  const [clientDraft, setClientDraft] = useState<ClientDraft | null>(null)
  const linkNames = linkNameSuggestions(clients, projects)
  const [projectDraft, setProjectDraft] = useState<ProjectDraft | null>(null)
  const [paymentDraft, setPaymentDraft] = useState<PaymentDraft | null>(null)
  const [payForm, setPayForm] = useState<Payment | { clientId: string; bonus?: boolean } | null>(null)
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const [openPayments, setOpenPayments] = useState<Record<string, boolean>>({})
  const [statusFilter, setStatusFilter] = useState<AccountBucket | 'personal' | ''>('')
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  // Con muchos proyectos: por defecto sólo los activos, y se puede ver una lista plana filtrada por cliente.
  const [layout, setLayout] = useState<'clientes' | 'proyectos' | 'postulaciones' | 'radar'>(layoutRequest?.layout ?? 'clientes')
  useEffect(() => { if (layoutRequest) setLayout(layoutRequest.layout) }, [layoutRequest])
  const [projectStatus, setProjectStatus] = useState<StageFilter>('activo')
  const [clientFilter, setClientFilter] = useState<string[]>([]) // vacío = todas; 'personal' = sin plataforma
  const [sheetId, setSheetId] = useState<string | null>(null)

  const projectTotals = (p: Project) => {
    const ts = tasks.filter((t) => t.projectId === p.id)
    const ps = payments.filter((x) => x.projectId === p.id)
    const seconds = ts.reduce((s, t) => s + t.seconds, 0)
    const paid = ps.filter((x) => x.paid).reduce((s, x) => s + x.amount, 0)
    const pending = ps.filter((x) => !x.paid).reduce((s, x) => s + x.amount, 0)
    const amount = ts.reduce((s, t) => s + t.amount, 0) + paid
    return { seconds, amount, paid, pending, payments: ps }
  }

  const clientTotals = (c: Client | null) => {
    const own = projects.filter((p) => (c ? p.clientId === c.id : !p.clientId || !clients.some((x) => x.id === p.clientId)))
    const ids = new Set(own.map((p) => p.id))
    // Tareas sin proyecto se cuentan por el nombre de cliente con que se registraron.
    const loose = tasks.filter((t) => !t.projectId && t.client === (c?.name ?? NO_CLIENT))
    const ts = [...tasks.filter((t) => t.projectId && ids.has(t.projectId)), ...loose]
    // Cobros y bonus suman a lo ganado; los pagos por horas no (esas horas ya están en las tareas).
    const paid = payments.filter((x) => x.paid && paymentKind(x) !== 'payout' && (c ? paymentClientId(x, projects) === c.id : !!x.projectId && ids.has(x.projectId))).reduce((s, x) => s + x.amount, 0)
    // Por cobrar: cobros pendientes y lo que falta de cada presupuesto.
    const pending = own.reduce((s, p) => {
      const ps = payments.filter((x) => x.projectId === p.id)
      const got = ps.filter((x) => x.paid).reduce((a, x) => a + x.amount, 0)
      const waiting = ps.filter((x) => !x.paid).reduce((a, x) => a + x.amount, 0)
      return s + (billingOf(p) === 'fijo' ? Math.max(waiting, (p.price ?? 0) - got) : waiting)
    }, 0)
    return { seconds: ts.reduce((s, t) => s + t.seconds, 0), amount: ts.reduce((s, t) => s + t.amount, 0) + paid, pending, tasks: ts, projects: own }
  }

  // Última vez que se trabajó en un proyecto: para ordenar la lista plana.
  const lastWork = (projectId: string) => tasks.reduce((m, t) => (t.projectId === projectId && t.date > m ? t.date : m), '')

  // ---- clientes ----
  function newClient() {
    setClientDraft({ name: '', color: PALETTE[clients.length % PALETTE.length], status: 'vista', url: '', notes: '', links: [{ label: '', url: '' }], since: dateKey(), payer: '', payMethod: '', payDay: '', role: '', ai: '', others: '', tracker: '', trialUntil: '', trialHours: '' })
    setError('')
  }

  function saveClient() {
    if (!clientDraft) return
    const name = clientDraft.name.trim()
    if (!name) return setError('Ponele un nombre a la plataforma.')
    if (clients.some((c) => c.id !== clientDraft.id && c.name.toLowerCase() === name.toLowerCase())) return setError(`Ya existe una plataforma llamada “${name}”.`)
    const links = cleanLinks(clientDraft.links, linkNames)
    const url = clientDraft.url.trim() ? normalizeUrl(clientDraft.url) : ''
    const data = { name, color: clientDraft.color, status: clientDraft.status, url, notes: clientDraft.notes.trim(), links, since: clientDraft.since, payer: clientDraft.payer.trim(), payMethod: clientDraft.payMethod, payDay: clientDraft.payDay.trim(),
      role: clientDraft.role || undefined, ai: clientDraft.ai || undefined, others: clientDraft.others || undefined, tracker: clientDraft.tracker.trim() || undefined,
      trial: clientDraft.trialUntil && parseAmount(clientDraft.trialHours) > 0 ? { until: clientDraft.trialUntil, minHours: parseAmount(clientDraft.trialHours) } : undefined }
    if (clientDraft.id) {
      const old = clients.find((c) => c.id === clientDraft.id)
      setClients((cur) => cur.map((c) => (c.id === clientDraft.id ? withClientStatus({ ...c, ...data, status: c.status }, data.status, dateKey()) : c)))
      // Las tareas guardan el nombre: se actualiza para que historial y gráficos coincidan.
      if (old && old.name !== name) {
        const ids = new Set(projects.filter((p) => p.clientId === old.id).map((p) => p.id))
        setTasks((cur) => cur.map((t) => (t.projectId && ids.has(t.projectId) ? { ...t, client: name } : t)))
      }
    } else setClients((cur) => [...cur, { id: uid(), ...data, history: [{ status: clientStatus(data), date: dateKey() }] }])
    setClientDraft(null)
    setError('')
  }

  function editClient(c: Client) {
    setClientDraft({ id: c.id, name: c.name, color: c.color, url: c.url ?? '', status: clientStatus(c), notes: c.notes ?? '', links: c.links?.length ? c.links : [{ label: '', url: '' }], since: c.since ?? '', payer: c.payer ?? '', payMethod: c.payMethod ?? '', payDay: c.payDay ?? '', role: c.role ?? '', ai: c.ai ?? '', others: c.others ?? '', tracker: c.tracker ?? '', trialUntil: c.trial?.until ?? '', trialHours: c.trial ? String(c.trial.minHours) : '' })
    setError('')
  }

  function newProject(clientId: string, color: string, status: ProjectStatus = 'activo') {
    setProjectDraft({ name: '', clientId, billing: clientId ? 'hora' : 'interno', rate: '', price: '', color, status, links: [{ label: '', url: '' }] })
    setError('')
  }

  function deleteClient(c: Client) {
    const n = projects.filter((p) => p.clientId === c.id).length
    if (!window.confirm(`¿Borrar la plataforma “${c.name}”?${n ? ` Sus ${n} proyecto(s) pasan a Personal.` : ''} Sus pagos recibidos se borran; las tareas ya registradas no cambian.`)) return
    setClients((cur) => cur.filter((x) => x.id !== c.id))
    // Los pagos que se registraron a nombre de la plataforma (por horas y bonus) se van con ella.
    setPayments((cur) => cur.filter((x) => x.clientId !== c.id))
    setSheetId(null)
    setProjects((cur) => cur.map((p) => (p.clientId === c.id ? { ...p, clientId: null } : p)))
  }

  // ---- proyectos ----
  function editProject(p: Project) {
    setProjectDraft({ id: p.id, name: p.name, clientId: p.clientId ?? '', billing: billingOf(p), rate: p.rate ? String(p.rate) : '', price: p.price ? String(p.price) : '', color: p.color, status: statusOf(p), links: p.links?.length ? p.links : [{ label: '', url: '' }] })
    setError('')
  }

  function saveProject() {
    if (!projectDraft) return
    const name = projectDraft.name.trim()
    if (!name) return setError('Ponele un nombre al proyecto.')
    // Sin cliente es un proyecto personal: suma tiempo, nunca plata.
    const billing: Billing = projectDraft.clientId ? (projectDraft.billing === 'interno' ? 'hora' : projectDraft.billing) : 'interno'
    const rate = billing === 'hora' || billing === 'entrega' ? parseAmount(projectDraft.rate) : 0
    const price = billing === 'fijo' ? parseAmount(projectDraft.price) : 0
    const clientId = projectDraft.clientId || null
    const data = { name, clientId, rate, price, billing, color: projectDraft.color, status: projectDraft.status, links: cleanLinks(projectDraft.links, linkNames) }
    const clientName = clients.find((c) => c.id === clientId)?.name ?? NO_CLIENT

    if (projectDraft.id) {
      const id = projectDraft.id
      const old = projects.find((p) => p.id === id)!
      const own = tasks.filter((t) => t.projectId === id)
      const hourlyNow = billing === 'hora' ? rate : 0
      const oldHourly = billingOf(old) === 'hora' ? old.rate : 0
      // Cambiar la tarifa no toca el pasado salvo que el usuario lo pida.
      const reprice = own.length > 0 && hourlyNow !== oldHourly &&
        window.confirm(`Cambiaste la tarifa por hora de ${fmtMoney(oldHourly)} a ${fmtMoney(hourlyNow)} USD/h.\n\n¿Recalcular también las ${own.length} tarea(s) ya registradas de este proyecto?\n\nAceptar = recalcular · Cancelar = sólo tareas nuevas`)
      setProjects((cur) => cur.map((p) => (p.id === id ? withStatus(withRate({ ...p, ...data, rate: p.rate, status: stageOf(p) }, data.rate, dateKey()), data.status, dateKey()) : p)))
      if (data.status === 'espera' && stageOf(old) !== 'espera') onAddPlan(followUpItem({ id, name }, clients.find((c) => c.id === clientId)?.name ?? null, dateKey(), uid()))
      setTasks((cur) => cur.map((t) => {
        if (t.projectId !== id) return t
        const next = { ...t, project: name, client: clientName, color: data.color }
        if (!reprice) return next
        const amount = t.billable && hourlyNow > 0 ? goldFor(t.seconds, hourlyNow) : 0
        return { ...next, rate: hourlyNow, amount }
      }))
    } else {
      const id = uid()
      setProjects((cur) => [...cur, { id, ...data, history: [{ status: data.status, date: dateKey() }] }])
      if (data.status === 'espera') onAddPlan(followUpItem({ id, name }, clients.find((c) => c.id === clientId)?.name ?? null, dateKey(), uid()))
    }
    setProjectDraft(null)
    setError('')
  }

  /** Mueve una postulación de etapa. Al pasar a Esperando resultado deja un pendiente en el backlog para ver la respuesta. */
  function moveProject(p: Project, status: ProjectStatus) {
    setProjects((cur) => cur.map((x) => (x.id === p.id ? withStatus(x, status, dateKey()) : x)))
    if (status === 'espera') onAddPlan(followUpItem(p, clients.find((c) => c.id === p.clientId)?.name ?? null, dateKey(), uid()))
  }

  /** Aplica el cambio de etapa que sugiere una alerta de la salud de ingresos. */
  function applyFix(fix: NonNullable<Signal['fix']>) {
    setClients((cur) => cur.map((c) => (c.id === fix.clientId ? withClientStatus(c, fix.type === 'pause' ? 'pausado' : 'activo', dateKey()) : c)))
  }

  function deleteProject(p: Project) {
    const n = payments.filter((x) => x.projectId === p.id).length
    if (!window.confirm(`¿Borrar el proyecto “${p.name}”? Las tareas ya registradas conservan su nombre y monto.${n ? ` Sus ${n} pago(s) también se borran.` : ''}`)) return
    setProjects((cur) => cur.filter((x) => x.id !== p.id))
    setPayments((cur) => cur.filter((x) => x.projectId !== p.id))
  }

  // ---- pagos ----
  /** Registra un cobro. Por defecto propone lo que falta cobrar del presupuesto. */
  function newPayment(p: Project) {
    const own = payments.filter((x) => x.projectId === p.id)
    const paid = own.filter((x) => x.paid).reduce((s, x) => s + x.amount, 0)
    const left = Math.max(0, (p.price ?? 0) - paid)
    setPaymentDraft({
      projectId: p.id,
      label: own.length === 0 ? 'Adelanto' : billingOf(p) === 'entrega' ? `Entrega ${own.length + 1}` : left > 0 ? 'Pago final' : `Pago ${own.length + 1}`,
      amount: billingOf(p) === 'entrega' && p.rate ? String(p.rate) : left > 0 && own.length > 0 ? String(left) : '',
      date: dateKey(),
    })
    setOpenPayments((o) => ({ ...o, [p.id]: true }))
    setError('')
  }

  function savePayment() {
    if (!paymentDraft) return
    const amount = parseAmount(paymentDraft.amount)
    if (amount <= 0) return setError('Poné el monto del pago.')
    setPayments((cur) => [...cur, { id: uid(), projectId: paymentDraft.projectId, label: paymentDraft.label.trim() || 'Pago', amount, date: paymentDraft.date || dateKey(), paid: true }])
    setPaymentDraft(null)
    setError('')
  }

  function savePayout(p: Payment) {
    setPayments((cur) => (cur.some((x) => x.id === p.id) ? cur.map((x) => (x.id === p.id ? p : x)) : [...cur, p]))
    setPayForm(null)
  }

  /** Paquete de evidencia para reclamar: Task IDs, inicios y fin, horas tuyas vs. pagadas, sin memos. */
  function exportEvidence(client: Client, row: ReconRow) {
    const md = evidenceMarkdown(client.name, row, tasks.filter((t) => (t.projectId ? projects.some((p) => p.id === t.projectId && p.clientId === client.id) : t.client === client.name)))
    download(`evidencia-${slug(client.name)}-${row.to}.md`, md, 'text/markdown;charset=utf-8')
  }

  const q = query.trim().toLowerCase()
  const match = (text: string) => !q || text.toLowerCase().includes(q)
  const isPersonal = (p: Project) => !p.clientId || !clients.some((c) => c.id === p.clientId)
  const personal = projects.filter(isPersonal)
  const statusOk = (p: Project) => !projectStatus || (projectStatus === 'proceso' ? isPipeline(p) : statusOf(p) === projectStatus)
  const showClients = clientFilter.length ? clients.filter((c) => clientFilter.includes(c.id)) : statusFilter === 'personal' ? [] : clients.filter((c) => !statusFilter || accountBucket(c) === statusFilter)
  const showPersonal = clientFilter.length ? clientFilter.includes('personal') : !statusFilter || statusFilter === 'personal'
  const groups = [
    ...showClients.map((c) => {
      const own = projects.filter((p) => p.clientId === c.id)
      // Si coincide el cliente se ven todos sus proyectos; si no, sólo los que coinciden.
      const found = match(c.name) ? own : own.filter((p) => match(p.name))
      return { client: c as Client | null, items: found.filter(statusOk), hidden: found.filter((p) => !statusOk(p)).length }
    }).filter((g) => !q || match(g.client!.name) || g.items.length > 0),
    ...(showPersonal ? [(() => { const found = personal.filter((p) => match(p.name) || match(PERSONAL)); return { client: null, items: found.filter(statusOk), hidden: found.filter((p) => !statusOk(p)).length } })()] : []),
  ]
  // Lista plana de proyectos: lo más reciente arriba.
  const flat = groups.flatMap((g) => g.items).sort((a, b) => lastWork(b.id).localeCompare(lastWork(a.id)) || a.name.localeCompare(b.name))
  const sheet = sheetId ? clients.find((c) => c.id === sheetId) ?? null : null
  const counts = ACCOUNT_BUCKETS.map((b) => ({ ...b, n: clients.filter((c) => accountBucket(c) === b.id).length }))
  const countOf = (id: AccountBucket) => counts.find((b) => b.id === id)!.n
  // Aceptación: de las postulaciones que ya tuvieron respuesta, en cuántas entraste.
  const decided = countOf('cuenta') + countOf('finalizado') + countOf('rechazado')

  function renderProject(p: Project, withClient = false) {
    const pt = projectTotals(p)
    const st = statusOf(p)
    const owner = clients.find((c) => c.id === p.clientId)
    const billing = billingOf(p)
    const usesPayments = billing === 'fijo' || billing === 'entrega'
    const perHour = pt.seconds > 0 && pt.amount > 0 ? pt.amount / (pt.seconds / 3600) : 0
    const price = p.price ?? 0
    return (
      <div className={`project-block ${st === 'terminado' ? 'project-done' : ''}`} key={p.id}>
        <div className={`project-row ${withClient ? 'flat' : ''}`}>
          <i className="dot" style={{ background: p.color }} />
          <strong>{p.name}</strong>
          {withClient && owner && <button className="text-button project-client" onClick={() => setSheetId(owner.id)} title="Ver ficha de la plataforma">{owner.name}</button>}
          {st !== 'activo' && <span className={`status-pill status-${st}`}>{PROJECT_STATUSES.find((x) => x.id === st)!.label}</span>}
          <span className="rate-badge">{billing === 'hora' ? (p.rate > 0 ? `${fmtShort(p.rate)} USD/h` : 'sin tarifa') : billing === 'fijo' ? `Presupuesto ${price ? `US$ ${fmtShort(price)}` : ''}` : billing === 'entrega' ? `${p.rate ? `US$ ${fmtShort(p.rate)} ` : ''}por entrega` : BILLING_LABEL[billing]}</span>
          <span className="project-meta">{fmtHours(pt.seconds)}{billing !== 'interno' && <> · US$ {fmtMoney(pt.amount)}{perHour > 0 && billing !== 'hora' && <> · {fmtShort(Math.round(perHour * 100) / 100)}/h reales</>}</>}</span>
          <div className="row-actions">
            {usesPayments && <button className="text-button" onClick={() => setOpenPayments((o) => ({ ...o, [p.id]: !o[p.id] }))}>Cobros ({pt.payments.length})</button>}
            <button className="icon-button" onClick={() => onNewNote({ projectId: p.id, clientId: null })} aria-label={`Nueva nota de ${p.name}`} title="Nuevo doc (instrucciones, guía…)"><BookPlus /></button>
            <button className="icon-button" onClick={() => editProject(p)} aria-label={`Editar ${p.name}`} title="Editar"><Pencil /></button>
            <button className="icon-button danger" onClick={() => deleteProject(p)} aria-label={`Borrar ${p.name}`} title="Borrar"><Trash2 /></button>
          </div>
        </div>
        {(() => {
          const own = wiki.filter((n) => n.projectId === p.id)
          return p.links?.length || own.length ? <div className="project-links">
            {p.links?.map((l, i) => <LinkChip key={i} link={l} />)}
            {own.slice(0, 4).map((n) => <button key={n.id} className="link-chip wiki-chip" onClick={() => onOpenNote(n.id)} title="Doc"><NotebookText /> {noteTitle(n)}</button>)}
            {own.length > 4 && <small className="muted">+{own.length - 4} en la wiki</small>}
          </div> : null
        })()}
        {billing === 'fijo' && (
          <div className="project-progress">
            {price > 0 && <div className="thin-track"><div style={{ width: `${Math.min(100, (pt.paid / price) * 100)}%` }} /></div>}
            <small>{price > 0 ? <>Cobrado <b>US$ {fmtShort(pt.paid)}</b> de {fmtShort(price)}{price - pt.paid > 0 ? <> · falta cobrar <b>US$ {fmtShort(price - pt.paid)}</b></> : ' · cobrado completo'}</> : <>Cobrado US$ {fmtShort(pt.paid)} · poné el presupuesto total editando el proyecto</>}</small>
            <button className="text-button" onClick={() => newPayment(p)}><Plus /> Registrar cobro</button>
          </div>
        )}
        {usesPayments && openPayments[p.id] && (
          <div className="payments">
            {pt.payments.length === 0 && <p className="muted-line">Todavía no registraste cobros.</p>}
            {[...pt.payments].sort((a, b) => a.date.localeCompare(b.date)).map((x) => (
              <div className="payment-row" key={x.id}>
                {x.paid ? <Check className="paid-icon" /> : <button className="pay-check" onClick={() => setPayments((cur) => cur.map((y) => (y.id === x.id ? { ...y, paid: true, date: dateKey() } : y)))} aria-label="Marcar como cobrado" title="Pendiente: tocá cuando lo cobres" />}
                <span className="payment-label">{x.label}</span>
                <span className="payment-date">{x.paid ? x.date.split('-').reverse().join('/') : 'pendiente'}</span>
                <strong>US$ {fmtMoney(x.amount)}</strong>
                <button className="icon-button danger" onClick={() => window.confirm(`¿Borrar “${x.label}”?`) && setPayments((cur) => cur.filter((y) => y.id !== x.id))} aria-label="Borrar cobro"><X /></button>
              </div>
            ))}
            {billing === 'entrega' && <div className="payment-actions"><button className="text-button" onClick={() => newPayment(p)}><Plus /> Registrar cobro</button></div>}
          </div>
        )}
      </div>
    )

  }

  // Los mismos campos sirven para crear (modal) y para editar dentro de la ficha.
  const clientFields = clientDraft ? (
            <div className="form-grid">
              <label>Nombre<input autoFocus={!clientDraft.id} value={clientDraft.name} onChange={(e) => setClientDraft({ ...clientDraft, name: e.target.value })} placeholder="Ej. Outlier, Upwork, LinkedIn" /></label>
              <label>Página para ingresar<input value={clientDraft.url} onChange={(e) => setClientDraft({ ...clientDraft, url: e.target.value })} placeholder="app.outlier.ai/login" inputMode="url" /><small className="field-help">El link que usás para entrar a trabajar. Queda como botón en la ficha y en la lista.</small></label>
              <div className="field"><span>Etapa</span><div className="segmented small wrap">{STATUSES.map((s) => <button type="button" key={s.id} title={s.help} className={clientStatus(clientDraft) === s.id ? 'seg-on' : ''} onClick={() => setClientDraft({ ...clientDraft, status: s.id })}>{s.label}</button>)}</div><small className="field-help">{STATUSES.find((s) => s.id === clientStatus(clientDraft))!.help}</small></div>
              <label>En la plataforma desde<input type="date" value={clientDraft.since} onChange={(e) => setClientDraft({ ...clientDraft, since: e.target.value })} /></label>
              <div className="field"><span>Rol en tu stack</span><div className="segmented small wrap"><button type="button" className={!clientDraft.role ? 'seg-on' : ''} onClick={() => setClientDraft({ ...clientDraft, role: '' })}>Sin rol</button>{PLATFORM_ROLES.map((r) => <button type="button" key={r.id} title={r.help} className={clientDraft.role === r.id ? 'seg-on' : ''} onClick={() => setClientDraft({ ...clientDraft, role: r.id })}>{r.label}</button>)}</div><small className="field-help">{PLATFORM_ROLES.find((r) => r.id === clientDraft.role)?.help ?? 'Earner: tu motor. Ancla: volumen estable. Unicornio: esporádica y cara.'}</small></div>
              <div className="field"><span>Reglas del contrato</span>
                <div className="modal-fields two">
                  <select value={clientDraft.ai} onChange={(e) => setClientDraft({ ...clientDraft, ai: e.target.value as AiPolicy | '' })} aria-label="Uso de IA"><option value="">Uso de IA…</option>{AI_POLICIES.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</select>
                  <select value={clientDraft.others} onChange={(e) => setClientDraft({ ...clientDraft, others: e.target.value as OthersPolicy | '' })} aria-label="Otras plataformas"><option value="">Otras plataformas…</option>{OTHERS_POLICIES.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</select>
                </div>
                <input value={clientDraft.tracker} onChange={(e) => setClientDraft({ ...clientDraft, tracker: e.target.value })} placeholder="Registro de horas: Hubstaff, Insightful, capturas cada minuto…" aria-label="Registro de horas" maxLength={80} />
                <small className="field-help">Se muestran al empezar el día, para no mezclar las reglas de una con otra. El detalle va en la guía “Reglas de cada plataforma” de Docs.</small>
              </div>
              <div className="field"><span>Objetivo y fecha de salida</span>
                <div className="modal-fields two">
                  <span className="rate-input"><input inputMode="decimal" value={clientDraft.trialHours} onChange={(e) => setClientDraft({ ...clientDraft, trialHours: e.target.value })} placeholder="5" aria-label="Horas por semana mínimas" /><span>h/sem</span></span>
                  <input type="date" value={clientDraft.trialUntil} onChange={(e) => setClientDraft({ ...clientDraft, trialUntil: e.target.value })} aria-label="Fecha de salida" />
                </div>
                <small className="field-help">Ej.: “si para esa fecha no me da 5 horas por semana, la dejo”. Al llegar la fecha, el semáforo te dice si cumplió.</small>
              </div>
              <div className="field"><span>Cómo te pagan</span>
                <div className="modal-fields two">
                  <select value={clientDraft.payMethod} onChange={(e) => setClientDraft({ ...clientDraft, payMethod: e.target.value })} aria-label="Método de pago"><option value="">Método…</option>{PAY_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}</select>
                  <input value={clientDraft.payDay} onChange={(e) => setClientDraft({ ...clientDraft, payDay: e.target.value })} placeholder="Cuándo: martes a la noche (PT)" aria-label="Cuándo pagan" />
                </div>
                <input value={clientDraft.payer} onChange={(e) => setClientDraft({ ...clientDraft, payer: e.target.value })} placeholder="Nombre con el que aparece el pago (ej. Scale AI, Inc.)" aria-label="Nombre del pagador" />
                <small className="field-help">Así reconocés el pago en Airtm o tu banco y sabés quién te lo hizo.</small>
              </div>
              <LinksEditor names={linkNames} links={clientDraft.links} onChange={(links) => setClientDraft({ ...clientDraft, links })} urlPlaceholder="app.outlier.ai" />
              <label>Notas rápidas<textarea rows={3} value={clientDraft.notes} onChange={(e) => setClientDraft({ ...clientDraft, notes: e.target.value })} placeholder="Próximos pasos, recordatorios cortos…" /><small className="field-help">Para instrucciones o guías largas, mejor un doc (desde la ficha).</small></label>
              <div className="field"><span>Color</span><div className="swatches">{PALETTE.map((col) => <button type="button" key={col} className={clientDraft.color === col ? 'swatch-on' : ''} style={{ background: col }} onClick={() => setClientDraft({ ...clientDraft, color: col })} aria-label={`Color ${col}`} />)}</div></div>
            </div>
  ) : null

  return (
    <section className="view">
      <div className="view-heading">
        <div><h2>Plataformas</h2><p className="view-sub">Cada plataforma (Outlier, LinkedIn, Upwork…) tiene su etapa y sus proyectos, cada uno con su tarifa por hora y sus links (Slack, Meet, manuales). En <b>Personal</b> va lo tuyo, sin plataforma: suma tiempo, no plata.</p></div>
        <div className="heading-actions">
          <button className="ghost-button" onClick={() => setPayForm({ clientId: defaultClientId(clients, payments) })} disabled={clients.length === 0} title="Anotá lo que una plataforma te pagó (Airtm, PayPal…) para compararlo con tus horas"><Landmark /> Registrar pago</button>
          <button className="ghost-button" onClick={() => newProject('', PALETTE[projects.length % PALETTE.length])}><FolderPlus /> Nuevo proyecto</button>
          <button className="primary-button" onClick={newClient}><UserPlus /> Nueva plataforma</button>
        </div>
      </div>

      <HealthPanel health={health} settings={settings} setSettings={setSettings} onTodo={(text) => onAddPlan({ id: uid(), date: '', text, projectId: null, hours: 0, done: false })} onFix={applyFix} guideFor={(tag) => { const n = findGuide(wiki, tag); return n ? { id: n.id, title: noteTitle(n) } : null }} onOpenGuide={onOpenNote} />

      {(() => {
        const shares = concentration(clients, projects, tasks, payments, dateKey(), 90)
        const top = shares[0]
        if (!top || shares.length === 0) return null
        // El aviso de concentración ya lo da el semáforo: acá sólo el reparto.
        return (
          <div className="concentration">
            <div className="concentration-head"><span>De dónde sale tu plata (últimos 90 días){top.pct > CONCENTRATION_LIMIT ? <> · <b>{top.pct}%</b> de {top.name}</> : null}</span></div>
            <div className="concentration-bar" role="img" aria-label={shares.map((x) => `${x.name} ${x.pct}%`).join(', ')}>{shares.map((x) => <i key={x.id} style={{ width: `${x.pct}%`, background: x.color }} title={`${x.name} ${x.pct}%`} />)}</div>
            <div className="concentration-legend">{shares.map((x) => <span key={x.id}><i className="dot" style={{ background: x.color }} /> {x.name} <b>{x.pct}%</b> <small>US$ {fmtShort(Math.round(x.amount))}</small></span>)}</div>
          </div>
        )
      })()}

      {clients.length > 0 && <div className="accounts">
        <div className="accounts-head">
          <span><b>{countOf('cuenta')}</b> cuenta{countOf('cuenta') === 1 ? '' : 's'} para taskear · <b>{countOf('proceso')}</b> plataforma{countOf('proceso') === 1 ? '' : 's'} en proceso · <b>{countOf('rechazado')}</b> rechazo{countOf('rechazado') === 1 ? '' : 's'}</span>
          {decided > 0 && <small>Te aceptaron en {countOf('cuenta') + countOf('finalizado')} de {decided} ({Math.round(((countOf('cuenta') + countOf('finalizado')) / decided) * 100)}%)</small>}
        </div>
        <div className="accounts-bar" role="img" aria-label={counts.map((b) => `${b.label} ${b.n}`).join(', ')}>{counts.filter((b) => b.n > 0).map((b) => <i key={b.id} className={`acc-${b.id}`} style={{ flex: b.n }} title={`${b.label}: ${b.n}`} />)}</div>
        <div className="accounts-filter" role="tablist" aria-label="Filtrar plataformas">
          <button role="tab" aria-selected={!statusFilter} className={!statusFilter ? 'seg-on' : ''} onClick={() => setStatusFilter('')}>Todas <small>{clients.length}</small></button>
          {counts.map((b) => <button key={b.id} role="tab" title={b.help} aria-selected={statusFilter === b.id} className={statusFilter === b.id ? 'seg-on' : ''} onClick={() => { setStatusFilter(b.id); setLayout('clientes') }}><i className={`acc-${b.id}`} /> {b.label} <small>{b.n}</small></button>)}
          <button role="tab" aria-selected={statusFilter === 'personal'} className={statusFilter === 'personal' ? 'seg-on' : ''} onClick={() => { setStatusFilter('personal'); setLayout('clientes') }}>{PERSONAL} <small>{personal.length}</small></button>
        </div>
        {countOf('cuenta') < MIN_ACCOUNTS && <p className="accounts-tip">Conviene tener al menos {MIN_ACCOUNTS} cuentas en paralelo: las plataformas de AI training se quedan sin tareas de un día para el otro, y con varias seguís taskeando en otra.</p>}
      </div>}

      <div className="clients-toolbar">
        <div className="segmented small" role="tablist" aria-label="Vista">
          <button role="tab" aria-selected={layout === 'clientes'} className={layout === 'clientes' ? 'seg-on' : ''} onClick={() => setLayout('clientes')}><Users /> Por plataforma</button>
          <button role="tab" aria-selected={layout === 'proyectos'} className={layout === 'proyectos' ? 'seg-on' : ''} onClick={() => setLayout('proyectos')}><LayoutList /> Proyectos</button>
          <button role="tab" aria-selected={layout === 'postulaciones'} className={layout === 'postulaciones' ? 'seg-on' : ''} onClick={() => setLayout('postulaciones')}><Target /> Postulaciones <small>{projects.filter(isPipeline).length}</small></button>
          <button role="tab" aria-selected={layout === 'radar'} className={layout === 'radar' ? 'seg-on' : ''} onClick={() => setLayout('radar')} title="Gente que seguís, señales del mercado y plataformas por probar"><RadarIcon /> Radar {radarAlerts > 0 && <small>{radarAlerts}</small>}</button>
        </div>
        <label className="search-input clients-search"><Search /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar plataforma o proyecto" aria-label="Buscar plataforma o proyecto" />{query && <button className="icon-button" onClick={() => setQuery('')} aria-label="Limpiar búsqueda"><X /></button>}</label>
      </div>
      {layout !== 'postulaciones' && layout !== 'radar' && <div className="task-filters">
        <MultiFilter options={[...clients.map((c) => ({ id: c.id, label: c.name })), { id: 'personal', label: PERSONAL_FILTER }]} value={clientFilter} onChange={setClientFilter} allLabel="Todas las plataformas" noun="plataformas" />
        <select value={projectStatus} onChange={(e) => setProjectStatus(e.target.value as StageFilter)} aria-label="Estado de los proyectos"><option value="activo">Proyectos activos</option><option value="proceso">En proceso (postulaciones)</option><option value="sin_tareas">Sin tareas</option><option value="pausado">Proyectos pausados</option><option value="rechazado">Proyectos rechazados</option><option value="terminado">Proyectos terminados</option><option value="">Todos los proyectos</option></select>
        {(clientFilter.length > 0 || projectStatus !== 'activo' || statusFilter) && <button className="text-button" onClick={() => { setClientFilter([]); setProjectStatus('activo'); setStatusFilter('') }}><X /> Limpiar</button>}
      </div>}

      {layout === 'radar' ? (
        <RadarView clients={clients} contacts={contacts} signals={signals} setContacts={setContacts} setSignals={setSignals} setClients={setClients} onAddPlan={onAddPlan} onOpenClient={setSheetId} wiki={wiki} onOpenNote={onOpenNote} onNewGuide={onNewGuide} onNewIdea={onNewIdea} today={dateKey()} />
      ) : layout === 'postulaciones' ? (
        <PipelineView projects={projects} clients={clients} tasks={tasks} today={dateKey()} onMove={moveProject} onEdit={editProject} onNew={() => newProject('', PALETTE[projects.length % PALETTE.length], 'postulado')} />
      ) : layout === 'proyectos' ? (
        <div className="client-card project-list">
          {flat.length === 0 ? <p className="muted-line">No hay proyectos con estos filtros.</p> : flat.map((p) => renderProject(p, true))}
        </div>
      ) : (
      <div className="client-list">
        {groups.map(({ client, items, hidden }) => {
          if (!client && items.length === 0 && hidden === 0) return null
          const key = client?.id ?? 'none'
          const tot = clientTotals(client)
          const status = clientStatus(client)
          return (
            <div className="client-card" key={key}>
              <div className="client-head">
                <button className="client-collapse" onClick={() => setCollapsed((c) => ({ ...c, [key]: !c[key] }))} aria-label={collapsed[key] ? 'Mostrar proyectos' : 'Ocultar proyectos'}>{collapsed[key] ? <ChevronRight /> : <ChevronDown />}</button>
                {client ? (
                  <button className="client-open" onClick={() => setSheetId(client.id)} title="Ver ficha de la plataforma">
                    <i className="client-avatar" style={{ color: client.color }}>{client.name.slice(0, 1).toUpperCase()}</i>
                    <div className="client-title">
                      <strong>{client.name}<span className={`status-pill status-${status}`}>{STATUSES.find((s) => s.id === status)!.label}</span>{client.role && <span className="role-pill" title={PLATFORM_ROLES.find((r) => r.id === client.role)!.help}>{PLATFORM_ROLES.find((r) => r.id === client.role)!.label}</span>}</strong>
                      <span>{items.length} proyecto{items.length === 1 ? '' : 's'}{projectStatus ? ` ${filterLabel(projectStatus)}${items.length === 1 ? '' : 's'}` : ''} · {fmtHours(tot.seconds)} · US$ {fmtMoney(tot.amount)}{rateRange(items)}{status === 'activo' && (() => { const d = idleDays(tot.tasks); return d >= IDLE_DAYS ? <> · <span className="idle-hint" title="¿Pasarla a En pausa?">{Number.isFinite(d) ? `sin taskear hace ${d} días` : 'sin tareas registradas'}</span></> : null })()}</span>
                    </div>
                  </button>
                ) : <>
                  <i className="client-avatar" style={{ color: 'var(--muted)' }}>—</i>
                  <div className="client-title"><strong>{PERSONAL}</strong><span>{items.length} proyecto{items.length === 1 ? '' : 's'} · {fmtHours(tot.seconds)}</span></div>
                </>}
                {!client && <div className="row-actions"><button className="icon-button" onClick={() => newProject('', PALETTE[projects.length % PALETTE.length])} aria-label="Agregar proyecto personal" title="Agregar proyecto personal"><FolderPlus /></button></div>}
                {client && <div className="row-actions">
                  {client.url && <a className="icon-button" href={client.url} target="_blank" rel="noreferrer noopener" aria-label={`Ingresar a ${client.name}`} title={`Ingresar: ${client.url}`}><ExternalLink /></a>}
                  {status === 'activo' && (() => {
                    // Días sin tareas: alimentan la sequía del semáforo. Se marca acá cuando entrás y no hay nada.
                    const empty = (client.emptyDays ?? []).includes(dateKey())
                    return <button className={`ghost-button empty-toggle ${empty ? 'seg-on' : ''}`} onClick={() => setClients((cs) => cs.map((c) => (c.id === client.id ? toggleEmpty(c, dateKey()) : c)))} aria-pressed={empty} title={empty ? 'Desmarcar: sí hay tareas hoy' : 'Entraste y hoy no hay tareas: cuenta para el semáforo (sequía)'}><CircleSlash /> {empty ? 'Hoy sin tareas' : 'Sin tareas hoy'}</button>
                  })()}
                  <button className="icon-button" onClick={() => setSheetId(client.id)} aria-label={`Ficha de ${client.name}`} title="Ver ficha"><IdCard /></button>
                  <button className="icon-button" onClick={() => newProject(client.id, client.color)} aria-label={`Agregar proyecto a ${client.name}`} title="Agregar proyecto"><FolderPlus /></button>
                </div>}
              </div>
              {!collapsed[key] && (
                <div className="project-rows">
                  {items.length === 0 && hidden === 0 && <p className="muted-line">Sin proyectos. Tocá <FolderPlus className="inline-icon" /> para agregar uno.</p>}
                  {items.map((p) => renderProject(p))}
                  {hidden > 0 && <button className="text-button hidden-projects" onClick={() => setProjectStatus('')}>+ {hidden} proyecto{hidden === 1 ? '' : 's'} más (en proceso, pausados o terminados)</button>}
                </div>
              )}
            </div>
          )
        })}
        {q && groups.every((g) => g.items.length === 0 && !g.client) && <p className="empty-list">No hay plataformas ni proyectos con “{query}”.</p>}
        {clients.length === 0 && projects.length === 0 && <p className="empty-list">Todavía no cargaste plataformas. Tocá “Nueva plataforma”.</p>}
      </div>
      )}

      {sheet && (() => {
        const tot = clientTotals(sheet)
        const status = clientStatus(sheet)
        const fin = platformFinance(sheet, projects, tasks, payments)
        const recon = reconcile(sheet, projects, tasks, payments)
        const month = dateKey().slice(0, 7)
        const monthSecs = tot.tasks.filter((t) => t.date.startsWith(month)).reduce((s, t) => s + t.seconds, 0)
        const editing = clientDraft?.id === sheet.id
        const recentTasks = [...tot.tasks].sort((a, b) => (b.date + (b.start ?? '')).localeCompare(a.date + (a.start ?? '')) || b.id - a.id)
        const last = recentTasks[0]?.date
        const first = [...tot.tasks].sort((a, b) => a.date.localeCompare(b.date))[0]?.date
        const received = payments.filter((x) => x.paid && x.projectId === null && paymentClientId(x, projects) === sheet.id).sort((a, b) => b.date.localeCompare(a.date))
        return (
          <div className="modal-backdrop" onClick={() => { if (!editing) setSheetId(null) }}>
            <div className="modal-card wide client-sheet" onClick={(e) => e.stopPropagation()}>
              <button className="modal-close" onClick={() => { setClientDraft(null); setError(''); setSheetId(null) }} aria-label="Cerrar"><X /></button>
              <div className="sheet-head">
                <i className="client-avatar big" style={{ color: sheet.color }}>{sheet.name.slice(0, 1).toUpperCase()}</i>
                <div><h2>{sheet.name}</h2>{editing && <small className="muted">Editando la ficha</small>}<span className={`status-pill status-${status}`}>{STATUSES.find((s) => s.id === status)!.label}</span></div>
                {sheet.url && !editing && <a className="primary-button sheet-enter" href={sheet.url} target="_blank" rel="noreferrer noopener" title={sheet.url}><ExternalLink /> Ingresar <small>{hostOf(sheet.url)}</small></a>}
              </div>

              {editing && <div className="sheet-edit">
                {clientFields}
                {error && <p className="form-error">{error}</p>}
                <div className="modal-actions"><button className="ghost-button danger-text" onClick={() => deleteClient(sheet)}><Trash2 /> Borrar plataforma</button><button className="ghost-button" onClick={() => { setClientDraft(null); setError('') }}>Cancelar</button><button className="primary-button" onClick={saveClient}><Check /> Guardar</button></div>
              </div>}
              {!editing && <>
              <dl className="sheet-data">
                <div><dt>Etapa</dt><dd>{STATUSES.find((s) => s.id === status)!.help}</dd></div>
                <div><dt>En la plataforma desde</dt><dd>{sheet.since ? fmtDate(sheet.since) : first ? fmtDate(first) : <span className="muted">—</span>}</dd></div>
                <div><dt>Última vez que taskeaste</dt><dd>{last ? fmtDate(last) : <span className="muted">Nunca</span>}</dd></div>
                {sheet.role && <div><dt>Rol</dt><dd><b>{PLATFORM_ROLES.find((r) => r.id === sheet.role)!.label}</b> · {PLATFORM_ROLES.find((r) => r.id === sheet.role)!.help}</dd></div>}
                {(sheet.ai || sheet.others || sheet.tracker) && <div><dt>Reglas</dt><dd>{[AI_POLICIES.find((a) => a.id === sheet.ai)?.label, OTHERS_POLICIES.find((a) => a.id === sheet.others)?.label, sheet.tracker].filter(Boolean).join(' · ')}</dd></div>}
                {(() => { const tr = trialStatus(sheet, tot.tasks, dateKey()); return tr ? <div><dt>Fecha de salida</dt><dd>{tr.due ? (tr.met ? 'Cumplió' : 'No cumplió') : `Faltan ${tr.daysLeft} días`}: {String(tr.avg).replace('.', ',')} h por semana de {String(tr.minHours).replace('.', ',')} ({sheet.trial!.until.split('-').reverse().join('/')})</dd></div> : null })()}
                <div><dt>Cómo te pagan</dt><dd>{[sheet.payDay, sheet.payMethod, sheet.payer ? `figura como “${sheet.payer}”` : ''].filter(Boolean).join(' · ') || <span className="muted">Sin cargar: editá la ficha</span>}</dd></div>
              </dl>

              <div className="sheet-stats">
                <div><span>Horas totales</span><strong>{fmtHours(tot.seconds)}</strong></div>
                <div><span>Este mes</span><strong>{fmtHours(monthSecs)}</strong></div>
                <div title="Horas × tarifa, más cobros de presupuesto y bonus"><span>Ganado (estimado)</span><strong>US$ {fmtShort(Math.round(tot.amount * 100) / 100)}</strong></div>
                <div title="Lo que la plataforma te pagó de verdad"><span>Cobrado</span><strong>US$ {fmtShort(fin.collected)}</strong></div>
                <div title="Lo ganado ÷ todas las horas en la plataforma, también las que no pagan"><span>Tarifa efectiva{fin.effectiveRate > 0 && !fin.effectiveIsReal ? ' (est.)' : ''}</span><strong>{fin.effectiveRate > 0 ? `US$ ${fmtShort(fin.effectiveRate)}/h` : '—'}</strong></div>
                <div title="Tiempo no facturable: assessments, onboarding sin pago, esperas de tareas"><span>Tiempo sin pago</span><strong>{fmtHours(fin.unpaidSeconds)}</strong></div>
                <div title="Horas trabajadas después del último pago registrado"><span>Esperando pago</span><strong>{fin.awaiting > 0 ? `US$ ${fmtShort(fin.awaiting)}` : '—'}</strong></div>
                {(() => { const av = availability(sheet, tot.tasks, dateKey()); return <div title={`Días con tareas (${av.worked}) contra días que entraste y no había (${av.empty}), en 30 días. Marcalos con “Sin tareas” en Inicio.`}><span>Días con tareas</span><strong>{av.pct === null ? '—' : `${av.pct}%`}</strong></div> })()}
                {(() => { const ew = emptyWeeks(tot.tasks, sheet.since || first || '', dateKey()); return <div title="Semanas sin ninguna tarea en los últimos 3 meses (desde que estás en la plataforma)"><span>Semanas sin tareas</span><strong>{ew.total ? `${ew.empty} de ${ew.total}` : '—'}</strong></div> })()}
                <div><span>Por cobrar (presupuestos)</span><strong>US$ {fmtShort(Math.round(tot.pending * 100) / 100)}</strong></div>
              </div>

              {sheet.links?.length ? <div className="sheet-section">
                <h4>Links rápidos <small>{sheet.links.length}</small></h4>
                <div className="sheet-links">{sheet.links.map((l, i) => <LinkChip key={i} link={l} />)}</div>
              </div> : null}
              {sheet.notes ? <div className="sheet-section">
                <h4>Notas rápidas</h4>
                <p className="client-notes">{sheet.notes}</p>
              </div> : null}

              {(() => {
                const ns = wiki.filter((n) => inScope(n, `c:${sheet.id}`, projects)).sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.updated.localeCompare(a.updated))
                return <div className="sheet-section">
                  <h4>Docs <small>{ns.length}</small></h4>
                  {ns.length === 0 && <p className="muted-line">Instrucciones, guías y lo que vas a volver a leer: en Docs, no en las notas de acá ni en los memos.</p>}
                  {ns.map((n) => { const p = projects.find((x) => x.id === n.projectId); return <div className="sheet-row" key={n.id}><NotebookText className="inline-icon" /><button className="text-button sheet-note" onClick={() => onOpenNote(n.id)}>{noteTitle(n)}</button><small>{p ? p.name : 'Toda la plataforma'}</small></div> })}
                  <button className="text-button" onClick={() => onNewNote({ projectId: null, clientId: sheet.id })}><BookPlus /> Nueva nota de la plataforma</button>
                </div>
              })()}

              <div className="sheet-section">
                <h4>Proyectos <small>{tot.projects.length}</small></h4>
                {tot.projects.length === 0 && <p className="muted-line">Sin proyectos.</p>}
                {tot.projects.map((p) => {
                  const pt = projectTotals(p)
                  const st = statusOf(p)
                  return <div className="sheet-row" key={p.id}><i className="dot" style={{ background: p.color }} /><span>{p.name}</span>{st !== 'activo' && <span className={`status-pill status-${st}`}>{PROJECT_STATUSES.find((x) => x.id === st)!.label}</span>}<small>{fmtHours(pt.seconds)} · US$ {fmtShort(Math.round(pt.amount * 100) / 100)}</small><button className="icon-button" onClick={() => editProject(p)} aria-label={`Editar ${p.name}`} title="Editar proyecto"><Pencil /></button></div>
                })}
              </div>

              <div className="sheet-section">
                <h4>Pagos recibidos <small>{received.length}</small></h4>
                {received.length === 0 && <p className="muted-line">Todavía no registraste pagos de esta plataforma. Anotalos para comparar lo que te pagaron con tus horas.</p>}
                {recon.length > 0 && <div className="recon">
                  <div className="recon-row recon-head"><span>Período</span><span>Tus horas</span><span>Estimado</span><span>Pagado</span><span>Diferencia</span><span /></div>
                  {[...recon].reverse().map((r) => <div className="recon-row" key={r.payment.id}>
                    <span>{r.from ? `${fmtDate(r.from)} → ` : 'hasta '}{fmtDate(r.to)}</span>
                    <span>{fmtHours(r.seconds)}{r.paidHours !== null && <small> · pagaron {r.paidHours}h</small>}</span>
                    <span>US$ {fmtMoney(r.estimated)}</span>
                    <span>US$ {fmtMoney(r.paid)}</span>
                    <span className={Math.abs(r.diffPct) >= 5 && r.estimated > 0 ? (r.diff < 0 ? 'diff-bad' : 'diff-good') : 'diff-ok'}>{r.estimated > 0 ? `${r.diff >= 0 ? '+' : '−'}${fmtMoney(Math.abs(r.diff))} (${r.diffPct > 0 ? '+' : ''}${r.diffPct}%)` : '—'}</span>
                    <button className="icon-button" onClick={() => exportEvidence(sheet, r)} aria-label="Descargar evidencia para reclamar" title="Evidencia para reclamar: Task IDs, inicios y fin, sin memos"><FileText /></button>
                  </div>)}
                </div>}
                {received.map((x) => <div className="sheet-row" key={x.id}><span>{x.label}<em>{PAYMENT_KIND_LABEL[paymentKind(x)]}{x.method ? ` · ${x.method}` : ''}{x.fee ? ` · comisión US$ ${fmtMoney(x.fee)}` : ''}</em></span><small>{fmtDate(x.date)} · <b>US$ {fmtMoney(x.amount)}</b></small><button className="icon-button" onClick={() => setPayForm(x)} aria-label="Editar pago" title="Editar"><Pencil /></button><button className="icon-button danger" onClick={() => window.confirm(`¿Borrar “${x.label}”?`) && setPayments((cur) => cur.filter((y) => y.id !== x.id))} aria-label="Borrar pago" title="Borrar"><X /></button></div>)}
                <button className="text-button" onClick={() => setPayForm({ clientId: sheet.id })}><Plus /> Registrar pago recibido</button>
                <button className="text-button" onClick={() => setPayForm({ clientId: sheet.id, bonus: true })}><Plus /> Registrar bonus / rewards</button>
              </div>

              <div className="sheet-section">
                <h4>Últimas tareas <small>{tot.tasks.length}</small></h4>
                {recentTasks.length === 0 && <p className="muted-line">Todavía no taskeaste en esta plataforma.</p>}
                {recentTasks.slice(0, 8).map((t) => <div className="sheet-row task" key={t.id}><span>{t.name}{t.note && <em><StickyNote className="inline-icon" /> {t.note}</em>}</span><small>{fmtDate(t.date)} · {fmtHours(t.seconds)}</small></div>)}
              </div>

              <div className="modal-actions">
                <button className="ghost-button danger-text" onClick={() => deleteClient(sheet)}><Trash2 /> Borrar</button>
                <ExportMenu tasks={tot.tasks} title={`Trabajo en ${sheet.name}`} label="Exportar trabajo" />
                <button className="ghost-button" onClick={() => newProject(sheet.id, sheet.color)}><FolderPlus /> Proyecto</button>
                <button className="primary-button" onClick={() => editClient(sheet)}><Pencil /> Editar</button>
              </div>
              </>}
            </div>
          </div>
        )
      })()}

      {clientDraft && !clientDraft.id && (
        <div className="modal-backdrop" onClick={() => setClientDraft(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setClientDraft(null)} aria-label="Cerrar"><X /></button>
            <h2>Nueva plataforma</h2>
            {clientFields}
            {error && <p className="form-error">{error}</p>}
            <div className="modal-actions"><button className="ghost-button" onClick={() => setClientDraft(null)}>Cancelar</button><button className="primary-button" onClick={saveClient}>Guardar</button></div>
          </div>
        </div>
      )}

      {projectDraft && (
        <div className="modal-backdrop" onClick={() => setProjectDraft(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setProjectDraft(null)} aria-label="Cerrar"><X /></button>
            <h2>{projectDraft.id ? 'Editar proyecto' : 'Nuevo proyecto'}</h2>
            <div className="form-grid">
              <label>Nombre<input autoFocus value={projectDraft.name} onChange={(e) => setProjectDraft({ ...projectDraft, name: e.target.value })} placeholder="Ej. AI trainer, Onboarding Meridial" /></label>
              <div className="field"><span>Etapa</span><div className="segmented small wrap">{PROJECT_STATUSES.map((x) => <button type="button" key={x.id} className={projectDraft.status === x.id ? 'seg-on' : ''} onClick={() => setProjectDraft({ ...projectDraft, status: x.id })}>{x.label}</button>)}</div><small className="field-help">{PROJECT_STATUSES.find((x) => x.id === projectDraft.status)!.help}. Los rechazados y terminados no aparecen al elegir proyecto en el timer.{projectDraft.status === 'espera' && ' Al guardar se anota en el backlog un recordatorio para ver el resultado.'}</small></div>
              <label>Plataforma<select value={projectDraft.clientId} onChange={(e) => setProjectDraft({ ...projectDraft, clientId: e.target.value, billing: e.target.value ? (projectDraft.billing === 'interno' ? 'hora' : projectDraft.billing) : 'interno' })}><option value="">{PERSONAL}</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
              {!projectDraft.clientId ? <small className="field-help">Proyecto personal: registrás el tiempo que le dedicás (CV, LinkedIn, buscar trabajo), sin tarifa ni cobros.</small> : <>
              <div className="field"><span>Cómo se cobra</span>
                <div className="segmented small wrap">{(projectDraft.billing === 'entrega' ? [...BILLINGS, 'entrega' as Billing] : BILLINGS).map((b) => <button type="button" key={b} className={projectDraft.billing === b ? 'seg-on' : ''} onClick={() => setProjectDraft({ ...projectDraft, billing: b })}>{BILLING_LABEL[b]}</button>)}</div>
                <small className="field-help">{BILLING_HELP[projectDraft.billing]}</small>
              </div>
              {projectDraft.billing === 'hora' && <label>Tarifa por hora<span className="rate-input"><span>US$</span><input inputMode="decimal" value={projectDraft.rate} onChange={(e) => setProjectDraft({ ...projectDraft, rate: e.target.value })} placeholder="0" /><span>/h</span></span></label>}
              {projectDraft.billing === 'entrega' && <label>Precio por entrega<span className="rate-input"><span>US$</span><input inputMode="decimal" value={projectDraft.rate} onChange={(e) => setProjectDraft({ ...projectDraft, rate: e.target.value })} placeholder="0" /></span></label>}
              {projectDraft.billing === 'fijo' && <label>Precio total<span className="rate-input"><span>US$</span><input inputMode="decimal" value={projectDraft.price} onChange={(e) => setProjectDraft({ ...projectDraft, price: e.target.value })} placeholder="2000" /></span></label>}
              </>}
              <LinksEditor names={linkNames} links={projectDraft.links} onChange={(links) => setProjectDraft({ ...projectDraft, links })} />
              <div className="field"><span>Color</span><div className="swatches">{PALETTE.map((col) => <button type="button" key={col} className={projectDraft.color === col ? 'swatch-on' : ''} style={{ background: col }} onClick={() => setProjectDraft({ ...projectDraft, color: col })} aria-label={`Color ${col}`} />)}</div></div>
            </div>
            {error && <p className="form-error">{error}</p>}
            <div className="modal-actions"><button className="ghost-button" onClick={() => setProjectDraft(null)}>Cancelar</button><button className="primary-button" onClick={saveProject}>Guardar proyecto</button></div>
          </div>
        </div>
      )}

      {payForm && <PaymentForm clients={clients} projects={projects} payments={payments} start={payForm} onSave={savePayout} onClose={() => setPayForm(null)} />}

      {paymentDraft && (
        <div className="modal-backdrop" onClick={() => setPaymentDraft(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setPaymentDraft(null)} aria-label="Cerrar"><X /></button>
            <h2>Registrar cobro</h2>
            <p>{projects.find((p) => p.id === paymentDraft.projectId)?.name}</p>
            <div className="form-grid">
              <label>Concepto<input value={paymentDraft.label} onChange={(e) => setPaymentDraft({ ...paymentDraft, label: e.target.value })} placeholder="Adelanto" /></label>
              <div className="modal-fields two">
                <label>Monto<span className="rate-input"><span>US$</span><input autoFocus inputMode="decimal" value={paymentDraft.amount} onChange={(e) => setPaymentDraft({ ...paymentDraft, amount: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && savePayment()} placeholder="0" /></span></label>
                <label>Fecha<input type="date" value={paymentDraft.date} onChange={(e) => setPaymentDraft({ ...paymentDraft, date: e.target.value })} /></label>
              </div>
            </div>
            {error && <p className="form-error">{error}</p>}
            <div className="modal-actions"><button className="ghost-button" onClick={() => setPaymentDraft(null)}>Cancelar</button><button className="primary-button" onClick={savePayment}>Guardar cobro</button></div>
          </div>
        </div>
      )}
    </section>
  )
}

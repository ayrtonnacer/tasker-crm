'use client'

import { useMemo, useRef, useState, type ReactNode } from 'react'
import { CalendarDays, CalendarPlus, Check, List, Pencil, Play, Plus, Repeat, Search, StickyNote, Trash2, Undo2, X } from 'lucide-react'
import { PERSONAL, PERSONAL_FILTER, canBill, dateKey, fmtHours, fmtMoney, parseTags, uid, type Client, type PlanItem, type Priority, type Project, type Routine, type Task } from '@/lib/game'
import { CalendarView } from './calendar-view'
import { ExportMenu } from './export-menu'
import { MultiFilter } from './multi-filter'
import { WIP_TODAY, dueLabel, fmtMinutes, prioritized, todayList } from '@/lib/plan'
import { ProjectPicker } from './project-picker'
import { TaskRow } from './task-row'

const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
// Lunes primero, como se piensa la semana. El número es el de Date.getDay().
const WEEK: { day: number; letter: string }[] = [{ day: 1, letter: 'L' }, { day: 2, letter: 'M' }, { day: 3, letter: 'X' }, { day: 4, letter: 'J' }, { day: 5, letter: 'V' }, { day: 6, letter: 'S' }, { day: 0, letter: 'D' }]
const DAYS_PAGE = 14
const WEEKDAYS_ONLY = [1, 2, 3, 4, 5]
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6]

// Una tarea del backlog y una rutina se cargan con el mismo formulario: la rutina es una tarea que se repite.
// `fromPlan` / `fromRoutine`: la tarea era de la otra clase y al guardar se pasa (se borra la de antes).
type RoutineDraft = { id?: string; text: string; projectId: string | null; days: number[]; tags: string; fromPlan?: string }
type PlanDraft = { item: PlanItem; text: string; projectId: string | null; note: string; due: string; forToday: boolean; minutes: string; priority?: Priority; hard?: boolean; fromRoutine?: string }

const PRIORITIES: { id: Priority | 'normal'; label: string }[] = [{ id: 'alta', label: 'Alta' }, { id: 'normal', label: 'Normal' }, { id: 'baja', label: 'Baja' }]
const withPriority = (i: PlanItem, priority?: Priority | 'normal'): PlanItem => { const { priority: _old, ...rest } = i; return priority && priority !== 'normal' ? { ...rest, priority } : rest }

function daysLabel(days: number[]) {
  if (days.length === 7) return 'Todos los días'
  if (days.length === 5 && WEEKDAYS_ONLY.every((d) => days.includes(d))) return 'Lunes a viernes'
  return WEEK.filter((w) => days.includes(w.day)).map((w) => w.letter).join(' ')
}

export function dayLabel(date: string, today: string) {
  if (date === today) return 'Hoy'
  const d = new Date(`${date}T12:00:00`)
  const y = new Date(`${today}T12:00:00`)
  y.setDate(y.getDate() - 1)
  if (d.toDateString() === y.toDateString()) return 'Ayer'
  return `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`
}

type Range = 'todo' | 'hoy' | 'semana' | 'mes' | 'rango'
const RANGES: { id: Range; label: string }[] = [
  { id: 'todo', label: 'Todo' },
  { id: 'hoy', label: 'Hoy' },
  { id: 'semana', label: 'Esta semana' },
  { id: 'mes', label: 'Este mes' },
  { id: 'rango', label: 'Fechas…' },
]

function rangeKeys(range: Range, today: string, from: string, to: string): [string, string] {
  const t = new Date(`${today}T12:00:00`)
  if (range === 'hoy') return [today, today]
  if (range === 'semana') {
    const monday = new Date(t)
    monday.setDate(t.getDate() - ((t.getDay() + 6) % 7))
    const sunday = new Date(monday)
    sunday.setDate(monday.getDate() + 6)
    return [dateKey(monday), dateKey(sunday)]
  }
  if (range === 'mes') return [`${today.slice(0, 7)}-01`, `${today.slice(0, 7)}-31`]
  if (range === 'rango') return [from || '0000-00-00', to || '9999-99-99']
  return ['0000-00-00', '9999-99-99']
}

type Props = {
  tasks: Task[]
  backlog: PlanItem[]
  routines: Routine[]
  setRoutines: (fn: (r: Routine[]) => Routine[]) => void
  onStartRoutine: (r: Routine) => void
  onCreateProject: (p: Project) => void
  projects: Project[]
  clients: Client[]
  onStartPlan: (item: PlanItem) => void
  onRemovePlan: (id: string) => void
  onUpdatePlan: (item: PlanItem) => void
  onDonePlan: (item: PlanItem) => void
  onSetPlanToday: (item: PlanItem, on: boolean) => void
  today: string
  onDelete: (id: number) => void
  onDeleteMany: (ids: number[]) => void
  onSetBillable: (ids: number[], billable: boolean) => void
  onRepeat: (task: Task) => void
  onEdit: (task: Task) => void
  onToggleBillable: (id: number) => void
  onAddManual: () => void
  /** Id del sprint en curso y cómo meter o sacar un pendiente de él (ver lib/sprint.ts). */
  sprint?: string
  onToggleSprint?: (i: PlanItem) => void
  /** Lo que va arriba de todo: el timer y el sprint (los arma app/page.tsx). */
  top?: ReactNode
}

export function TasksView({ tasks, backlog, routines, setRoutines, onStartRoutine, onCreateProject, projects, clients, onStartPlan, onRemovePlan, onUpdatePlan, onDonePlan, onSetPlanToday, today, onDelete, onDeleteMany, onSetBillable, onRepeat, onEdit, onToggleBillable, onAddManual, sprint, onToggleSprint, top }: Props) {
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [query, setQuery] = useState('')
  const [range, setRange] = useState<Range>('todo')
  const [layout, setLayout] = useState<'lista' | 'calendario'>('lista')
  const [dayLimit, setDayLimit] = useState(DAYS_PAGE)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [projectId, setProjectId] = useState('')
  const [clientIds, setClientIds] = useState<string[]>([]) // vacío = todas; 'personal' = sin plataforma
  const lastClicked = useRef<number | null>(null)
  const [routineDraft, setRoutineDraft] = useState<RoutineDraft | null>(null)
  const [routineError, setRoutineError] = useState('')
  const [planDraft, setPlanDraft] = useState<PlanDraft | null>(null)
  const [planError, setPlanError] = useState('')

  const q = query.trim().toLowerCase()
  const [fromKey, toKey] = rangeKeys(range, today, from, to)
  const visible = useMemo(() => {
    const isPersonal = (p: Project) => !p.clientId || !clients.some((c) => c.id === p.clientId)
    const clientProjects = clientIds.length
      ? new Set(projects.filter((p) => (isPersonal(p) ? clientIds.includes('personal') : clientIds.includes(p.clientId!))).map((p) => p.id))
      : null
    return tasks.filter((t) =>
      t.date >= fromKey && t.date <= toKey &&
      (!projectId || t.projectId === projectId) &&
      // Las tareas sin proyecto cuentan como personales.
      (!clientProjects || (t.projectId ? clientProjects.has(t.projectId) : clientIds.includes('personal'))) &&
      (!q || t.name.toLowerCase().includes(q) || (t.ref ?? '').toLowerCase().includes(q) || t.project.toLowerCase().includes(q) || t.client.toLowerCase().includes(q) || t.tags.some((tag) => tag.includes(q))))
  }, [tasks, q, fromKey, toKey, projectId, clientIds, projects, clients])
  const filtering = !!(q || range !== 'todo' || projectId || clientIds.length)
  const totalSeconds = visible.reduce((s, t) => s + t.seconds, 0)
  const totalAmount = visible.reduce((s, t) => s + t.amount, 0)
  const projectOptions = projects.filter((p) => !clientIds.length || (p.clientId && clients.some((c) => c.id === p.clientId) ? clientIds.includes(p.clientId) : clientIds.includes('personal')))
  const days = useMemo(() => [...new Set(visible.map((t) => t.date))].sort().reverse(), [visible])
  // Sin filtros se ven las últimas dos semanas con registros; el resto, a pedido.
  const shownDays = filtering ? days : days.slice(0, dayLimit)
  const byDay = useMemo(() => new Map(days.map((day) => [day, visible.filter((t) => t.date === day).sort((a, b) => (b.start ?? '').localeCompare(a.start ?? '') || b.id - a.id)])), [days, visible])
  // Orden en pantalla, para seleccionar un rango con Shift.
  const ordered = useMemo(() => shownDays.flatMap((d) => byDay.get(d)!.map((t) => t.id)), [shownDays, byDay])

  // Si se borran tareas, se limpian de la selección.
  const ids = new Set(tasks.map((t) => t.id))
  const chosen = [...selected].filter((id) => ids.has(id))

  function toggle(id: number, shift: boolean) {
    // Se lee antes de actualizar: React puede correr el updater después de pisar lastClicked.
    const from = lastClicked.current !== null ? ordered.indexOf(lastClicked.current) : -1
    const to = ordered.indexOf(id)
    setSelected((cur) => {
      const next = new Set(cur)
      if (shift && from >= 0 && to >= 0) {
        const on = !cur.has(id)
        ordered.slice(Math.min(from, to), Math.max(from, to) + 1).forEach((x) => (on ? next.add(x) : next.delete(x)))
      } else if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
    lastClicked.current = id
  }

  function toggleMany(list: number[]) {
    setSelected((cur) => {
      const next = new Set(cur)
      const all = list.every((id) => cur.has(id))
      list.forEach((id) => (all ? next.delete(id) : next.add(id)))
      return next
    })
  }

  function removeSelected() {
    if (!window.confirm(`¿Borrar ${chosen.length} tarea${chosen.length === 1 ? '' : 's'}? No se puede deshacer.`)) return
    onDeleteMany(chosen)
    setSelected(new Set())
  }

  function saveRoutine() {
    if (!routineDraft) return
    const text = routineDraft.text.trim()
    if (!text) return setRoutineError('Ponele un nombre a la rutina.')
    if (!routineDraft.days.length) return setRoutineError('Elegí al menos un día.')
    const data = { text, projectId: routineDraft.projectId, days: [...routineDraft.days].sort(), tags: parseTags(routineDraft.tags) }
    if (routineDraft.id) setRoutines((cur) => cur.map((x) => (x.id === routineDraft.id ? { ...x, ...data } : x)))
    else setRoutines((cur) => [...cur, { id: uid(), ...data }])
    if (routineDraft.fromPlan) onRemovePlan(routineDraft.fromPlan)
    setRoutineDraft(null)
  }

  /** Guarda los cambios de una tarea del backlog. Devuelve la tarea actualizada, o null si falta algo. */
  function savePlan(): PlanItem | null {
    if (!planDraft) return null
    const text = planDraft.text.trim()
    if (!text) { setPlanError('Ponele un nombre a la tarea.'); return null }
    const note = planDraft.note.trim()
    const { note: _old, due: _oldDue, hard: _oldHard, ...rest } = planDraft.item
    const minutes = Math.max(0, Math.min(960, Math.round(Number(planDraft.minutes) || 0)))
    // "Para hoy" marca el día; sin marcar se conserva un día futuro ya elegido y, si no, vuelve al backlog.
    const date = planDraft.forToday ? today : rest.date > today ? rest.date : ''
    const item = withPriority({ ...rest, text, projectId: planDraft.projectId, date, hours: minutes / 60, ...(note ? { note } : {}), ...(planDraft.due ? { due: planDraft.due } : {}), ...(planDraft.hard ? { hard: true } : {}) }, planDraft.priority)
    onUpdatePlan(item)
    if (planDraft.fromRoutine) setRoutines((cur) => cur.filter((y) => y.id !== planDraft.fromRoutine))
    setPlanDraft(null)
    return item
  }

  function openPlan(i: PlanItem) {
    setPlanDraft({ item: i, text: i.text, projectId: i.projectId, note: i.note ?? '', due: i.due ?? '', forToday: !!i.date && i.date <= today, minutes: i.hours > 0 ? String(Math.round(i.hours * 60)) : '', priority: i.priority, hard: i.hard })
    setPlanError('')
  }

  function openRoutine(x: Routine) {
    setRoutineDraft({ id: x.id, text: x.text, projectId: x.projectId, days: x.days, tags: x.tags.join(', ') })
    setRoutineError('')
  }

  /** "Se repite": pasa el formulario de tarea a rutina y al revés, con lo que ya escribiste. */
  function toRoutine(d: PlanDraft) {
    setRoutineDraft({ text: d.text, projectId: d.projectId, days: WEEKDAYS_ONLY, tags: '', ...(backlog.some((x) => x.id === d.item.id) ? { fromPlan: d.item.id } : {}) })
    setPlanDraft(null); setRoutineError('')
  }
  function toPlan(d: RoutineDraft) {
    setPlanDraft({ item: { id: uid(), date: '', text: '', projectId: null, hours: 0, done: false }, text: d.text, projectId: d.projectId, note: '', due: '', forToday: false, minutes: '', ...(d.id ? { fromRoutine: d.id } : {}) })
    setRoutineDraft(null); setPlanError('')
  }

  /** Tarea nueva del backlog: se crea al guardar. */
  function newPlan() {
    openPlan({ id: uid(), date: '', text: '', projectId: null, hours: 0, done: false })
  }

  function removeRoutine(x: Routine) {
    if (!window.confirm(`¿Borrar la rutina “${x.text}”? Las tareas ya registradas no cambian.`)) return
    setRoutines((cur) => cur.filter((y) => y.id !== x.id))
    setRoutineDraft(null)
  }

  const weekday = today ? new Date(`${today}T12:00:00`).getDay() : -1
  const todayCount = todayList(backlog, today).length
  const doneToday = new Set(tasks.filter((t) => t.date === today && t.routineId).map((t) => t.routineId))
  const filterTitle = ['Tareas', clientIds.map((id) => (id === 'personal' ? PERSONAL : clients.find((c) => c.id === id)?.name)).filter(Boolean).join(' + '), projects.find((p) => p.id === projectId)?.name].filter(Boolean).join(' · ')

  // Las rutinas viven en el backlog: arriba las que tocan hoy y faltan; abajo, apagadas, las de otros días o ya hechas.
  const routinesDue = routines.filter((x) => x.days.includes(weekday) && !doneToday.has(x.id))
  const routinesLater = routines.filter((x) => !routinesDue.includes(x))
  const routineRow = (x: Routine) => {
    const p = projects.find((y) => y.id === x.projectId)
    const done = doneToday.has(x.id)
    const due = routinesDue.includes(x)
    return (
      <div className={`task-row routine-row ${due ? '' : 'is-later'}`} key={x.id}>
        <span className="row-repeat" title="Se repite"><Repeat /></span>
        <button className="task-info" onClick={() => openRoutine(x)} title="Editar">
          <strong>{x.text}</strong>
          <span>{done ? <b className="routine-done">Hecha hoy · </b> : due ? <b>Toca hoy · </b> : null}{daysLabel(x.days)} · <i className="dot" style={{ background: p?.color ?? 'var(--faint)' }} /> {p?.name ?? 'Sin proyecto'}</span>
        </button>
        <div className="row-actions">
          <button className="icon-button" onClick={() => onStartRoutine(x)} aria-label={`Empezar “${x.text}”`} title="Empezar"><Play /></button>
          <button className="icon-button hide-mobile" onClick={() => openRoutine(x)} aria-label={`Editar “${x.text}”`} title="Editar"><Pencil /></button>
        </div>
      </div>
    )
  }

  const allVisibleSelected = ordered.length > 0 && ordered.every((id) => selected.has(id))
  const selTasks = tasks.filter((t) => selected.has(t.id))
  const selSeconds = selTasks.reduce((s, t) => s + t.seconds, 0)

  return (
    <section className="view">
      {top}

      <div className="day-group backlog-group">
        <div className="day-head"><strong>Backlog</strong><span>{backlog.length} {backlog.length === 1 ? 'pendiente' : 'pendientes'}{routines.length ? ` · ${routines.length} que se repite${routines.length === 1 ? '' : 'n'}` : ''}{todayCount > WIP_TODAY ? ` · ${todayCount} para hoy (conviene ${WIP_TODAY})` : ''}</span><button className="text-button" onClick={newPlan}><Plus /> Nueva tarea</button></div>
        {backlog.length + routines.length === 0 && <p className="empty-list">Backlog vacío. Anotá lo que tenés que hacer; si algo se repite (todos los lunes, de lunes a viernes), marcá “Se repite”.</p>}
        <div className="task-list">
          {routinesDue.map((x) => routineRow(x))}
          {prioritized(backlog, today).map((i) => {
            const p = projects.find((x) => x.id === i.projectId)
            const forToday = !!i.date && i.date <= today
            const inSprint = !!sprint && i.sprint === sprint
            return (
              <div className="task-row" key={i.id}>
                <button className="icon-button row-check" onClick={() => onDonePlan(i)} aria-label={`Marcar “${i.text}” como hecha`} title="Hecha, sin cronometrar"><Check /></button>
                <button className="task-info" onClick={() => openPlan(i)} title="Editar">
                  <strong>{i.text}</strong>
                  <span><i className="dot" style={{ background: p?.color ?? 'var(--faint)' }} /> {p?.name ?? 'Elegí un proyecto'}{forToday && <b> · Hoy</b>}{i.hard && <b className="hard-tag" title="Te cuesta arrancarla: empezarla suma 15 XP, aunque sean 2 minutos"> · Me cuesta</b>}{i.hours > 0 && <span className="plan-hours"> · {fmtMinutes(Math.round(i.hours * 60))}</span>}{i.due && <b className={`due-tag ${i.due < today ? 'due-late' : i.due === today ? 'due-today' : ''}`}> · {dueLabel(i.due, today)}</b>}</span>
                  {i.note && <em className="task-note" title={i.note}><StickyNote /> {i.note}</em>}
                </button>
                <div className="row-actions">
                  <select className={`prio-select prio-${i.priority ?? 'normal'}`} value={i.priority ?? 'normal'} onChange={(e) => onUpdatePlan(withPriority(i, e.target.value as Priority | 'normal'))} aria-label={`Prioridad de “${i.text}”`} title="Prioridad: lo alto va primero en el backlog y en el sprint">
                    {PRIORITIES.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                  </select>
                  {sprint && onToggleSprint && <button className={`sprint-pill ${inSprint ? 'sprint-on' : ''}`} onClick={() => onToggleSprint(i)} aria-pressed={inSprint} title={inSprint ? 'Está en el sprint de esta semana · tocá para sacarla' : 'Meterla en el sprint de esta semana'}>{inSprint ? <><Check /> Sprint</> : <><Plus /> Sprint</>}</button>}
                  <button className="icon-button" onClick={() => onSetPlanToday(i, !forToday)} aria-label={forToday ? `Sacar “${i.text}” de hoy` : `Pasar “${i.text}” a hoy`} title={forToday ? 'Sacar de hoy' : 'Pasar a hoy'}>{forToday ? <Undo2 /> : <CalendarPlus />}</button>
                  <button className="icon-button" onClick={() => onStartPlan(i)} aria-label={`Empezar “${i.text}”`} title="Empezar"><Play /></button>
                  <button className="icon-button danger hide-mobile" onClick={() => onRemovePlan(i.id)} aria-label={`Quitar “${i.text}”`} title="Quitar"><Trash2 /></button>
                </div>
              </div>
            )
          })}
          {routinesLater.length > 0 && <div className="backlog-sub"><Repeat className="inline-icon" /> Se repiten otro día</div>}
          {routinesLater.map((x) => routineRow(x))}
        </div>
      </div>

      <div className="view-heading">
        <div><h2>Registros</h2><p className="view-sub">Lo que ya hiciste. Tocá uno para editarlo, ▶ para repetirlo y la casilla para marcar varios (Shift + clic, un rango).</p></div>
        <div className="heading-actions">
          <ExportMenu tasks={visible} title={filterTitle} />
          <button className="primary-button" onClick={onAddManual}><Plus /> Cargar tiempo a mano</button>
        </div>
      </div>

      <div className="list-toolbar">
        <div className="segmented small" role="tablist" aria-label="Modo de vista">
          <button role="tab" aria-selected={layout === 'lista'} className={layout === 'lista' ? 'seg-on' : ''} onClick={() => setLayout('lista')}><List /> Lista</button>
          <button role="tab" aria-selected={layout === 'calendario'} className={layout === 'calendario' ? 'seg-on' : ''} onClick={() => setLayout('calendario')}><CalendarDays /> Calendario</button>
        </div>
        {layout === 'lista' && <label className="check-all"><input type="checkbox" checked={allVisibleSelected} onChange={() => toggleMany(ordered)} disabled={ordered.length === 0} /> Seleccionar todo</label>}
        <label className="search-input"><Search /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar tarea, Task ID, proyecto, plataforma o etiqueta" aria-label="Buscar" /></label>
      </div>
      <div className="task-filters">
        <div className="segmented small" role="tablist" aria-label="Fechas">{RANGES.map((r) => <button key={r.id} role="tab" aria-selected={range === r.id} className={range === r.id ? 'seg-on' : ''} onClick={() => setRange(r.id)}>{r.label}</button>)}</div>
        {range === 'rango' && <span className="date-range"><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="Desde" /> – <input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="Hasta" /></span>}
        <MultiFilter options={[...clients.map((c) => ({ id: c.id, label: c.name })), { id: 'personal', label: PERSONAL_FILTER }]} value={clientIds} onChange={(v) => { setClientIds(v); setProjectId('') }} allLabel="Todas las plataformas" noun="plataformas" />
        {!(clientIds.length === 1 && clientIds[0] === 'personal') && <select value={projectId} onChange={(e) => setProjectId(e.target.value)} aria-label="Filtrar por proyecto"><option value="">Todos los proyectos</option>{projectOptions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}
        {filtering && <button className="text-button" onClick={() => { setQuery(''); setRange('todo'); setProjectId(''); setClientIds([]) }}><X /> Limpiar</button>}
      </div>
      {filtering && visible.length > 0 && <p className="filter-total">{visible.length} tarea{visible.length === 1 ? '' : 's'} · <b>{fmtHours(totalSeconds)}</b>{totalAmount > 0 && <> · <b>US$ {fmtMoney(totalAmount)}</b></>}</p>}

      {layout === 'calendario' && <CalendarView tasks={visible} projects={projects} today={today} onDelete={onDelete} onRepeat={onRepeat} onEdit={onEdit} onToggleBillable={onToggleBillable} />}

      {layout === 'lista' && days.length === 0 && <p className="empty-list">{filtering ? 'No hay tareas con esos filtros.' : 'Todavía no registraste nada. Escribí una tarea en Inicio y tocá ▶.'}</p>}
      {layout === 'lista' && shownDays.map((day) => {
        const ts = byDay.get(day)!
        const secs = ts.reduce((s, t) => s + t.seconds, 0)
        const amount = ts.reduce((s, t) => s + t.amount, 0)
        const dayIds = ts.map((t) => t.id)
        return (
          <div className="day-group" key={day}>
            <div className="day-head">
              <label><input type="checkbox" checked={dayIds.every((id) => selected.has(id))} onChange={() => toggleMany(dayIds)} aria-label={`Seleccionar ${dayLabel(day, today)}`} /><strong>{dayLabel(day, today)}</strong></label>
              <span>{fmtHours(secs)}{amount > 0 && <> · US$ {fmtMoney(amount)}</>}</span>
            </div>
            <div className="task-list">{ts.map((t) => <TaskRow key={t.id} task={t} dateLabel={dayLabel(day, today)} onDelete={onDelete} onRepeat={onRepeat} onEdit={onEdit} onToggleBillable={onToggleBillable} billable={canBill(t.projectId, projects)} selected={selected.has(t.id)} onSelect={toggle} />)}</div>
          </div>
        )
      })}

      {layout === 'lista' && shownDays.length < days.length && (
        <button className="ghost-button more-days" onClick={() => setDayLimit((n) => n + DAYS_PAGE)}>Ver días anteriores <small>(quedan {days.length - shownDays.length})</small></button>
      )}

      {layout === 'lista' && chosen.length > 0 && (
        <div className="bulk-bar" role="toolbar" aria-label="Acciones sobre la selección">
          <strong>{chosen.length} seleccionada{chosen.length === 1 ? '' : 's'}</strong>
          <span className="bulk-meta">{fmtHours(selSeconds)}</span>
          <button onClick={() => onSetBillable(chosen, true)}>Facturable</button>
          <button onClick={() => onSetBillable(chosen, false)}>No facturable</button>
          <ExportMenu tasks={selTasks} title={`${filterTitle} · selección`} />
          <button className="bulk-danger" onClick={removeSelected}><Trash2 /> Borrar</button>
          <button className="icon-button" onClick={() => setSelected(new Set())} aria-label="Quitar selección"><X /></button>
        </div>
      )}

      {planDraft && (
        <div className="modal-backdrop" onClick={() => setPlanDraft(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setPlanDraft(null)} aria-label="Cerrar"><X /></button>
            <h2>{backlog.some((x) => x.id === planDraft.item.id) || planDraft.fromRoutine ? 'Editar tarea' : 'Nueva tarea'}</h2>
            <div className="form-grid">
              <label>Tarea<input autoFocus value={planDraft.text} onChange={(e) => setPlanDraft({ ...planDraft, text: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && savePlan()} maxLength={140} /></label>
              <div className="field"><span>Proyecto</span><ProjectPicker projects={projects} clients={clients} value={planDraft.projectId} onChange={(id) => setPlanDraft({ ...planDraft, projectId: id })} onCreateProject={onCreateProject} /></div>
              <div className="field"><span>Prioridad</span><div className="segmented small prio-seg" role="radiogroup" aria-label="Prioridad">{PRIORITIES.map((o) => <button type="button" key={o.id} role="radio" aria-checked={(planDraft.priority ?? 'normal') === o.id} className={(planDraft.priority ?? 'normal') === o.id ? 'seg-on' : ''} onClick={() => setPlanDraft({ ...planDraft, priority: o.id === 'normal' ? undefined : o.id })}>{o.label}</button>)}</div></div>
              <label className="check-line"><input type="checkbox" checked={false} onChange={() => toRoutine(planDraft)} /> Se repite</label>
              <label>Fecha límite<span className="due-field"><input type="date" value={planDraft.due} onChange={(e) => setPlanDraft({ ...planDraft, due: e.target.value })} />{planDraft.due && <button type="button" className="text-button" onClick={() => setPlanDraft({ ...planDraft, due: '' })}>Quitar</button>}</span></label>
              <label>Estimación (min)<input type="number" min={0} max={960} step={5} value={planDraft.minutes} onChange={(e) => setPlanDraft({ ...planDraft, minutes: e.target.value })} placeholder="Opcional" /></label>
              <label className="check-line" title="Empezarla suma 15 XP, aunque sean 2 minutos"><input type="checkbox" checked={!!planDraft.hard} onChange={(e) => setPlanDraft({ ...planDraft, hard: e.target.checked || undefined })} /> Me cuesta arrancarla</label>
              <label className="check-line"><input type="checkbox" checked={planDraft.forToday} onChange={(e) => setPlanDraft({ ...planDraft, forToday: e.target.checked })} /> Hacerla hoy</label>
              <label>Nota<textarea rows={3} value={planDraft.note} onChange={(e) => setPlanDraft({ ...planDraft, note: e.target.value })} maxLength={20000} placeholder="Qué hay que hacer, links, detalles…" /></label>
            </div>
            {planError && <p className="form-error">{planError}</p>}
            <div className="modal-actions">
              {backlog.some((x) => x.id === planDraft.item.id) && <button className="ghost-button danger-text" onClick={() => { onRemovePlan(planDraft.item.id); setPlanDraft(null) }}>Borrar</button>}
              <button className="ghost-button" onClick={() => setPlanDraft(null)}>Cancelar</button>
              <button className="ghost-button" onClick={() => { const item = savePlan(); if (item) onStartPlan(item) }}><Play /> Empezar</button>
              <button className="primary-button" onClick={() => savePlan()}><Check /> Guardar</button>
            </div>
          </div>
        </div>
      )}

      {routineDraft && (
        <div className="modal-backdrop" onClick={() => setRoutineDraft(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setRoutineDraft(null)} aria-label="Cerrar"><X /></button>
            <h2>{routineDraft.id || routineDraft.fromPlan ? 'Editar tarea' : 'Nueva tarea'}</h2>
            <p>Se repite: los días que elijas aparece arriba del backlog y en la caja del timer, hasta que la registres.</p>
            <div className="form-grid">
              <label>Tarea<input autoFocus value={routineDraft.text} onChange={(e) => setRoutineDraft({ ...routineDraft, text: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && saveRoutine()} maxLength={140} placeholder="Mandar 5 solicitudes a reclutadores en LinkedIn" /></label>
              <div className="field"><span>Proyecto</span><ProjectPicker projects={projects} clients={clients} value={routineDraft.projectId} onChange={(id) => setRoutineDraft({ ...routineDraft, projectId: id })} onCreateProject={onCreateProject} /></div>
              <label className="check-line"><input type="checkbox" checked onChange={() => toPlan(routineDraft)} /> Se repite</label>
              <div className="field"><span>Días</span>
                <div className="day-picker">{WEEK.map((w) => {
                  const on = routineDraft.days.includes(w.day)
                  return <button type="button" key={w.day} className={on ? 'day-on' : ''} aria-pressed={on} onClick={() => setRoutineDraft({ ...routineDraft, days: on ? routineDraft.days.filter((d) => d !== w.day) : [...routineDraft.days, w.day] })}>{w.letter}</button>
                })}</div>
                <div className="day-presets"><button type="button" className="text-button" onClick={() => setRoutineDraft({ ...routineDraft, days: WEEKDAYS_ONLY })}>Lunes a viernes</button><button type="button" className="text-button" onClick={() => setRoutineDraft({ ...routineDraft, days: EVERY_DAY })}>Todos los días</button></div>
              </div>
              <label>Etiquetas<input value={routineDraft.tags} onChange={(e) => setRoutineDraft({ ...routineDraft, tags: e.target.value })} placeholder="búsqueda, linkedin" /></label>
            </div>
            {routineError && <p className="form-error">{routineError}</p>}
            <div className="modal-actions">
              {routineDraft.id && <button className="ghost-button danger-text" onClick={() => removeRoutine(routines.find((x) => x.id === routineDraft.id)!)}>Borrar</button>}
              <button className="ghost-button" onClick={() => setRoutineDraft(null)}>Cancelar</button>
              <button className="primary-button" onClick={saveRoutine}><Check /> Guardar</button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

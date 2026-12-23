'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDown, ChevronDown, ArrowUp, NotebookText, Volume2, VolumeX, Sprout, TreeDeciduous, Trees, BarChart3, BookOpen, Cloud, CloudOff, Check, Copy, DollarSign, Flame, Gamepad2, History, Home, Landmark, Newspaper, Pause, Headphones, ListChecks, Megaphone, Moon, Sun, ListPlus, ListTodo, Play, Plus, Radar, Repeat, Square, StickyNote, Tag, Users, X } from 'lucide-react'
import {
  buildTask,
  canBill,
  dateKey,
  defaultBillable,
  describeProject,
  fmtClock,
  fmtHours,
  fmtMoney,
  fmtShort,
  goalTarget,
  goldFor,
  PERSONAL,
  greetingFor,
  migrateProject,
  migrateTask,
  monthCollected,
  monthEarnings,
  parseTags,
  streakFor,
  timeKey,
  uid,
  type Client,
  type Contact,
  type ContentIdea,
  type Signal,
  SIGNAL_KINDS,
  looksLikeId,
  shortRef,
  resourceLinks,
  type Goal,
  type Payment,
  type PlanItem,
  type Project,
  type Routine,
  type Settings,
  type Task,
  DEFAULT_SETTINGS,
} from '@/lib/game'
import { incomeHealth } from '@/lib/health'
import { currentConstraint } from '@/lib/constraint'
import { yearProgress } from '@/lib/progress'
import { GoalPanel } from '@/components/tracker/goal-panel'
import { radarRanking, staleContacts, troubledPlatforms } from '@/lib/radar'
import { ideaFromSignal } from '@/lib/content'
import { parseCapture } from '@/lib/capture'
import { reviewDue, weeklyReview, type StepAction } from '@/lib/review'
import { ReviewModal } from '@/components/tracker/review-modal'
import { ActivityGrid } from '@/components/tracker/activity-grid'
import { ClientsView } from '@/components/tracker/clients-view'
import { PaymentsView } from '@/components/tracker/payments-view'
import { LinkChip } from '@/components/tracker/link-chip'
import { AutoTextarea } from '@/components/tracker/memo'
import { ProjectPicker } from '@/components/tracker/project-picker'
import { ContentView } from '@/components/tracker/content-view'
import { WikiView } from '@/components/tracker/wiki-view'
import { QUICK_ADD_ID, RemindersPanel } from '@/components/tracker/reminders-panel'
import { WIP_TODAY, dueLabel, fmtMinutes, markDone, nextTask, parsePriority, prioritized, todayList } from '@/lib/plan'
import { NewsPanel } from '@/components/tracker/news-panel'
import { buildNote, fixOrphans, memoToNote, migrateNote, noteTitle, notesForProject, type WikiNote } from '@/lib/wiki'
import { StatsView } from '@/components/tracker/stats-view'
import { TaskRow } from '@/components/tracker/task-row'
import { TasksView, dayLabel } from '@/components/tracker/tasks-view'
import { STATUS_LABEL, SyncModal } from '@/components/tracker/sync-modal'
import { BottomNav, GroupSwitch, SideNav } from '@/components/tracker/side-nav'
import { ProgressPanel } from '@/components/tracker/progress-panel'
import { SprintPanel } from '@/components/tracker/sprint-panel'
import { commitSprint, fillSprint, prevSprintId, proposeSprint, sprintId, sprintItems, toggleSprint } from '@/lib/sprint'
import { useGitSync } from '@/lib/use-sync'
import { playChime, playCoins, playStart, unlockAudio, type CoinStyle } from '@/lib/sound'
import { EMPTY_LOOT, GEM_RULES, MAJOR_BADGES, PROTECTOR_COST, byDate, chestsToOpen, addDays, addReview, addStart, addTreat, buyProtector, metQuests, migrateLoot, planDay, redeemTreat, removeTreat, settleDays, summarize, swapQuest, taskGems, unlockLevels, weekStart, type LootState, type PlanCtx } from '@/lib/loot'
import { BREAK_SECONDS, dayLimit, leversOf, oficio } from '@/lib/oficio'
import { addProfileCheck, buyCosmetic, claimPick, comingBack, equip, equipped, isActiveDay, isHunting, monthChests, needsProfileCheck, pendingMonthChests, pendingPicks, placeBet, repairStreak, setBundle, setWeekGoal, toggleFreeWeek, waitingChests, weeklyStreak, type WaitingChest } from '@/lib/season'
import { canClaimDaily, claimDaily, dailyPrize } from '@/lib/daily'
import { ProfilePic } from '@/components/tracker/avatar'
import { ReturnCard, type SeasonActions } from '@/components/tracker/season-cards'
import { onTheWay } from '@/lib/stack'
import { MissionsCard } from '@/components/tracker/missions-card'
import { badgeLook, badgeStatus, unlockBadges, unlockedIds } from '@/lib/badges'
import { GameCard } from '@/components/tracker/game-card'
import { effectiveRate } from '@/lib/finance'
import { PlayCard } from '@/components/tracker/play-card'
import { GameHud } from '@/components/tracker/game-hud'
import { ProfileView } from '@/components/tracker/profile-view'
import { longestStreak, weekStrip } from '@/lib/streakweek'
import { DropFx, type Fx } from '@/components/tracker/drop-fx'
import { DEFAULT_FOCUS, buildExtState, mergeDistractions, treeStage, type Distraction, type Focus } from '@/lib/focus'
import { FocusModal } from '@/components/tracker/focus-modal'
import type { AppData, Profile } from '@/lib/sync'
import { BACKUP_REMINDER_DAYS, backupAgeDays, downloadBackup, markBackup, readBackupTime, parseBackup } from '@/lib/backup'

// Se mantiene la clave de versiones anteriores para no perder los datos guardados.
const STORAGE_KEY = 'tiempo-oro-v1'
const DAY_LETTERS = ['D', 'L', 'M', 'X', 'J', 'V', 'S']
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
const SETUP_SKIP_KEY = 'tasker-setup-skip'

// Pestañas que siguen en el código pero no están en el menú por ahora (ver docs/norte.md: primero lo principal).
// Si alguien quedó en una de ellas, vuelve a Inicio.
const HIDDEN_TABS = ['Estadísticas', 'Noticias', 'Contenido']
const SIDE_KEY = 'tasker-side' // 'mini' = menú lateral achicado a íconos (preferencia de este dispositivo)

type Active = { base: number; startedAt: number | null; startTime?: string; startDate?: string; target?: number } // target: segundos de la cuenta regresiva
type Mode = { down: boolean; minutes: number }
type Draft = { name: string; projectId: string | null; billable: boolean; tags: string; note: string; ref?: string; planId?: string; routineId?: string; toWiki?: boolean } // planId: viene del backlog; routineId: de una rutina
type Toast = { id: number; title: string; text: string }
type Manual = { id?: number; rate?: number; routineId?: string; ref: string; name: string; projectId: string | null; billable: boolean; tags: string; note: string; date: string; from: string; to: string }
type Piece = { id: number; x: number; y: number; r: number; d: number; s: number; round: boolean }

const DEFAULT_MODE: Mode = { down: false, minutes: 30 }
const PRESET_MINUTES = [15, 25, 30, 45, 60]
const EMPTY_DRAFT: Draft = { name: '', projectId: null, billable: false, tags: '', note: '' }

function minutesOf(hhmm: string) {
  const m = hhmm.match(/^(\d{1,2}):(\d{2})$/)
  return m ? Number(m[1]) * 60 + Number(m[2]) : NaN
}

function addMinutes(hhmm: string, minutes: number) {
  const total = (((minutesOf(hhmm) || 0) + minutes) % 1440 + 1440) % 1440
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

/** Día en que arrancó la tarea en curso: si cruza la medianoche, la tarea queda en el día del inicio. */
function startDateOf(active: Active) {
  if (active.startDate) return active.startDate
  // Tareas en curso guardadas antes de este cambio: si la hora de inicio es posterior a la actual, arrancó ayer.
  if (active.startTime && active.startTime > timeKey()) {
    const d = new Date()
    d.setDate(d.getDate() - 1)
    return dateKey(d)
  }
  return dateKey()
}

export default function Page() {
  const [activeTab, setActiveTabRaw] = useState('Inicio')
  const setActiveTab = (id: string) => setActiveTabRaw(HIDDEN_TABS.includes(id) ? 'Inicio' : id)
  const [sideMini, setSideMini] = useState(false)
  useEffect(() => { setSideMini(localStorage.getItem(SIDE_KEY) === 'mini') }, [])
  const toggleSide = () => setSideMini((m) => { localStorage.setItem(SIDE_KEY, m ? '' : 'mini'); return !m })
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT)
  const [active, setActive] = useState<Active>({ base: 0, startedAt: null })
  const [now, setNow] = useState(0)
  const [tasks, setTasks] = useState<Task[]>([])
  const [clients, setClients] = useState<Client[]>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [payments, setPayments] = useState<Payment[]>([])
  const [goal, setGoal] = useState<Goal | null>(null)
  const [plan, setPlan] = useState<PlanItem[]>([])
  const [routines, setRoutines] = useState<Routine[]>([])
  const [wiki, setWiki] = useState<WikiNote[]>([])
  const [contacts, setContacts] = useState<Contact[]>([])
  const [signals, setSignals] = useState<Signal[]>([])
  const [ideas, setIdeas] = useState<ContentIdea[]>([])
  const [lastReview, setLastReview] = useState<string | null>(null)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [goalEdit, setGoalEdit] = useState(false)
  const [clientsLayout, setClientsLayout] = useState<{ layout: 'clientes' | 'postulaciones' | 'radar'; n: number } | null>(null)
  const [wikiFocus, setWikiFocus] = useState<{ id: string; edit?: boolean; n: number } | null>(null)
  const [mode, setMode] = useState<Mode>(DEFAULT_MODE)
  const [loaded, setLoaded] = useState(false)
  const [today, setToday] = useState('')
  const [hour, setHour] = useState(12)
  const [userName, setUserName] = useState('')
  const [nameEdit, setNameEdit] = useState<string | null>(null)
  const [focus, setFocus] = useState<Focus>(DEFAULT_FOCUS)
  const [focusOpen, setFocusOpen] = useState(false)
  const [extVersion, setExtVersion] = useState('')
  const [distractions, setDistractions] = useState<Distraction[]>([])
  const [soundOn, setSoundOn] = useState(true)
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [manual, setManual] = useState<Manual | null>(null)
  const [manualError, setManualError] = useState('')
  const [pieces, setPieces] = useState<Piece[]>([])
  const [loot, setLoot] = useState<LootState>(EMPTY_LOOT)
  // Los festejos hacen cola: un logro que llega junto con una tarea o un cobro no pisa al anterior.
  const [fxQueue, setFxQueue] = useState<Fx[]>([])
  const fxKey = useRef(0)
  const pushFx = (f: Omit<Fx, 'key'>) => { const key = ++fxKey.current; setFxQueue((q) => [...q, { ...f, key }]) }
  const payEdit = useRef(false) // el próximo cambio de pagos lo hiciste vos: si suma cobrado, se festeja
  const lastCollected = useRef(-1)
  const [theme, setTheme] = useState<'dark' | 'light'>('light')
  const [toasts, setToasts] = useState<Toast[]>([])
  const [syncOpen, setSyncOpen] = useState(false)
  // Primer paso en un dispositivo nuevo: conectar GitHub antes de cargar datos. "Ahora no" se recuerda en este navegador.
  const [setupSkipped, setSetupSkipped] = useState(true)
  useEffect(() => { setSetupSkipped(localStorage.getItem(SETUP_SKIP_KEY) === '1') }, [])
  const [suggestOpen, setSuggestOpen] = useState(false)
  const [noteOpen, setNoteOpen] = useState(false)
  const timers = useRef<number[]>([])

  const running = active.startedAt !== null

  // Los datos que se guardan como .md en GitHub (el timer en curso queda sólo en este navegador).
  // El perfil (nombre, ajustes, revisión, juego, sitios del modo foco) también viaja, para ver lo mismo en todos los dispositivos.
  const profile = useMemo<Profile>(() => ({ ...(userName.trim() ? { userName } : {}), settings, ...(lastReview ? { lastReview } : {}), loot, ...(focus.sites.length ? { focusSites: focus.sites } : {}) }), [userName, settings, lastReview, loot, focus.sites])
  const data = useMemo(() => ({ tasks, clients, projects, payments, goal, plan, routines, wiki, contacts, signals, ideas, profile }), [tasks, clients, projects, payments, goal, plan, routines, wiki, contacts, signals, ideas, profile])
  const applyData = (d: AppData) => {
    setTasks(d.tasks.map(migrateTask))
    setClients(d.clients)
    setProjects(d.projects.map(migrateProject))
    setPayments(d.payments)
    setGoal(d.goal)
    setPlan(d.plan)
    setRoutines(d.routines ?? [])
    setWiki((d.wiki ?? []).map(migrateNote))
    if (d.contacts) setContacts(d.contacts)
    if (d.signals) setSignals(d.signals)
    if (d.ideas) setIdeas(d.ideas)
    const pr = d.profile
    if (pr) {
      if (pr.userName?.trim()) setUserName(pr.userName)
      if (pr.settings) setSettings({ ...DEFAULT_SETTINGS, ...pr.settings })
      if (pr.lastReview) setLastReview(pr.lastReview)
      if (pr.loot) setLoot(migrateLoot(pr.loot))
      if (pr.focusSites) setFocus((f) => ({ ...f, sites: pr.focusSites! }))
    }
  }
  const sync = useGitSync({ loaded, data, apply: applyData })
  // Al borrar un proyecto o una plataforma, sus notas pasan a General. Sin datos todavía (carga, sync) no se toca nada.
  const prevProjects = useRef<Project[]>([])
  useEffect(() => {
    if (!loaded) return
    const previous = prevProjects.current
    prevProjects.current = projects
    if (projects.length === 0 && clients.length === 0) return
    setWiki((cur) => fixOrphans(cur, projects, clients.map((c) => c.id), previous))
  }, [loaded, projects, clients])
  const [lastBackup, setLastBackup] = useState<number | null>(null)

  // Carga inicial desde el navegador.
  useEffect(() => {
    const key = dateKey()
    setToday(key)
    setHour(new Date().getHours())
    setNow(Date.now())
    setLastBackup(readBackupTime())
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const saved = JSON.parse(raw)
        setTasks((saved.tasks ?? []).map(migrateTask))
        setClients(saved.clients ?? [])
        setProjects((saved.projects ?? []).map(migrateProject))
        setPayments(saved.payments ?? [])
        setGoal(saved.goal ?? null)
        setPlan(saved.plan ?? [])
        setRoutines(saved.routines ?? [])
        setWiki((saved.wiki ?? []).map(migrateNote))
        setContacts(saved.contacts ?? [])
        setSignals(saved.signals ?? [])
        setIdeas(saved.ideas ?? [])
        if (saved.loot) setLoot(migrateLoot(saved.loot))
        if (typeof saved.lastReview === 'string') setLastReview(saved.lastReview)
        if (saved.active) setActive(saved.active)
        if (saved.draft) setDraft({ ...EMPTY_DRAFT, ...saved.draft })
        if (saved.mode) setMode({ ...DEFAULT_MODE, ...saved.mode })
        if (typeof saved.userName === 'string') setUserName(saved.userName)
        if (saved.focus) setFocus({ ...DEFAULT_FOCUS, ...saved.focus })
        if (Array.isArray(saved.distractions)) setDistractions(saved.distractions)
        if (saved.soundOn === false) setSoundOn(false)
        if (saved.settings) setSettings({ ...DEFAULT_SETTINGS, ...saved.settings })
      }
    } catch {
      // Datos ilegibles: se arranca vacío.
    }
    setLoaded(true)
    // Si la app queda abierta pasada la medianoche, "hoy" se actualiza solo.
    const tick = window.setInterval(() => { setToday(dateKey()); setHour(new Date().getHours()) }, 30000)
    const pending = timers.current
    return () => { window.clearInterval(tick); pending.forEach((t) => window.clearTimeout(t)) }
  }, [])

  useEffect(() => {
    if (!loaded) return
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ tasks, clients, projects, payments, goal, plan, routines, wiki, contacts, signals, ideas, lastReview, loot, active, draft, mode, userName, focus, distractions, soundOn, settings }))
    } catch {
      // Sin almacenamiento (modo privado): la app sigue andando, sólo no recuerda.
    }
  }, [loaded, tasks, clients, projects, payments, goal, plan, routines, wiki, contacts, signals, ideas, lastReview, loot, active, draft, mode, userName, focus, distractions, soundOn, settings])

  // El tiempo se calcula desde el inicio, así que sobrevive a pestañas en segundo plano.
  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(id)
  }, [running])

  const rawElapsed = Math.floor(active.base + (active.startedAt ? Math.max(0, now - active.startedAt) / 1000 : 0))
  // En cuenta regresiva el tiempo registrado nunca pasa de lo que se puso.
  const elapsed = active.target ? Math.min(rawElapsed, active.target) : rawElapsed
  const shown = active.target ? active.target - elapsed : mode.down && !running ? mode.minutes * 60 : elapsed
  const info = describeProject(draft.projectId, projects, clients)
  const draftCanBill = canBill(draft.projectId, projects)
  const liveGold = draft.billable && draftCanBill && info.rate > 0 ? goldFor(elapsed, info.rate) : 0

  useEffect(() => {
    document.title = running ? `${fmtClock(shown)} · ${draft.name || 'Tasker CRM'}` : 'Tasker CRM'
  }, [running, shown, draft.name])

  // La extensión de foco lee estos atributos: bloquea los sitios sólo mientras corre el timer.
  const blocking = running && focus.on && focus.sites.length > 0
  useEffect(() => {
    const el = document.documentElement
    el.dataset.focus = blocking ? 'on' : 'off'
    el.dataset.focusSites = focus.sites.join(',')
  }, [blocking, focus.sites])

  // La extensión se anuncia con data-focus-ext al cargar la página (si no, está sin instalar o hay que refrescar)
  // y deja en data-focus-log los intentos de abrir sitios bloqueados.
  useEffect(() => {
    const el = document.documentElement
    const read = () => {
      setExtVersion(el.dataset.focusExt ?? '')
      if (!el.dataset.focusLog) return
      try { const incoming = JSON.parse(el.dataset.focusLog); setDistractions((cur) => mergeDistractions(cur, incoming)) } catch { /* registro ilegible */ }
    }
    read()
    const obs = new MutationObserver(read)
    obs.observe(el, { attributes: true, attributeFilter: ['data-focus-ext', 'data-focus-log'] })
    return () => obs.disconnect()
  }, [])

  // Los navegadores sólo dejan sonar después de un gesto: se habilita el audio en el primer clic o tecla.
  useEffect(() => {
    const unlock = () => unlockAudio()
    window.addEventListener('pointerdown', unlock, { once: true })
    window.addEventListener('keydown', unlock, { once: true })
    return () => { window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock) }
  }, [])

  // Estado para el popup de la extensión (iniciar y parar el timer desde cualquier pestaña).
  useEffect(() => {
    if (!loaded || !today) return
    document.documentElement.dataset.taskerState = JSON.stringify(buildExtState({ tasks, projects, clients, active, draft, plan, routines, weekday: new Date(`${today}T12:00:00`).getDay(), today, personal: PERSONAL }))
  }, [loaded, tasks, projects, clients, active, draft, plan, routines, today])

  // Comandos del popup: llegan como mensajes de la misma ventana, que reenvía la extensión.
  type Cmd = { type?: string; id?: string; name?: string; projectId?: string; ref?: string; note?: string; tags?: string; billable?: boolean; url?: string; platform?: string; title?: string; kind?: string }
  const commandRef = useRef<(c: Cmd) => void>(() => {})
  commandRef.current = (c) => {
    const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')
    const projectId = known(typeof c.projectId === 'string' ? c.projectId : null)
    const withProject = (d: Draft): Draft => (d.projectId || !projectId ? d : { ...d, projectId, billable: defaultBillable(projectId, projects, clients) })
    if (c.type === 'start' && !running) {
      const billable = typeof c.billable === 'boolean' && canBill(projectId, projects) ? c.billable : defaultBillable(projectId, projects, clients)
      startWith({ name: text(c.name, 140), projectId, billable, tags: text(c.tags, 200), note: text(c.note, 20000), ref: text(c.ref, 80).trim() || undefined })
    } else if (c.type === 'startPlan' && !running) {
      const item = plan.find((x) => x.id === c.id && !x.done)
      if (item) startWith(withProject(planDraft(item)))
    } else if (c.type === 'startRoutine' && !running) {
      const r = routines.find((x) => x.id === c.id)
      if (r) startWith(withProject(routineDraft(r)))
    } else if (c.type === 'update') {
      setDraft((d) => {
        const next = { ...d }
        if (typeof c.name === 'string') next.name = text(c.name, 140)
        if (typeof c.note === 'string') next.note = text(c.note, 20000)
        if (typeof c.tags === 'string') next.tags = text(c.tags, 200)
        if (typeof c.ref === 'string') next.ref = text(c.ref, 80).trim() || undefined
        if (projectId && projectId !== d.projectId) { next.projectId = projectId; next.billable = defaultBillable(projectId, projects, clients) }
        if (typeof c.billable === 'boolean' && canBill(next.projectId, projects)) next.billable = c.billable
        return next
      })
    } else if (c.type === 'later') {
      const label = text(c.name, 140).trim() || (text(c.ref, 80).trim() ? `Task ${text(c.ref, 80).trim()}` : '')
      if (label) setPlan((cur) => [...cur, { id: uid(), date: '', text: label, projectId, hours: 0, done: false, ...(text(c.note, 20000).trim() ? { note: text(c.note, 20000).trim() } : {}) }])
    } else if (c.type === 'radarContact' || c.type === 'radarSignal') {
      // Desde la extensión: la pestaña actual (un perfil de LinkedIn u otra página) pasa al radar. Sólo https.
      const url = text(c.url, 500).startsWith('https://') ? text(c.url, 500) : undefined
      const platform = text(c.platform, 60).trim() || undefined
      if (c.type === 'radarContact') {
        const name = text(c.name, 80).trim()
        if (name) {
          setContacts((cur) => [...cur, { id: uid(), name, url, platform, kind: 'excompa', checkedAt: today, history: platform ? [{ platform, date: today }] : [] }])
          toast('Persona anotada en el radar', name)
        }
      } else {
        const title = text(c.title, 200).trim()
        const kind = SIGNAL_KINDS.find((k) => k.id === c.kind)?.id ?? 'otro'
        if (title) {
          setSignals((cur) => [...cur, { id: uid(), date: today, kind, title, url, platform }])
          toast('Señal anotada en el radar', title)
        }
      }
    } else if (c.type === 'stop' && running) stopTask()
    else if (c.type === 'discard' && running) {
      // El popup ya pidió confirmación.
      setActive({ base: 0, startedAt: null })
      setDraft((d) => ({ ...d, name: '', tags: '', note: '', ref: undefined, planId: undefined, routineId: undefined, toWiki: undefined }))
    }
  }
  useEffect(() => {
    const on = (e: MessageEvent) => { if (e.source === window && e.data?.tasker === 'cmd' && e.data.cmd) commandRef.current(e.data.cmd) }
    window.addEventListener('message', on)
    return () => window.removeEventListener('message', on)
  }, [])

  // ¿Hay que buscar otra plataforma? Se evalúa con lo que hay cargado; sin día todavía (primer render) no se calcula.
  const health = useMemo(() => incomeHealth({ clients, projects, tasks, payments, today: today || dateKey(), settings, contacts, radar: signals }), [clients, projects, tasks, payments, today, settings, contacts, signals])
  const constraint = useMemo(() => currentConstraint(health), [health])
  const progress = useMemo(() => yearProgress(goal, payments, today || dateKey()), [goal, payments, today])
  // Sprint: va de revisión a revisión. La app propone qué entra; vos lo confirmás o lo ajustás (lib/sprint.ts).
  const currentSprint = sprintId(today || dateKey(), settings.reviewDay)
  const sprintNow = useMemo(() => sprintItems(plan, currentSprint, today || dateKey()), [plan, currentSprint, today])
  const sprintProposal = useMemo(() => proposeSprint(plan, currentSprint, today || dateKey()), [plan, currentSprint, today])
  // Lo que pide atención en el radar: gente sin revisar y plataformas tuyas con señales malas.
  const radarAlerts = useMemo(() => {
    const day = today || dateKey()
    return staleContacts(contacts, day).length + troubledPlatforms(radarRanking({ clients, contacts, signals, today: day })).length
  }, [clients, contacts, signals, today])
  const reviewSteps = useMemo(() => weeklyReview({ health, clients, projects, payments, plan, contacts, signals, settings, today: today || dateKey() }), [health, clients, projects, payments, plan, contacts, signals, settings, today])
  const reviewIsDue = !!today && reviewDue(lastReview, today, settings.reviewDay)
  const reviewPending = reviewSteps.reduce((n, s) => n + s.count, 0)
  // El informe muestra el sprint que termina si toca la revisión (y no lo cerraste todavía), si no el que está en curso.
  const reviewSprint = useMemo(() => {
    const prev = prevSprintId(currentSprint)
    const showPrev = reviewIsDue && plan.some((i) => i.sprint === prev)
    const id = showPrev ? prev : currentSprint
    return { id, ...sprintItems(plan, id, today || dateKey()) }
  }, [plan, currentSprint, reviewIsDue, today])
  const nextSprint = useMemo(() => (reviewIsDue || !plan.some((i) => i.sprint === currentSprint && !i.done) ? fillSprint(plan, currentSprint, today || dateKey()) : []), [plan, currentSprint, reviewIsDue, today])
  function goFromReview(where: StepAction) {
    setReviewOpen(false)
    if (where === 'semaforo' || where === 'radar' || where === 'postulaciones') { setClientsLayout((cur) => ({ layout: where === 'semaforo' ? 'clientes' : where, n: (cur?.n ?? 0) + 1 })); setActiveTab('Plataformas') }
    else setActiveTab(where === 'pagos' ? 'Pagos' : 'Tareas')
  }

  const suggestedTags = useMemo(() => {
    const count = new Map<string, number>()
    tasks.slice(0, 200).forEach((t) => t.tags.forEach((tag) => count.set(tag, (count.get(tag) ?? 0) + 1)))
    const current = new Set(parseTags(draft.tags))
    return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t).filter((t) => !current.has(t)).slice(0, 5)
  }, [tasks, draft.tags])

  const stats = useMemo(() => {
    const todayTasks = tasks.filter((t) => t.date === today)
    const todaySeconds = todayTasks.reduce((s, t) => s + t.seconds, 0)
    const todayPaid = payments.filter((p) => p.paid && p.date === today).reduce((s, p) => s + p.amount, 0)
    const todayGold = todayTasks.reduce((s, t) => s + t.amount, 0) + todayPaid
    const secsByDay = new Map<string, number>()
    tasks.forEach((t) => secsByDay.set(t.date, (secsByDay.get(t.date) ?? 0) + t.seconds))
    const dates = new Set(secsByDay.keys())

    const base = today ? new Date(`${today}T12:00:00`) : new Date(0)
    const monday = new Date(base)
    monday.setDate(base.getDate() - ((base.getDay() + 6) % 7))
    const week = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday)
      d.setDate(monday.getDate() + i)
      const key = dateKey(d)
      const secs = tasks.filter((t) => t.date === key).reduce((s, t) => s + t.seconds, 0)
      return { letter: DAY_LETTERS[d.getDay()], key, secs, isToday: key === today, future: key > today }
    })
    const weekSeconds = week.reduce((s, w) => s + w.secs, 0)
    const month = today.slice(0, 7)

    return {
      todaySeconds, todayGold, secsByDay, week, weekSeconds,
      weekMax: Math.max(3600, ...week.map((w) => w.secs)) * 1.1,
      weekDays: week.filter((w) => w.secs > 0).length,
      streak: streakFor(new Set([...dates, ...loot.shields])),
      bestStreak: longestStreak([...dates, ...loot.shields]),
      weekStrip: weekStrip(new Set([...dates, ...loot.shields]), today || dateKey()),
      monthEarned: monthEarnings(month, tasks, payments),
      monthCollected: monthCollected(month, payments),
      monthTarget: goalTarget(goal, month),
    }
  }, [tasks, payments, goal, today, loot.shields])

  function toast(title: string, text: string) {
    const id = Date.now() + Math.random()
    setToasts((cur) => [...cur, { id, title, text }])
    timers.current.push(window.setTimeout(() => setToasts((cur) => cur.filter((t) => t.id !== id)), 4200))
  }

  // ---- wiki desde otras secciones: se muestra por referencia, nunca se copia ----
  function openNote(id: string, edit = false) {
    setWikiFocus({ id, edit, n: Date.now() })
    setActiveTab('Wiki')
    window.scrollTo({ top: 0 })
  }
  function newNoteFor(fields: { projectId: string | null; clientId: string | null }) {
    const n = buildNote(fields)
    setWiki((cur) => [n, ...cur])
    openNote(n.id, true)
  }
  /** Pasa un memo a la wiki y devuelve el texto que queda en el memo (el enlace a la nota). */
  function memoToWiki(name: string, note: string, projectId: string | null, date?: string) {
    const r = memoToNote({ name, note, projectId, existing: wiki, date })
    setWiki((cur) => [r.note, ...cur])
    toast('Memo pasado a Docs', r.note.title)
    return r.memo
  }
  const projectNotes = notesForProject(wiki, draft.projectId, projects)
  const isMemoLink = (t: string) => /^Pasado a la wiki: \[\[[^\]]+\]\]$/.test(t.trim())

  /** Festejo sobrio: un estallido corto de papelitos en blanco y negro. */
  function celebrate() {
    const id = Date.now()
    setPieces(Array.from({ length: 36 }, (_, i) => {
      const angle = (Math.PI * 2 * i) / 36 + Math.random() * 0.4
      const dist = 90 + Math.random() * 140
      return { id: id + i, x: Math.cos(angle) * dist, y: Math.sin(angle) * dist - 60, r: (Math.random() - 0.5) * 720, d: Math.random() * 0.12, s: 5 + Math.random() * 6, round: Math.random() < 0.35 }
    }))
    timers.current.push(window.setTimeout(() => setPieces([]), 1300))
  }

  /** Registra la tarea y festeja. */
  function record(task: Task, keep = false) {
    setTasks((cur) => [task, ...cur])
    celebrate()
    if (soundOn) playChime()
    // Festejo al terminar: sin monedas (llegan al cobrar), con lo estimado por cobrar (ver lib/loot.ts).
    const sameDay = tasks.filter((t) => t.date === task.date)
    pushFx({ coins: 0, taskGems: taskGems(task.date, [...sameDay, task], loot) - taskGems(task.date, sameDay, loot), pending: task.amount > 0 ? task.amount : undefined, name: task.name, seconds: task.seconds, xpBefore: oficioNow.todayXp, ...(keep ? { title: '¡Avanzaste!' } : {}) })
    toast(`Tarea terminada · ${fmtHours(task.seconds)}`, `${task.amount > 0 ? `+US$ ${fmtMoney(task.amount)} · ` : ''}${task.project}`)
  }

  function pickProject(projectId: string | null) {
    // Un proyecto de una plataforma arranca como facturable (se puede cambiar con el $); sin proyecto (personal), nunca.
    setDraft((d) => ({ ...d, projectId, billable: defaultBillable(projectId, projects, clients) }))
    // Al elegir un proyecto se abre el memo para anotar de qué trata la tarea.
    if (projectId) setNoteOpen(true)
  }

  function addTag(tag: string) {
    setDraft((d) => ({ ...d, tags: [...parseTags(d.tags), tag].join(', ') }))
  }

  /** Empezar también tiene su refuerzo: suena, y si venía del backlog cuenta para la misión de arrancar. */
  function noteStart(planId?: string) {
    if (soundOn) playStart()
    const item = planId ? plan.find((x) => x.id === planId) : undefined
    if (item) setLoot((cur) => addStart(cur, dateKey(), !!item.hard))
  }

  function startTask() {
    const t = Date.now()
    noteStart(draft.planId)
    setNow(t)
    setActive((a) => ({ ...a, startedAt: t, startTime: a.startTime ?? timeKey(), startDate: a.startDate ?? (a.startTime ? startDateOf(a) : dateKey()), target: a.target ?? (mode.down ? Math.max(1, mode.minutes) * 60 : undefined) }))
  }

  // Cuando la cuenta regresiva llega a cero se registra sola la tarea.
  useEffect(() => {
    if (!running || !active.target || rawElapsed < active.target) return
    toast('Se terminó el tiempo', `${fmtHours(active.target)} · ${draft.name || 'Tarea sin título'}`)
    stopTask()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, active.target, rawElapsed])

  /** Guarda lo escrito en el backlog, sin empezar el timer. */
  function saveForLater() {
    const text = draft.name.trim() || (draft.ref ? `Task ${draft.ref}` : '')
    if (!text) return
    if (!draft.planId) setPlan((cur) => [...cur, { id: uid(), date: '', text, projectId: draft.projectId, hours: 0, done: false, ...(draft.note.trim() ? { note: draft.note.trim() } : {}) }])
    setDraft((d) => ({ ...d, name: '', tags: '', note: '', ref: undefined, planId: undefined, routineId: undefined, toWiki: undefined }))
    setNoteOpen(false)
    toast('Guardada en el backlog', text)
  }

  function pickSuggestion(next: Draft) {
    // Si ya escribiste una nota, se conserva.
    setDraft((d) => ({ ...next, note: d.note || next.note }))
    setSuggestOpen(false)
    setNoteOpen(false)
  }

  function removePlan(id: string) {
    setPlan((cur) => cur.filter((x) => x.id !== id))
  }

  /** Guarda un pendiente: si ya existe lo reemplaza, si no lo agrega (así se crean desde Tareas). */
  function upsertPlan(item: PlanItem) {
    setPlan((cur) => (cur.some((x) => x.id === item.id) ? cur.map((x) => (x.id === item.id ? item : x)) : [...cur, item]))
  }

  /** Hecho sin cronometrar: queda marcado con el día, no se borra. */
  function donePlan(item: PlanItem) {
    setPlan((cur) => cur.map((x) => (x.id === item.id ? markDone(x, today) : x)))
    if (draft.planId === item.id) setDraft((d) => ({ ...d, planId: undefined }))
    toast('Hecha', item.text)
  }

  function setPlanToday(item: PlanItem, on: boolean) {
    setPlan((cur) => cur.map((x) => (x.id === item.id ? { ...x, date: on ? today : '' } : x)))
  }

  /** Captura rápida: anota un pendiente sin tocar lo que está corriendo. */
  // La captura de Inicio también anota señales ("s: …") y personas ("g: …") del radar.
  function addPlan(raw: string, toToday: boolean) {
    const c = parseCapture(raw)
    if (c.kind === 'signal') {
      setSignals((cur) => [...cur, { id: uid(), date: today, kind: c.signal, title: c.title, platform: c.platform, url: c.url }])
      return toast('Señal anotada en el radar', `${c.title}${c.platform ? ` · ${c.platform}` : ''}`)
    }
    if (c.kind === 'contact') {
      setContacts((cur) => [...cur, { id: uid(), name: c.name, url: c.url, platform: c.platform, kind: 'excompa', checkedAt: today, history: c.platform ? [{ platform: c.platform, date: today }] : [] }])
      return toast('Persona anotada en el radar', `${c.name}${c.platform ? ` · ${c.platform}` : ''}`)
    }
    // "!" al principio o al final = prioridad alta.
    const { text, priority } = parsePriority(c.text)
    const full = toToday && todayList(plan, today).length >= WIP_TODAY
    setPlan((cur) => [...cur, { id: uid(), date: toToday ? today : '', text, projectId: null, hours: 0, done: false, ...(priority ? { priority } : {}) }])
    toast(toToday ? (full ? `Ya tenés ${WIP_TODAY} o más para hoy` : 'Anotada para hoy') : 'Anotada en el backlog', full ? `${text} · conviene terminar una antes de sumar otra` : `${text}${priority ? ' · prioridad alta' : ''}`)
  }

  // Tecla N: salta al campo de captura rápida (si no estás escribiendo en otro campo).
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (e.key.toLowerCase() !== 'n' || e.ctrlKey || e.metaKey || e.altKey) return
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return
      e.preventDefault()
      setActiveTab('Inicio')
      window.setTimeout(() => document.getElementById(QUICK_ADD_ID)?.focus(), 30)
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])

  function discardTask() {
    if (elapsed > 0 && !window.confirm('¿Descartar la tarea en curso sin registrar el tiempo?')) return
    setActive({ base: 0, startedAt: null })
    setDraft((d) => ({ ...d, name: '', note: '', ref: undefined, planId: undefined, routineId: undefined, toWiki: undefined }))
    setNoteOpen(false)
  }

  /** Termina y registra. `keep`: el pendiente queda en el backlog para seguirlo después (cortar a la mitad ayuda a retomar). */
  function stopTask(keep = false) {
    if (elapsed < 1) return discardTask()
    const { name, ref } = splitRef(draft.name, draft.ref)
    // Con el check "Pasar a la wiki", el memo se guarda como nota y en la tarea queda sólo el enlace (un dato, un lugar).
    const note = draft.toWiki && draft.note.trim() && !isMemoLink(draft.note) ? memoToWiki(name || (ref ? `Task ${ref}` : ''), draft.note, draft.projectId) : draft.note
    const built = buildTask({
      name, ref, seconds: elapsed, projectId: draft.projectId, billable: draft.billable,
      tags: parseTags(draft.tags), date: startDateOf(active), start: active.startTime, note, routineId: draft.routineId, projects, clients,
    })
    // Si venía del backlog queda marcada: cuenta para la misión "Terminá una tarea del backlog".
    record(draft.planId && !keep ? { ...built, plan: true } : built, keep)
    // Si venía del backlog, ya está hecha: sale del backlog. Si era del sprint queda como hecha, para que cuente en su avance.
    if (draft.planId && keep) toast('Queda en el backlog', 'La próxima vez arrancás con algo ya empezado')
    else if (draft.planId) {
      const id = draft.planId
      if (plan.some((x) => x.id === id && x.sprint)) setPlan((cur) => cur.map((x) => (x.id === id ? markDone(x, today) : x)))
      else removePlan(id)
    }
    setActive({ base: 0, startedAt: null })
    setDraft((d) => ({ ...d, name: '', tags: '', note: '', ref: undefined, planId: undefined, routineId: undefined, toWiki: undefined }))
    setNoteOpen(false)
  }

  /** Si en el nombre quedó pegado un Task ID y no hay otro, pasa a ser el ID de la tarea. */
  function splitRef(name: string, ref?: string) {
    return !ref?.trim() && looksLikeId(name) ? { name: '', ref: name.trim() } : { name, ref }
  }

  function copyRef(ref: string) {
    navigator.clipboard?.writeText(ref).then(() => toast('Task ID copiado', ref), () => {})
  }

  function startWith(next: Draft) {
    if (elapsed > 0 && !window.confirm('Hay una tarea en curso. ¿Descartarla y empezar esta?')) return
    setDraft(next)
    setNoteOpen(!!next.note)
    setActiveTab('Tareas')
    window.scrollTo({ top: 0, behavior: 'smooth' })
    noteStart(next.planId)
    const t = Date.now()
    setNow(t)
    setActive({ base: 0, startedAt: t, startTime: timeKey(), startDate: dateKey(), target: mode.down ? Math.max(1, mode.minutes) * 60 : undefined })
  }

  function repeatTask(task: Task) {
    startWith(taskDraft(task))
  }

  function startPlanItem(item: PlanItem) {
    startWith(planDraft(item))
  }

  function startRoutine(r: Routine) {
    startWith(routineDraft(r))
  }

  // Borradores para la caja del timer, a partir de una tarea hecha, del backlog o de una rutina.
  const known = (id: string | null) => (projects.some((p) => p.id === id) ? id : null)
  function taskDraft(task: Task): Draft {
    const projectId = known(task.projectId)
    return { name: task.name, projectId, billable: task.billable && canBill(projectId, projects), tags: task.tags.join(', '), note: '', routineId: task.routineId }
  }
  function planDraft(item: PlanItem): Draft {
    const projectId = known(item.projectId)
    return { name: item.text, projectId, billable: defaultBillable(projectId, projects, clients), tags: '', note: item.note ?? '', planId: item.id }
  }
  function routineDraft(r: Routine): Draft {
    const projectId = known(r.projectId)
    return { name: r.text, projectId, billable: defaultBillable(projectId, projects, clients), tags: r.tags.join(', '), note: '', routineId: r.id }
  }

  function setBillable(ids: number[], billable: boolean) {
    const set = new Set(ids)
    setTasks((cur) => cur.map((t) => {
      // Las tareas de proyectos personales no se facturan nunca.
      if (!set.has(t.id) || (billable && !canBill(t.projectId, projects))) return t
      const amount = billable && t.rate > 0 ? goldFor(t.seconds, t.rate) : 0
      return { ...t, billable, amount }
    }))
  }

  function toggleBillable(id: number) {
    const t = tasks.find((x) => x.id === id)
    if (t) setBillable([id], !t.billable)
  }

  function deleteTask(id: number) {
    if (window.confirm('¿Borrar esta tarea?')) setTasks((cur) => cur.filter((t) => t.id !== id))
  }

  function deleteMany(ids: number[]) {
    const set = new Set(ids)
    setTasks((cur) => cur.filter((t) => !set.has(t.id)))
  }

  function openManual() {
    const d = new Date()
    const from = new Date(d.getTime() - 3600000)
    setManual({ name: '', ref: '', projectId: draft.projectId, billable: draft.billable, tags: '', note: '', date: dateKey(), from: timeKey(from), to: timeKey(d) })
    setManualError('')
  }

  function editTask(task: Task) {
    const from = task.start ?? '09:00'
    setManual({ id: task.id, rate: task.rate, routineId: task.routineId, ref: task.ref ?? '', name: task.name, projectId: task.projectId, billable: task.billable, tags: task.tags.join(', '), note: task.note ?? '', date: task.date, from, to: addMinutes(from, Math.round(task.seconds / 60)) })
    setManualError('')
  }

  function saveManual() {
    if (!manual) return
    if (!manual.name.trim() && !manual.ref.trim()) return setManualError('Ponele un nombre o un Task ID a la tarea.')
    const a = minutesOf(manual.from)
    const b = minutesOf(manual.to)
    if (Number.isNaN(a) || Number.isNaN(b)) return setManualError('Completá el horario de inicio y de fin.')
    // Si el fin es antes del inicio, la tarea cruzó la medianoche.
    const minutes = b > a ? b - a : b + 1440 - a
    if (minutes <= 0) return setManualError('La tarea tiene que durar al menos un minuto.')
    if (minutes > 16 * 60) return setManualError('No se aceptan más de 16 horas.')
    const old = manual.id ? tasks.find((t) => t.id === manual.id) : undefined
    // Al editar se respeta la tarifa con que se registró, salvo que cambie el proyecto.
    const keepRate = old && old.projectId === manual.projectId ? old.rate : undefined
    const split = splitRef(manual.name, manual.ref)
    const task = buildTask({
      id: manual.id, name: split.name, ref: split.ref, seconds: minutes * 60, projectId: manual.projectId, billable: manual.billable,
      tags: parseTags(manual.tags), date: manual.date || dateKey(), start: manual.from, rate: keepRate, note: manual.note, routineId: manual.routineId, projects, clients,
    })
    if (old) setTasks((cur) => cur.map((t) => (t.id === old.id ? task : t)))
    else record(task)
    setManual(null)
  }

  const headerDate = today ? (() => { const d = new Date(`${today}T12:00:00`); return `${WEEKDAYS[d.getDay()]} ${d.getDate()} de ${MONTHS[d.getMonth()]}` })() : ' '
  const manualInfo = manual ? describeProject(manual.projectId, projects, clients) : null
  // Al editar, la tarifa congelada sigue valiendo mientras no cambie el proyecto.
  const manualRate = manual && manualInfo ? (manual.id && tasks.find((t) => t.id === manual.id)?.projectId === manual.projectId ? manual.rate ?? 0 : manualInfo.rate) : 0
  const recent = [...tasks].sort((a, b) => (b.date + (b.start ?? '')).localeCompare(a.date + (a.start ?? '')) || b.id - a.id).slice(0, 5)
  // Backlog: todo lo pendiente, con o sin día (los días vienen del plan semanal de versiones anteriores).
  const backlog = plan.filter((p) => !p.done)
  // Sugerencias de la caja del timer: lo que está por hacer y tareas ya hechas para repetir, como plantilla.
  const typed = draft.name.trim().toLowerCase()
  const backlogMatches = prioritized(backlog, today).filter((i) => !typed || i.text.toLowerCase().includes(typed)).slice(0, 6)
  // Rutinas de hoy que todavía no se hicieron.
  const weekday = today ? new Date(`${today}T12:00:00`).getDay() : -1
  const doneRoutines = new Set(tasks.filter((t) => t.date === today && t.routineId).map((t) => t.routineId))
  const routinesToday = routines.filter((r) => r.days.includes(weekday) && !doneRoutines.has(r.id))
  const routineMatches = routinesToday.filter((r) => !typed || r.text.toLowerCase().includes(typed))
  const templates = (() => {
    const seen = new Set([...backlog.map((i) => i.text.toLowerCase()), ...routinesToday.map((r) => r.text.toLowerCase())])
    const out: Task[] = []
    for (const t of [...tasks].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)) {
      const key = t.name.toLowerCase()
      if (seen.has(key) || (typed && !key.includes(typed)) || key === typed) continue
      seen.add(key)
      out.push(t)
      if (out.length >= 4) break
    }
    return out
  })()
  const workedToday = stats.todaySeconds + elapsed > 0
  const streak = stats.streak + (elapsed > 0 && stats.todaySeconds === 0 ? 1 : 0)
  // Meta de horas por día = tus horas por semana ÷ 5 (0 = sin meta: no sale esa misión).
  const dailySeconds = settings.weeklyHours > 0 ? Math.round((settings.weeklyHours * 3600) / 5) : 0
  const lootData = useMemo(() => ({ tasks, payments, signals, contacts, plan, projects, clients, dailySeconds }), [tasks, payments, signals, contacts, plan, projects, clients, dailySeconds])
  const lootSummary = useMemo(() => summarize(lootData, loot, today), [lootData, loot, today])
  const oficioNow = useMemo(() => oficio(lootData, loot, settings, today || dateKey()), [lootData, loot, settings, today])
  const levers = useMemo(() => { const day = today || dateKey(); return { now: leversOf(lootData, day), before: leversOf(lootData, addDays(day, -7)) } }, [lootData, today])
  // Plata en camino: trabajada y sin cobrar. Se muestra siempre aparte de lo cobrado.
  const way = useMemo(() => onTheWay(clients, projects, tasks, payments, today || dateKey()), [clients, projects, tasks, payments, today])
  const limitToday = dayLimit(dailySeconds)
  const overtime = limitToday > 0 && stats.todaySeconds + elapsed >= limitToday
  const planCtx: PlanCtx = { stage: constraint?.stage, hasExam: projects.some((p) => p.status === 'examen'), dailySeconds }
  // ---- semana y mes ----
  const day = today || dateKey()
  const days = useMemo(() => byDate(lootData, loot), [lootData, loot])
  const weekly = useMemo(() => weeklyStreak(days, loot, day), [days, loot, day])
  const activeWeek = weekStrip(new Set([...days].filter(([, d]) => isActiveDay(d)).map(([k]) => k)), day)
  const monthBoxes = useMemo(() => monthChests(loot, goal, payments, day.slice(0, 7)), [loot, goal, payments, day])
  const monthWaiting = useMemo(() => pendingMonthChests(loot, goal, payments, day), [loot, goal, payments, day])
  const chests = useMemo(() => waitingChests(chestsToOpen(lootData, loot, day), monthWaiting), [lootData, loot, day, monthWaiting])
  const daily = loaded && !!today && canClaimDaily(loot, today)
  const picks = useMemo(() => pendingPicks(loot, goal, payments, day), [loot, goal, payments, day])
  const stalled = needsProfileCheck(loot, projects, clients, day)
  const back = loaded && !!today && comingBack(days, day)
  const title = equipped(loot, 'title')
  const level = title ? { ...oficioNow.level, title: title.label } : oficioNow.level
  const coinStyle = (equipped(loot, 'sound')?.id.split(':')[1] ?? 'caja') as CoinStyle

  const badges = useMemo(
    () => (today ? badgeStatus({ tasks, payments, projects, clients, settings, goal, reviews: loot.reviews, bestStreak: Math.max(stats.bestStreak, streak), today, contacts, signals, starts: loot.starts }) : []),
    [tasks, payments, projects, clients, settings, goal, loot.reviews, loot.starts, contacts, signals, stats.bestStreak, streak, today],
  )
  const unlocked = useMemo(() => unlockedIds(badges, loot), [badges, loot])

  // Barra de ganancias del mes: con meta, hasta la meta; sin meta, hasta el próximo número redondo.
  const monthLive = stats.monthEarned + liveGold
  const barTarget = stats.monthTarget || Math.max(100, Math.ceil((monthLive + 1) / 500) * 500)

  // ---- juego ----
  // Al abrir la app (o pasar la medianoche) se repasan los días sin registrar: si hay gemas libres, protegen la racha.
  useEffect(() => {
    if (!loaded || !today) return
    const next = settleDays(tasks, loot, today)
    if (next === loot) return
    const saved = next.shields.filter((d) => !loot.shields.includes(d)).length
    if (loot.since && saved) toast('Tus protectores cuidaron la racha', `${saved} ${saved === 1 ? 'día' : 'días'} sin registrar: ${saved === 1 ? 'se usó 1 protector' : `se usaron ${saved} protectores`}`)
    setLoot(next)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, today])

  // Las misiones de hoy se fijan al abrir la app: la primera ataca la restricción de este momento.
  const plannedToday = !!loot.days?.[today]
  useEffect(() => {
    if (!loaded || !today || (plannedToday && loot.v3From && loot.v4From)) return
    setLoot((cur) => planDay(cur, today, planCtx))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, today, plannedToday, loot.v3From, loot.v4From])

  // Logros: los nuevos se anotan y se festejan una sola vez (la primera vez que se miran, los que ya tenías quedan sin festejo ni gemas).
  useEffect(() => {
    if (!loaded || !today || !loot.gemsFrom) return
    const { state, fresh } = unlockBadges(badges, loot, today)
    if (state === loot) return
    setLoot((cur) => unlockBadges(badges, cur, today).state)
    if (!fresh.length) return
    const first = fresh[0]
    if (soundOn) { playChime(); window.setTimeout(() => playCoins(3), 400) }
    pushFx({ coins: 0, name: fresh.length > 1 ? `${first.title} y ${fresh.length - 1} más` : first.title, seconds: 0, title: '¡Insignia nueva!', gems: fresh.reduce((s, b) => s + (MAJOR_BADGES.has(b.id) ? GEM_RULES.majorBadge : GEM_RULES.badge), 0), badge: badgeLook(first) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, today, badges, loot.gemsFrom])

  // Niveles: cada uno nuevo se festeja y paga gemas una sola vez.
  const levelNow = oficioNow.level.n
  const hasWork = tasks.length + payments.length > 0
  useEffect(() => {
    if (!loaded || !today || !loot.gemsFrom || !hasWork) return
    const { state, fresh } = unlockLevels(loot, levelNow, today)
    if (state === loot) return
    setLoot((cur) => unlockLevels(cur, levelNow, today).state)
    if (!fresh.length) return
    if (soundOn) playChime()
    pushFx({ coins: 0, level: levelNow, name: level.title, seconds: 0, title: `¡Nivel ${levelNow}!`, gems: fresh.length * GEM_RULES.level })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, today, levelNow, hasWork, loot.gemsFrom, loot.levels])

  // Misiones del día: se cumplen solas y dan una gema. Se avisa cuando se cumple una (no al abrir la app).
  const questsDone = useRef<Set<string> | null>(null)
  useEffect(() => {
    if (!loaded || !today || !loot.gemsFrom || !plannedToday) return
    const done = new Set(lootSummary.quests.filter((q) => q.done).map((q) => q.key))
    const before = questsDone.current
    questsDone.current = done
    if (!before) return
    const fresh = lootSummary.quests.filter((q) => q.done && !before.has(q.key))
    if (!fresh.length) return
    if (soundOn) playCoins(2)
    const all = done.size === lootSummary.quests.length
    const gems = fresh.length * GEM_RULES.quest + (all ? GEM_RULES.allQuests : 0)
    toast(fresh.length > 1 ? `${fresh.length} misiones cumplidas` : 'Misión cumplida', `${fresh.map((q) => q.label).join(' · ')} · +${gems} ${gems === 1 ? 'gema' : 'gemas'}${all ? ' (las 3 de hoy)' : ''}`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, today, lootSummary.quests, loot.gemsFrom, plannedToday])

  function buyProtectorNow() {
    const next = buyProtector(loot, lootSummary.wallet.gems)
    if (!next) return
    setLoot(next)
    if (soundOn) playChime()
    toast('Protector comprado', `−${PROTECTOR_COST} gemas · si un día no registrás, la racha sigue`)
  }

  function swapMission(slot: number) {
    const next = swapQuest(loot, today, slot, planCtx, metQuests(today, lootData, loot))
    if (next) setLoot(next)
    else toast('No hay otra para cambiar', 'Las demás de hoy ya las cumpliste')
  }

  const treatActions = {
    onAdd: (name: string, cost: number) => setLoot((cur) => addTreat(cur, name, cost, uid())),
    onRemove: (t: { id: string }) => setLoot((cur) => removeTreat(cur, t.id)),
    onRedeem: (t: { id: string; name: string; cost: number }) => {
      if (!window.confirm(`¿Canjear “${t.name}” por ${t.cost} gemas?`)) return
      const next = redeemTreat(loot, t.id, lootSummary.wallet.gems, today, uid())
      if (!next) return
      setLoot(next)
      if (soundOn) playChime()
      toast('Te lo ganaste', `${t.name} · −${t.cost} gemas`)
    },
  }

  function openChests(list: WaitingChest[]) {
    if (!list.length) return
    setLoot((cur) => list.reduce((s, c) => c.open(s), cur))
    if (soundOn) window.setTimeout(() => playCoins(4, 0.13, coinStyle), 900)
    pushFx({ coins: 0, chest: true, gems: list.reduce((s, c) => s + c.gems, 0), title: list.length > 1 ? `¡${list.length} cofres abiertos!` : '¡Cofre abierto!', name: list.length > 1 ? 'Tus micro objetivos del mes' : list[0].title, seconds: 0 })
  }

  const season: SeasonActions = {
    onDaily: () => { if (!daily) return; setLoot((cur) => claimDaily(cur, today)); if (soundOn) window.setTimeout(() => playCoins(4, 0.13, coinStyle), 900); pushFx({ coins: 0, chest: true, gems: dailyPrize(today), title: '¡Tu premio de hoy!', name: 'Mañana hay otro', seconds: 0 }) },
    onRepair: () => { const next = repairStreak(loot, weekly, lootSummary.wallet.gems); if (next) { setLoot(next); toast('Racha recuperada', 'Seguís donde estabas') } },
    onFreeWeek: (week) => setLoot((cur) => toggleFreeWeek(cur, week, day)),
    onWeekGoal: (n) => setLoot((cur) => setWeekGoal(cur, n, new Date().toISOString())),
    onOpenChest: (c) => openChests([c]),
    onClaim: (pick, t) => { if (!window.confirm(`¿Elegir “${t.name}” como premio por ${pick.label.toLowerCase()}?`)) return; const next = claimPick(loot, pick, t, day); if (next) { setLoot(next); if (soundOn) playChime(); toast('Te lo ganaste', t.name) } },
    onBet: (kind, target) => { const next = placeBet(loot, days, kind, target, day, lootSummary.wallet.gems); if (next) { setLoot(next); toast('Apuesta hecha', 'Suerte no: a hacerlo') } else toast('No se puede apostar eso', 'Ya está cumplido o no te alcanza') },
    onBuyCosmetic: (id) => { const next = buyCosmetic(loot, id, lootSummary.wallet.gems, new Date().toISOString()); if (next) { setLoot(next); if (soundOn) playChime() } },
    onEquip: (kind, id) => { setLoot((cur) => equip(cur, kind, id, new Date().toISOString())); if (kind === 'sound' && soundOn) playCoins(3, 0.13, (id.split(':')[1] ?? 'caja') as CoinStyle) },
    onBundle: (name, url) => { setLoot((cur) => setBundle(cur, name, url, day)); toast('Modo podcast guardado', name.trim() || 'Sin tentación por ahora') },
    onProfileChecked: () => setLoot((cur) => addProfileCheck(cur, day)),
  }

  // El color elegido; se recuerda aparte para pintarlo antes de que cargue la app.
  const accent = equipped(loot, 'accent')?.id.split(':')[1] ?? ''
  useEffect(() => {
    if (!loaded) return
    if (accent) document.documentElement.dataset.accent = accent
    else delete document.documentElement.dataset.accent
    try { window.localStorage.setItem('tasker-accent', accent) } catch { /* sin almacenamiento */ }
  }, [loaded, accent])

  // Volver después de unos días paga: se avisa cuando pasa.
  const returned = useRef(-1)
  useEffect(() => {
    if (!loaded || !today) return
    const n = lootSummary.gemsBy.returns
    if (returned.current >= 0 && n > returned.current) toast('Qué bueno que volviste', `+${n - returned.current} gemas`)
    returned.current = n
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, today, lootSummary.gemsBy.returns])

  // Las monedas llegan al cobrar: cuando VOS marcás o cargás un pago cobrado, se festeja (lo que llega por sync, no).
  const collectedCoins = lootSummary.wallet.coins
  useEffect(() => {
    const prev = lastCollected.current
    lastCollected.current = collectedCoins
    const mine = payEdit.current
    payEdit.current = false
    if (prev < 0 || !mine || collectedCoins <= prev) return
    pushFx({ coins: collectedCoins - prev, name: 'Pago registrado', seconds: 0, title: '¡Cobraste!' })
  }, [collectedCoins, payments])
  const setPaymentsMine: typeof setPayments = (v) => { payEdit.current = true; setPayments(v) }

  useEffect(() => { setTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light') }, [])
  function toggleTheme() {
    const t = theme === 'dark' ? 'light' : 'dark'
    setTheme(t)
    document.documentElement.dataset.theme = t
    try { window.localStorage.setItem('tasker-theme', t) } catch { /* sin almacenamiento */ }
  }
  const monthName = today ? MONTHS[Number(today.slice(5, 7)) - 1] : ''

  const moreRef = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const close = (e: MouseEvent | KeyboardEvent) => { const el = moreRef.current; if (el?.open && (e instanceof KeyboardEvent ? e.key === 'Escape' : !el.contains(e.target as Node))) el.removeAttribute('open') }
    document.addEventListener('mousedown', close); document.addEventListener('keydown', close)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close) }
  }, [])

  // Un solo aviso en Inicio: la revisión semanal. Adentro están el semáforo, la gente y el radar, postulaciones, pagos y backlog.
  // El punto toma el color del semáforo; el número es lo que pide atención en todos los pasos.
  const hasBusiness = contacts.length + signals.length + clients.length + plan.length > 0
  const sprintTotal = sprintNow.open.length + sprintNow.done.length
  const alertChips = hasBusiness ? (
    <button className={`alert-chip chip-${health.level}`} onClick={() => setReviewOpen(true)} title={[health.level !== 'ok' ? health.headline : '', 'Tu sprint: avance, foco y lo que pide atención'].filter(Boolean).join(' · ')}>
      <i className="health-dot" /> {reviewIsDue ? 'Toca la revisión del sprint' : sprintTotal ? `Sprint · ${sprintNow.done.length} de ${sprintTotal}` : 'Revisión del sprint'}{reviewPending > 0 ? ` · ${reviewPending}` : ''}
    </button>
  ) : null

  // Volviste: sin mostrar lo perdido. La tarea que te cuesta (o la primera del backlog) y la acción de la restricción.
  const nextUp = prioritized(backlog, today)
  const easyTask = nextUp.find((i) => i.hard) ?? nextUp[0]
  const restriction = constraint?.signal.todo
  const returnCard = <ReturnCard
    task={easyTask?.text}
    action={restriction ?? 'Seguir a un contacto'}
    onTask={() => { if (easyTask) { startPlanItem(easyTask); setActiveTab('Tareas') } }}
    onAction={() => {
      if (restriction) { upsertPlan({ id: uid(), date: today, text: restriction, projectId: null, hours: 0, done: false, sprint: currentSprint }); toast('Al backlog de hoy', restriction) }
      else setActiveTab('Plataformas')
    }}
    repair={weekly.repair} gems={lootSummary.wallet.gems} onRepair={season.onRepair} />

  const openProfile = () => { setActiveTab('Perfil'); window.scrollTo(0, 0) }

  // Lo que ofrece el botón grande de Inicio.
  const upNext = today ? nextTask(plan, today) : undefined
  const isEmpty = tasks.length + payments.length + clients.length + plan.length + wiki.length === 0
  const showSetup = loaded && sync.status === 'off' && isEmpty && !setupSkipped
  const backupNag = !showSetup && loaded && sync.status === 'off' && (tasks.length > 0 || payments.length > 0) && backupAgeDays(lastBackup) >= BACKUP_REMINDER_DAYS

  return (
    <main className={`app-shell ${sideMini ? 'side-mini' : ''}`}>
      <SideNav active={activeTab} collapsed={sideMini} onToggle={toggleSide} onGo={(id) => { setActiveTab(id); if (id === 'Wiki') setWikiFocus(null) }} />
      <div className="main-col">
      <header className="topbar">
        <button className={`avatar-btn ${activeTab === 'Perfil' ? 'on' : ''}`} onClick={openProfile} aria-label={`Tu perfil. Nivel ${level.n}`} title="Tu perfil"><ProfilePic photo={settings.photo} name={userName} size={40} />{loaded && today && <b>{level.n}</b>}</button>
        {loaded && today && <GameHud weekly={weekly} activeWeek={activeWeek} chests={chests} picks={picks} today={today} daily={daily} season={season} onOpen={openProfile} streak={streak} lit={workedToday} best={Math.max(stats.bestStreak, streak)} week={stats.weekStrip.map((d) => (d.isToday && workedToday ? { ...d, active: true } : d))} summary={lootSummary} loot={loot} way={way} treats={treatActions} onBuy={buyProtectorNow} />}
        <div className="header-actions">
          <button className="sync-button" onClick={toggleTheme} title={theme === 'dark' ? 'Pasar al tema claro' : 'Pasar al tema oscuro'} aria-label={theme === 'dark' ? 'Tema claro' : 'Tema oscuro'}>{theme === 'dark' ? <Sun /> : <Moon />}</button>
          <button className="sync-button" onClick={() => { const next = !soundOn; setSoundOn(next); if (next) { unlockAudio(); playChime() } }} title={soundOn ? 'Sonido al terminar una tarea: activado' : 'Sonido al terminar una tarea: silenciado'} aria-label={soundOn ? 'Silenciar el sonido' : 'Activar el sonido'} aria-pressed={soundOn}>{soundOn ? <Volume2 /> : <VolumeX />}</button>
          {running && activeTab !== 'Tareas' && <button className="running-pill" onClick={() => setActiveTab('Tareas')} title="Ir al timer"><i /> {fmtClock(shown)}</button>}
          {/* Sin GitHub y con el aviso de backup a la vista, el aviso ya ofrece conectarlo: no se repite acá. */}
          {!backupNag && <button className={`sync-button sync-${sync.status}`} onClick={() => setSyncOpen(true)} title={sync.status === 'off' ? 'Backup y guardado en GitHub' : STATUS_LABEL[sync.status]} aria-label={sync.status === 'off' ? 'Backup y guardado en GitHub' : STATUS_LABEL[sync.status]}>{sync.status === 'off' ? <CloudOff /> : <Cloud />}{sync.status !== 'off' && <span>{STATUS_LABEL[sync.status]}</span>}</button>}
        </div>
      </header>

      <div className="content-wrap">
        <GroupSwitch active={activeTab} onGo={setActiveTab} />
        {activeTab === 'Inicio' && <div className="home">
          {showSetup && (
            <section className="setup-card" aria-label="Primer paso">
              <span className="setup-icon"><Cloud /></span>
              <div>
                <p className="eyebrow">Primer paso</p>
                <h2>Conectá tus dispositivos</h2>
                <p>Tus datos se guardan en un repo privado tuyo de GitHub y se leen de ahí en la compu y en el celular. Hacelo <b>antes de cargar nada</b>: si empezás en dos lugares por separado, después hay que juntar los datos a mano.</p>
                <div className="setup-actions">
                  <button className="primary-button" onClick={() => setSyncOpen(true)}><Cloud /> Conectar con GitHub</button>
                  <button className="text-button" onClick={() => { localStorage.setItem(SETUP_SKIP_KEY, '1'); setSetupSkipped(true) }}>Ahora no, sólo en este navegador</button>
                </div>
                <small>¿Ya la usás en otro dispositivo? Poné el mismo repo y se bajan tus datos.</small>
              </div>
            </section>
          )}
          {backupNag && (
            <div className="backup-reminder" role="status"><span><b>Tus datos viven solo en este navegador.</b> {lastBackup ? `Hace ${backupAgeDays(lastBackup)} días que no hacés un backup.` : 'Todavía no hiciste ningún backup.'}</span><button className="ghost-button" onClick={() => { downloadBackup(data); markBackup(); setLastBackup(Date.now()) }}>Descargar backup</button><button className="text-button" onClick={() => setSyncOpen(true)}>Guardar en GitHub</button></div>
          )}
          <section className="welcome-row"><div className="welcome-text"><p className="eyebrow">{headerDate}</p>{nameEdit !== null
            ? <form className="name-form" onSubmit={(e) => { e.preventDefault(); setUserName(nameEdit.trim().slice(0, 40)); setNameEdit(null) }}><h1>{greetingFor(hour)},</h1><input autoFocus value={nameEdit} onChange={(e) => setNameEdit(e.target.value)} onBlur={() => { setUserName(nameEdit.trim().slice(0, 40)); setNameEdit(null) }} placeholder="tu nombre" aria-label="Tu nombre" maxLength={40} /></form>
            : <h1><button className="greeting" onClick={() => setNameEdit(userName)} title="Cambiar tu nombre">{greetingFor(hour)}{userName ? `, ${userName}` : ''}</button>{!userName && <button className="text-button name-ask" onClick={() => setNameEdit('')}>¿Cómo te llamás?</button>}</h1>}</div>
            {loaded && <div className="alert-chips">{alertChips}</div>}</section>

          {running && <button className="now-strip" onClick={() => setActiveTab('Tareas')} title="Ir al timer"><i className="now-dot" /><span>{draft.name.trim() || (draft.ref ? `Task ${shortRef(draft.ref)}` : 'Tarea en curso')}</span><b>{fmtClock(shown)}</b><small>Ir al timer →</small></button>}
          {back && returnCard}
          {loaded && today && !showSetup && <PlayCard
            task={running || back ? null : upNext && { text: upNext.text, meta: [projects.find((p) => p.id === upNext.projectId)?.name, upNext.due && dueLabel(upNext.due, today), upNext.hours > 0 && fmtMinutes(Math.round(upNext.hours * 60))].filter(Boolean).join(' · ') }}
            onStart={() => { if (upNext) startPlanItem(upNext); setActiveTab('Tareas'); window.scrollTo(0, 0) }}
            onDone={() => { if (upNext) donePlan(upNext) }}
            quests={plannedToday ? lootSummary.quests : []} onMissions={() => { setActiveTab('Tareas'); window.scrollTo(0, 0) }}
            chests={chests} onOpenChest={season.onOpenChest} daily={daily} onDaily={season.onDaily} />}
          {loaded && today && <GameCard today={today} hourRate={effectiveRate(projects, tasks, payments, today, 90)} monthName={monthName} monthTarget={stats.monthTarget} barTarget={barTarget} collected={payments.some((p) => p.paid) ? stats.monthCollected : null} monthEarned={stats.monthEarned} way={way} chests={monthBoxes} onOpenChests={(list) => openChests(chests.filter((x) => list.some((c) => c.id === x.id)))} onDefineGoal={() => setGoalEdit(true)} />}
          {loaded && today && <ProgressPanel progress={progress} today={today} onEditGoal={() => setGoalEdit(true)} />}
          <div className="today-block">
          <RemindersPanel hideNext={!running && !back} plan={plan} projects={projects} today={today} running={running} onStart={startPlanItem} onDone={donePlan} onSetToday={setPlanToday} onAdd={addPlan} onOpenBacklog={() => setActiveTab('Tareas')} sprint={sprintNow.open.length + sprintNow.done.length > 0 ? { done: sprintNow.done.length, total: sprintNow.open.length + sprintNow.done.length } : undefined} />
          </div>
        </div>}

        {activeTab === 'Tareas' && <TasksView top={<>
          {back && !running && returnCard}
          <section className={`timer-bar ${running ? 'is-running' : ''}`}>
            <div className="timer-name-wrap">
              {draft.ref && <span className="ref-chip"><button onClick={() => copyRef(draft.ref!)} title={`Task ID ${draft.ref} · tocá para copiar`}><Copy /> {shortRef(draft.ref)}</button><button onClick={() => setDraft({ ...draft, ref: undefined })} aria-label="Quitar Task ID" title="Quitar Task ID"><X /></button></span>}
              <input className="timer-name" value={draft.name} onChange={(e) => { setDraft({ ...draft, name: e.target.value, planId: undefined, routineId: undefined }); setSuggestOpen(true) }} onPaste={(e) => { const text = e.clipboardData.getData('text'); if (!draft.name.trim() && !draft.ref && looksLikeId(text)) { e.preventDefault(); setDraft({ ...draft, ref: text.trim() }) } }} onFocus={() => setSuggestOpen(true)} onBlur={() => setSuggestOpen(false)} onKeyDown={(e) => { if (e.key === 'Escape') setSuggestOpen(false); if (e.key === 'Enter') { setSuggestOpen(false); if (running) stopTask(); else startTask() } }} maxLength={140} placeholder={draft.ref ? '¿Qué tarea es? (opcional)' : ['¿En qué estás trabajando? Nombre o Task ID', backlog.length ? `${backlog.length} en el backlog` : '', routinesToday.length ? `${routinesToday.length} rutina${routinesToday.length === 1 ? '' : 's'} hoy` : ''].filter(Boolean).join(' · ')} aria-label="Nombre de tarea" autoComplete="off" />
              {suggestOpen && !running && (routineMatches.length > 0 || backlogMatches.length > 0 || templates.length > 0) && (
                // Elegir una sugerencia sólo la carga en la caja: después se arranca con ▶.
                <div className="suggest-menu" onMouseDown={(e) => e.preventDefault()}>
                  {routineMatches.length > 0 && <div className="suggest-title"><Repeat /> Rutinas de hoy</div>}
                  {routineMatches.map((r) => {
                    const p = projects.find((x) => x.id === r.projectId)
                    return <button className={`suggest-item ${draft.routineId === r.id ? 'suggest-on' : ''}`} key={r.id} onClick={() => pickSuggestion(routineDraft(r))}><span>{r.text}</span>{p && <small><i className="dot" style={{ background: p.color }} /> {p.name}</small>}</button>
                  })}
                  {backlogMatches.length > 0 && <div className="suggest-title"><ListTodo /> Backlog</div>}
                  {backlogMatches.map((i) => {
                    const p = projects.find((x) => x.id === i.projectId)
                    return <button className={`suggest-item ${draft.planId === i.id ? 'suggest-on' : ''}`} key={i.id} onClick={() => pickSuggestion(planDraft(i))}><span>{i.text}</span>{p && <small><i className="dot" style={{ background: p.color }} /> {p.name}</small>}</button>
                  })}
                  {templates.length > 0 && <div className="suggest-title"><History /> Repetir</div>}
                  {templates.map((t) => <button className="suggest-item" key={t.id} onClick={() => pickSuggestion(taskDraft(t))}><span>{t.name}</span><small><i className="dot" style={{ background: t.color }} /> {t.project}</small></button>)}
                </div>
              )}
            </div>
            <div className="timer-controls">
              <ProjectPicker projects={projects} clients={clients} value={draft.projectId} onChange={pickProject} onCreateProject={(p) => setProjects((cur) => [...cur, p])} compact />
              <label className="tags-input"><Tag /><input value={draft.tags} onChange={(e) => setDraft({ ...draft, tags: e.target.value })} placeholder="Etiquetas" aria-label="Etiquetas" /></label>
              <button className={`billable-toggle ${noteOpen || draft.note.trim() ? 'billable-on' : ''}`} onClick={() => setNoteOpen((o) => !o)} aria-pressed={noteOpen} title={draft.note.trim() ? 'Memo de la tarea' : 'Memo: pegá las indicaciones de la tarea o anotá qué hiciste'} aria-label="Memo"><StickyNote /></button>
              {draftCanBill && <button className={`billable-toggle ${draft.billable ? 'billable-on' : ''}`} onClick={() => setDraft({ ...draft, billable: !draft.billable })} aria-pressed={draft.billable} title={draft.billable ? (info.rate > 0 ? `Facturable a ${info.rate} USD/h` : 'Facturable: horas taskeadas en la plataforma') : 'No facturable'} aria-label="Facturable"><DollarSign /></button>}
              <button className={`billable-toggle ${mode.down ? 'billable-on' : ''}`} onClick={() => setMode((m) => ({ ...m, down: !m.down }))} disabled={running} aria-pressed={mode.down} title={mode.down ? 'Cuenta regresiva: tocá para contar hacia arriba' : 'Contando hacia arriba: tocá para usar cuenta regresiva'} aria-label="Modo del timer">{mode.down ? <ArrowDown /> : <ArrowUp />}</button>
              <span className="clock-wrap"><span className="timer-clock" aria-live="off">{fmtClock(shown)}</span></span>
              {!running && draft.name.trim() && !draft.planId && <button className="icon-button" onClick={saveForLater} aria-label="Guardar en el backlog" title="Guardar en el backlog para hacerla después"><ListPlus /></button>}
              <button className={`play-button ${running ? 'stop' : ''}`} onClick={() => (running ? stopTask() : startTask())} aria-label={running ? 'Terminar y registrar' : 'Empezar'} title={running ? 'Terminar y registrar' : 'Empezar'}>{running ? <Square /> : <Play />}</button>
              {running && draft.planId && <button className="icon-button" onClick={() => stopTask(true)} aria-label="Cortar acá y seguir después" title="Cortar acá y seguir después: registra el tiempo y la tarea queda en el backlog"><Pause /></button>}
              {elapsed > 0 && <button className="icon-button" onClick={discardTask} aria-label="Descartar" title="Descartar sin registrar"><X /></button>}
            </div>
          </section>
          {(noteOpen || draft.note) && <div className="memo-panel">
            <div className="memo-head">
              <span><StickyNote /> Memo</span>
              <label className="wiki-check" title="Si lo vas a volver a leer o usar en otras tareas, que viva en Docs: al terminar, el memo se guarda como nota y en la tarea queda el enlace"><input type="checkbox" checked={!!draft.toWiki} onChange={(e) => setDraft({ ...draft, toWiki: e.target.checked || undefined })} /> Pasar a Docs al terminar</label>
              {draft.note && <small>{draft.note.length.toLocaleString('es-AR')} caracteres</small>}
            </div>
            <AutoTextarea className="memo-text" autoFocus={noteOpen && !draft.note} rows={4} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} onKeyDown={(e) => { if (e.key === 'Escape') setNoteOpen(false) }} maxLength={20000} placeholder="Pegá las indicaciones de la tarea o anotá qué hiciste, decisiones, lo que falta…" aria-label="Memo de la tarea" />
          </div>}
          <div className="timer-sub">
            {!running && mode.down && <span className="countdown-presets">Cuenta regresiva: {PRESET_MINUTES.map((m) => <button key={m} className={mode.minutes === m ? 'preset-on' : ''} onClick={() => setMode({ down: true, minutes: m })}>{m} min</button>)}<input type="number" min={1} max={600} value={mode.minutes} onChange={(e) => setMode({ down: true, minutes: Math.min(600, Math.max(1, Math.round(Number(e.target.value)) || 1)) })} aria-label="Minutos" /> min</span>}
            {(focus.sites.length > 0 || !running) && <button className={`focus-chip ${blocking ? 'focus-on' : ''}`} onClick={() => setFocusOpen(true)} title={focus.sites.length ? `Modo foco: ${focus.sites.join(', ')}${extVersion ? '' : ' · extensión no detectada: no se bloquea nada'}` : 'Bloqueá sitios que te distraen mientras corre el timer'}>
              {blocking ? (() => { const Tree = [Sprout, TreeDeciduous, Trees][treeStage(elapsed)]; return <><Tree /> Foco · {focus.sites.length} sitio{focus.sites.length === 1 ? '' : 's'} {extVersion ? `bloqueado${focus.sites.length === 1 ? '' : 's'}` : 'sin bloquear: falta la extensión'}</> })() : <><Sprout /> {focus.on && focus.sites.length ? `Modo foco: ${focus.sites.length} sitio${focus.sites.length === 1 ? '' : 's'}` : 'Modo foco'}{focus.sites.length > 0 && !extVersion && <b className="focus-warn" title="No detecto la extensión: no se bloquea nada">!</b>}</>}
            </button>}
            {running && loot.bundle?.name && isHunting(draft.name, info.project) && <span className="bundle-note"><Headphones className="inline-icon" /> Ahora sí: {loot.bundle.url ? <a href={loot.bundle.url} target="_blank" rel="noreferrer">{loot.bundle.name}</a> : loot.bundle.name}</span>}
            {running && !active.target && elapsed >= BREAK_SECONDS && <span className="break-note">Llevás {fmtHours(elapsed)} seguidas: cortá 5 minutos, tomá agua y volvé.</span>}
            {running && active.target && <span>Cuenta regresiva de {fmtHours(active.target)}: al llegar a cero se registra sola</span>}
            {running && liveGold > 0 && <span>+US$ {fmtMoney(liveGold)} · {info.rate} USD/h</span>}
            {running && info.billing !== 'hora' && <span>{info.billing === 'interno' ? 'Personal: suma tiempo, no plata' : 'Se cobra por pagos: el tiempo te muestra cuánto rinde la hora'}</span>}
            {resourceLinks(info.project, info.client).map((l, i) => <LinkChip key={i} link={l} />)}
            {projectNotes.slice(0, 4).map((n) => <button key={n.id} className="link-chip wiki-chip" onClick={() => openNote(n.id)} title="Doc"><NotebookText /> {noteTitle(n)}</button>)}
            {!running && suggestedTags.length > 0 && <span className="tag-suggestions">{suggestedTags.map((t) => <button key={t} onClick={() => addTag(t)}>+ {t}</button>)}</span>}
          </div>

          {loaded && today && plannedToday && <MissionsCard quests={lootSummary.quests} oficio={oficioNow} level={level} swapped={!!loot.days?.[today]?.swapped} onSwap={swapMission} overtime={overtime} loot={loot} today={today} stalled={stalled} onProfileChecked={season.onProfileChecked} onBundle={season.onBundle} />}
          {today && <SprintPanel id={currentSprint} today={today} open={sprintNow.open} done={sprintNow.done} proposal={sprintProposal} projects={projects} running={running} onCommit={(ids) => { setPlan((cur) => commitSprint(cur, currentSprint, ids)); toast('Sprint armado', `${ids.length} tarea${ids.length === 1 ? '' : 's'} hasta la próxima revisión`) }} onRemove={(i) => upsertPlan(toggleSprint(i, currentSprint))} onStart={startPlanItem} onDone={donePlan} onReview={() => setReviewOpen(true)} />}
        </>} sprint={currentSprint} onToggleSprint={(i) => upsertPlan(toggleSprint(i, currentSprint))} tasks={tasks} backlog={backlog} routines={routines} setRoutines={setRoutines} onStartRoutine={startRoutine} onCreateProject={(p) => setProjects((cur) => [...cur, p])} projects={projects} clients={clients} onStartPlan={startPlanItem} onRemovePlan={removePlan} onUpdatePlan={upsertPlan} onDonePlan={donePlan} onSetPlanToday={setPlanToday} today={today} onDelete={deleteTask} onDeleteMany={deleteMany} onSetBillable={setBillable} onRepeat={repeatTask} onEdit={editTask} onToggleBillable={toggleBillable} onAddManual={openManual} />}
        {activeTab === 'Perfil' && loaded && today && <ProfileView name={userName} onName={setUserName} photo={settings.photo} onPhoto={(photo) => setSettings((cur) => { const { photo: _, ...rest } = cur; return photo ? { ...rest, photo } : rest })} level={level} daily={daily} season={season} chests={chests} picks={picks} days={days} weekly={weekly} summary={lootSummary} badges={badges} unlocked={unlocked} loot={loot} today={today} onBuy={buyProtectorNow} treats={treatActions} />}
        {activeTab === 'Noticias' && <NewsPanel page settings={settings} setSettings={setSettings} onSignal={(n) => { setSignals((cur) => [...cur, { id: uid(), date: today, kind: 'otro', title: n.title, url: n.url, note: n.feed }]); toast('Señal anotada en el radar', n.title) }} />}
        {activeTab === 'Estadísticas' && today && <>
          <StatsView distractions={distractions} extVersion={extVersion} tasks={tasks} payments={payments} projects={projects} clients={clients} goal={goal} setGoal={setGoal} today={today} />
          <section className="panel year-panel"><div className="panel-heading"><h3>Actividad del año</h3></div><ActivityGrid secsByDay={stats.secsByDay} today={today} liveSecs={elapsed} /></section>
        </>}
        {activeTab === 'Pagos' && today && <PaymentsView clients={clients} projects={projects} payments={payments} setPayments={setPaymentsMine} today={today} />}
        {activeTab === 'Contenido' && today && <ContentView ideas={ideas} setIdeas={setIdeas} wiki={wiki} onOpenNote={openNote} onNewScript={(title) => { const n = buildNote({ title, tags: ['guion'] }); setWiki((cur) => [n, ...cur]); openNote(n.id, true); return n.id }} today={today} />}
        {activeTab === 'Wiki' && <WikiView key={wikiFocus?.n ?? 0} focus={wikiFocus} notes={wiki} setNotes={setWiki} projects={projects} clients={clients} />}
        {activeTab === 'Plataformas' && <ClientsView wiki={wiki} onOpenNote={openNote} onNewNote={newNoteFor} health={health} settings={settings} setSettings={setSettings} onAddPlan={upsertPlan} contacts={contacts} signals={signals} setContacts={setContacts} setSignals={setSignals} radarAlerts={radarAlerts} onNewGuide={(tag, title) => { const n = buildNote({ title, tags: [tag] }); setWiki((cur) => [n, ...cur]); openNote(n.id, true) }} layoutRequest={clientsLayout} clients={clients} projects={projects} tasks={tasks} payments={payments} setClients={setClients} setProjects={setProjects} setTasks={setTasks} setPayments={setPaymentsMine} />}
      </div>
      </div>
      <BottomNav active={activeTab} onGo={(id) => { setActiveTab(id); if (id === 'Wiki') setWikiFocus(null); window.scrollTo(0, 0) }} />



      {manual && manualInfo && <div className="modal-backdrop" onClick={() => setManual(null)}><div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={() => setManual(null)} aria-label="Cerrar"><X /></button>
        <h2>{manual.id ? 'Editar tarea' : 'Cargar tiempo a mano'}</h2>
        {!manual.id && <p>Sumá una tarea que ya hiciste para no perder ese trabajo.</p>}
        <div className="form-grid">
          <div className="modal-fields two"><label>Tarea<input autoFocus placeholder="¿Qué hiciste?" value={manual.name} onChange={(e) => setManual({ ...manual, name: e.target.value })} /></label><label>Task ID<input className="mono" placeholder="Opcional" value={manual.ref} onChange={(e) => setManual({ ...manual, ref: e.target.value })} /></label></div>
          <div className="field"><span>Proyecto</span><ProjectPicker projects={projects} clients={clients} value={manual.projectId} onChange={(id) => setManual({ ...manual, projectId: id, billable: defaultBillable(id, projects, clients) })} onCreateProject={(p) => setProjects((cur) => [...cur, p])} /></div>
          <label>Etiquetas<input placeholder="diseño, reunión" value={manual.tags} onChange={(e) => setManual({ ...manual, tags: e.target.value })} /></label>
          <div className="modal-fields three"><label>Fecha<input type="date" value={manual.date} onChange={(e) => setManual({ ...manual, date: e.target.value })} /></label><label>Desde<input type="time" value={manual.from} onChange={(e) => setManual({ ...manual, from: e.target.value })} /></label><label>Hasta<input type="time" value={manual.to} onChange={(e) => setManual({ ...manual, to: e.target.value })} /></label></div>
          <label>Memo<AutoTextarea className="memo-text" rows={4} max={360} value={manual.note} onChange={(e) => setManual({ ...manual, note: e.target.value })} maxLength={20000} placeholder="Notas propias: qué hiciste, lo que quedó pendiente…" />{manual.note.trim() && !isMemoLink(manual.note) && <button type="button" className="text-button" onClick={() => {
            const memo = memoToWiki(manual.name, manual.note, manual.projectId, manual.date)
            setManual({ ...manual, note: memo })
            // Si la tarea ya estaba guardada, el memo cambia ya: así no queda el texto en dos lados aunque canceles.
            if (manual.id) setTasks((cur) => cur.map((t) => (t.id === manual.id ? { ...t, note: memo } : t)))
          }}><BookOpen /> Pasar a Docs</button>}</label>
          {canBill(manual.projectId, projects) ? <label className="check-line"><input type="checkbox" checked={manual.billable} onChange={(e) => setManual({ ...manual, billable: e.target.checked })} /> Facturable{manual.billable && (manualRate > 0 ? ` · ${manualRate} USD/h` : ' · sin tarifa por hora')}</label> : <small className="field-help">{manual.projectId ? 'Proyecto personal' : 'Sin proyecto = personal'}: suma tiempo, no se factura.</small>}
        </div>
        {manualError && <p className="form-error">{manualError}</p>}
        <div className="modal-actions">
          {manual.id && <button className="ghost-button danger-text" onClick={() => { const id = manual.id!; if (window.confirm('¿Borrar esta tarea?')) { setTasks((cur) => cur.filter((t) => t.id !== id)); setManual(null) } }}>Borrar</button>}
          <button className="ghost-button" onClick={() => setManual(null)}>Cancelar</button>
          <button className="primary-button" onClick={saveManual}><Check /> Guardar</button>
        </div>
      </div></div>}

      {goalEdit && today && <GoalPanel editOnly onClose={() => setGoalEdit(false)} goal={goal} setGoal={setGoal} tasks={tasks} payments={payments} today={today} hourRate={effectiveRate(projects, tasks, payments, today, 90)} />}
      {focusOpen && <FocusModal focus={focus} extVersion={extVersion} blocking={blocking} onSave={(f) => { setFocus(f); setFocusOpen(false) }} onClose={() => setFocusOpen(false)} />}

      {reviewOpen && <ReviewModal chests={chests} onOpenChest={season.onOpenChest} sprint={reviewSprint} due={reviewIsDue} next={nextSprint} constraint={constraint} steps={reviewSteps} levers={levers} reviewDay={settings.reviewDay} setReviewDay={(d) => setSettings({ ...settings, reviewDay: d })} onTodo={(text) => upsertPlan({ id: uid(), date: '', text, projectId: null, hours: 0, done: false, sprint: currentSprint })} onDone={donePlan} onGo={goFromReview} onClose={() => setReviewOpen(false)} onFinish={({ todos }) => { const gem = !loot.reviews.some((r) => weekStart(r) === weekStart(today)); setLastReview(today); setLoot((cur) => addReview(cur, today)); setReviewOpen(false)
        // Al cerrar el sprint (o si no había uno), el nuevo se arma solo: lo que ya metiste más lo que vence y lo más prioritario.
        const ids = nextSprint.map((i) => i.id)
        if (ids.length) setPlan((cur) => commitSprint(cur, currentSprint, ids))
        toast('Revisión del sprint lista', [todos ? `${todos} tarea${todos === 1 ? '' : 's'} al sprint` : '', ids.length ? `sprint con ${ids.length}` : 'Hasta la semana que viene', gem ? `+${GEM_RULES.review} gemas` : ''].filter(Boolean).join(' · ')) }} />}
      {syncOpen && <SyncModal cfg={sync.cfg} status={sync.status} message={sync.message} lastSync={sync.lastSync} onConnect={sync.connect} onDisconnect={sync.disconnect} onSyncNow={sync.syncNow} onClose={() => setSyncOpen(false)} data={data} lastBackup={lastBackup} onBackup={() => { markBackup(); setLastBackup(Date.now()) }} onRestore={(raw) => { const d = parseBackup(raw); if (typeof d === 'string') return d; applyData(d); markBackup(); setLastBackup(Date.now()); return '' }} />}

      <DropFx key={fxQueue[0]?.key} fx={fxQueue[0] ?? null} day={{ xp: oficioNow.todayXp, quests: lootSummary.quests.filter((q) => q.done).length, questsTotal: lootSummary.quests.length, weekDays: weekly.thisWeek, weekGoal: weekly.goal }} soundOn={soundOn} coinStyle={coinStyle} onDone={() => setFxQueue((q) => q.slice(1))} />
      <div className="confetti" aria-hidden="true">{pieces.map((p) => <span key={p.id} className={p.round ? 'round' : ''} style={{ width: p.s, height: p.round ? p.s : p.s * 0.45, animationDelay: `${p.d}s`, ['--x' as string]: `${p.x}px`, ['--y' as string]: `${p.y}px`, ['--r' as string]: `${p.r}deg` }} />)}</div>
      <div className="toast-stack" role="status" aria-live="polite">{toasts.map((t) => <div className="toast" key={t.id}><strong>{t.title}</strong><span>{t.text}</span></div>)}</div>
    </main>
  )
}

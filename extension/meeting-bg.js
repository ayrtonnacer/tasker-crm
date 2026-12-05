// Herramienta "Reunión" (parte del service worker; background.js la carga con importScripts).
// Estado en chrome.storage.local:
//   meeting          reunión en curso { id, tabId, title, projectId, startedAt, status, lines[], warn, error }
//   pendingMeetings  reuniones terminadas que todavía no confirmó la app (se reenvían hasta que la app avisa que las guardó)
//   lastMeeting      resumen de la última, para mostrarlo en el popup
// Las frases se guardan apenas llegan: si algo se corta, lo grabado hasta ahí no se pierde.
(() => {
  const OFFSCREEN = 'offscreen.html'
  const get = (keys) => chrome.storage.local.get(keys)
  const set = (obj) => chrome.storage.local.set(obj)

  // Escrituras en fila para que dos frases seguidas no se pisen.
  let queue = Promise.resolve()
  const update = (fn) => (queue = queue.then(async () => {
    const { meeting } = await get('meeting')
    if (!meeting) return null
    const next = fn(meeting) || meeting
    await set({ meeting: next })
    return next
  }).catch(() => null))

  async function offscreenOpen() {
    const ctx = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] })
    return ctx.length > 0
  }
  async function ensureOffscreen() {
    if (!(await offscreenOpen())) await chrome.offscreen.createDocument({ url: OFFSCREEN, reasons: ['USER_MEDIA'], justification: 'Escuchar el audio de la reunión para transcribirla' })
  }
  const closeOffscreen = async () => { if (await offscreenOpen()) await chrome.offscreen.closeDocument().catch(() => {}) }
  const toOffscreen = (msg) => chrome.runtime.sendMessage({ target: 'offscreen', ...msg }).catch(() => {})
  const toTab = (tabId, msg) => chrome.tabs.sendMessage(tabId, msg).catch(() => {})

  async function start({ streamId, tabId, title, projectId }) {
    const { meeting } = await get('meeting')
    if (meeting) return
    await set({ meeting: { id: `m${Date.now().toString(36)}`, tabId, title: String(title || '').slice(0, 140), projectId: projectId || null, startedAt: Date.now(), status: 'starting', lines: [], warn: '', error: '' }, lastMeeting: null })
    try {
      await ensureOffscreen()
      await toOffscreen({ type: 'start', streamId })
    } catch (e) { await update((m) => ({ ...m, status: 'error', error: `No pude iniciar la captura (${e.message}).` })) }
  }

  let stopTimer = null
  async function stop() {
    const m = await update((x) => (x.status === 'stopping' ? x : { ...x, status: 'stopping' }))
    if (!m) return
    // Si el documento de audio no contesta, se termina igual con lo que haya.
    clearTimeout(stopTimer)
    stopTimer = setTimeout(() => void finish(), 90000)
    if (await offscreenOpen()) await toOffscreen({ type: 'stop' })
    else await finish()
  }

  async function finish() {
    clearTimeout(stopTimer)
    await queue
    const { meeting: m, pendingMeetings = [] } = await get(['meeting', 'pendingMeetings'])
    if (!m) return
    const lines = m.lines
    const done = { id: m.id, title: m.title, projectId: m.projectId, startedAt: m.startedAt, endedAt: Date.now(), lines }
    await set({
      meeting: null,
      lastMeeting: { id: m.id, title: m.title, lines: lines.length, error: m.error || '' },
      ...(lines.length ? { pendingMeetings: [...pendingMeetings, done] } : {}),
    })
    void toTab(m.tabId, { type: 'meeting:status', status: 'ended' })
    await closeOffscreen()
    if (lines.length) void deliver()
  }

  /** Manda a la app las reuniones pendientes. La app las guarda una sola vez (por id) y avisa con 'meetingSaved'. */
  async function deliver() {
    const { pendingMeetings = [], appOrigin } = await get(['pendingMeetings', 'appOrigin'])
    if (!pendingMeetings.length || !appOrigin) return false
    const u = new URL(appOrigin)
    const tabs = (await chrome.tabs.query({ url: `${u.protocol}//${u.hostname}/*` })).filter((t) => t.url?.startsWith(appOrigin) && t.id !== undefined)
    for (const tab of tabs) {
      try {
        for (const meeting of pendingMeetings) await chrome.tabs.sendMessage(tab.id, { type: 'cmd', cmd: { type: 'meeting', meeting } })
        return true
      } catch { /* esa pestaña no tiene la extensión conectada: se prueba la siguiente */ }
    }
    return false
  }

  let lastTry = 0
  const deliverSoon = async () => {
    if (Date.now() - lastTry < 5000) return
    const { pendingMeetings = [] } = await get('pendingMeetings')
    if (!pendingMeetings.length) return
    lastTry = Date.now()
    void deliver()
  }

  chrome.runtime.onMessage.addListener((msg, sender, reply) => {
    if (!msg) return
    // Del popup
    if (msg.type === 'meeting:start') { void start(msg); reply?.({ ok: true }) }
    else if (msg.type === 'meeting:stop') void stop()
    else if (msg.type === 'meeting:deliver') { void deliver().then((ok) => reply?.({ ok })); return true }
    // Del documento de audio
    else if (msg.target === 'background') {
      if (msg.type === 'meeting:ready') {
        void update((m) => ({ ...m, status: 'listening' })).then((m) => m && toTab(m.tabId, { type: 'meeting:status', status: 'listening' }))
      } else if (msg.type === 'meeting:line' && msg.line) {
        const line = { t: Number(msg.line.t) || 0, en: String(msg.line.en || ''), es: String(msg.line.es || '') }
        void update((m) => ({ ...m, lines: [...m.lines, line], warn: '' })).then((m) => m && (line.en || line.es) && toTab(m.tabId, { type: 'meeting:caption', es: line.es, en: line.en }))
      } else if (msg.type === 'meeting:warn') void update((m) => ({ ...m, warn: String(msg.text || '') }))
      else if (msg.type === 'meeting:error') void update((m) => ({ ...m, status: 'error', error: String(msg.text || '') }))
      else if (msg.type === 'meeting:stopped') void finish()
    }
    // De la app (content.js)
    else if (msg.type === 'meetingSaved' && Array.isArray(msg.ids) && sender.tab) {
      void get('pendingMeetings').then(({ pendingMeetings = [] }) => set({ pendingMeetings: pendingMeetings.filter((m) => !msg.ids.includes(m.id)) }))
    } else if (msg.type === 'state' || msg.type === 'hello') void deliverSoon()
  })

  // Si se cierra la pestaña de la reunión, se termina sola y se guarda lo que haya.
  chrome.tabs.onRemoved.addListener(async (tabId) => {
    const { meeting } = await get('meeting')
    if (meeting?.tabId === tabId && meeting.status !== 'stopping') void stop()
  })

  // Si el navegador o la extensión se reiniciaron, el audio ya no se está escuchando: se cierra con lo que hubiera.
  const recover = async () => { if ((await get('meeting')).meeting) await finish() }
  chrome.runtime.onStartup.addListener(() => void recover())
  chrome.runtime.onInstalled.addListener(() => void recover())
})()

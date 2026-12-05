// Herramienta "Reunión" del popup. Usa lo de popup.js ($, app, projectSelect, fmtClock, wait, message, tick, root).
// Estado: chrome.storage.local → meeting (en curso), pendingMeetings, lastMeeting, groqKey.
const mform = { title: '', projectId: null, editKey: false }
let meetingWatch = false

/** Redibuja sola cuando entran frases nuevas, salvo que estés escribiendo. */
function watchMeeting() {
  if (meetingWatch) return
  meetingWatch = true
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || view !== 'meeting' || !(changes.meeting || changes.pendingMeetings || changes.lastMeeting)) return
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return
    void renderMeeting()
  })
}

async function renderMeeting() {
  clearInterval(tick)
  watchMeeting()
  const { meeting: m, groqKey, pendingMeetings = [], lastMeeting } = await chrome.storage.local.get(['meeting', 'groqKey', 'pendingMeetings', 'lastMeeting'])
  if (view !== 'meeting') return
  root.replaceChildren()

  if (m) {
    const clock = $('span', { className: 'mono' })
    const paint = () => { clock.textContent = fmtClock((Date.now() - m.startedAt) / 1000) }
    paint(); tick = setInterval(paint, 1000)
    const label = { starting: 'Iniciando…', listening: 'Escuchando', stopping: 'Terminando y traduciendo lo último…', error: 'Se detuvo' }[m.status] || ''
    root.append(
      $('div', { className: 'status' }, $('span', {}, m.status === 'listening' ? $('i', { className: 'rec' }) : '', label), clock),
      $('div', { className: 'muted', textContent: `${m.title || 'Reunión sin nombre'} · ${m.lines.length} frase${m.lines.length === 1 ? '' : 's'}` }),
    )
    if (m.error) root.append($('div', { className: 'err', textContent: m.error }))
    if (m.warn) root.append($('div', { className: 'warn', textContent: m.warn }))
    const last = m.lines.filter((l) => l.en || l.es).slice(-4)
    root.append(last.length
      ? $('div', { className: 'lines' }, last.map((l) => $('div', { className: 'line' }, $('div', { className: 'es', textContent: l.es || l.en }), l.es && l.en ? $('div', { className: 'en', textContent: l.en }) : '')))
      : $('div', { className: 'muted', textContent: m.status === 'listening' ? 'Esperando que alguien hable…' : '' }))
    if (m.status !== 'stopping') root.append($('div', { className: 'row' }, $('button', { className: m.status === 'error' ? 'primary' : 'primary stop', textContent: m.status === 'error' ? 'Guardar lo que hay en la wiki' : 'Terminar y guardar en la wiki', onclick: () => { void chrome.runtime.sendMessage({ type: 'meeting:stop' }) } })))
    return
  }

  // Sin reunión en curso
  if (!groqKey || mform.editKey) {
    const key = $('input', { type: 'password', className: 'mono', placeholder: 'gsk_…', autocomplete: 'off', value: mform.editKey ? groqKey || '' : '' })
    const save = async () => {
      const v = key.value.trim()
      if (!/^gsk_[\w-]{20,}$/.test(v)) { message = 'Esa no parece una API key de Groq (empieza con gsk_).'; return renderMeeting() }
      await chrome.storage.local.set({ groqKey: v }); mform.editKey = false; message = ''
      renderMeeting()
    }
    key.onkeydown = (e) => { if (e.key === 'Enter') void save() }
    root.append(
      $('div', { className: 'box' }, 'Transcribe y traduce con Groq (Whisper), que tiene un plan gratuito. Creá una cuenta, generá una API key y pegala acá. Queda guardada sólo en este navegador.'),
      $('button', { type: 'button', className: 'link', textContent: 'Conseguir la key en console.groq.com/keys ↗', onclick: () => chrome.tabs.create({ url: 'https://console.groq.com/keys' }) }),
      key,
      $('div', { className: 'row' }, $('button', { className: 'primary', textContent: 'Guardar key', onclick: save }), mform.editKey ? $('button', { className: 'ghost', textContent: 'Cancelar', onclick: () => { mform.editKey = false; void renderMeeting() } }) : ''),
    )
    if (message) root.append($('div', { className: 'err', textContent: message }))
    return
  }

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (view !== 'meeting') return
  if (!mform.title) mform.title = (tab?.title || '').slice(0, 100)
  const title = $('input', { placeholder: 'Nombre de la reunión', maxLength: 140, value: mform.title, oninput: () => { mform.title = title.value } })
  root.append(title)
  const s = app.state
  if (s?.projects?.length) {
    if (!s.projects.some((p) => p.id === mform.projectId)) mform.projectId = s.projects.some((p) => p.id === s.projectId) ? s.projectId : null
    root.append(projectSelect(s, mform.projectId, (id) => { mform.projectId = id || null }))
  }
  const go = $('button', { className: 'primary', textContent: '● Escuchar esta pestaña', onclick: async () => {
    if (!tab?.id || !/^https?:/.test(tab.url || '')) { message = 'Abrí la pestaña de la reunión (Meet, Zoom, Teams…) y volvé a tocar.'; return renderMeeting() }
    try {
      const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tab.id })
      message = ''
      await chrome.runtime.sendMessage({ type: 'meeting:start', streamId, tabId: tab.id, title: mform.title.trim(), projectId: mform.projectId })
      mform.title = ''
      await wait(300)
      void renderMeeting()
    } catch (e) { message = `Chrome no me dejó capturar esta pestaña (${e.message}).`; void renderMeeting() }
  } })
  root.append(
    $('div', { className: 'row' }, go),
    $('div', { className: 'muted', textContent: 'Escucha lo que suena en la pestaña (la voz de los demás participantes, no tu micrófono) y muestra subtítulos en español. Al terminar queda como nota en la wiki. Avisá en la reunión que la vas a transcribir.' }),
  )
  if (lastMeeting) root.append($('div', { className: lastMeeting.lines ? 'ok' : 'muted', textContent: lastMeeting.lines ? `“${lastMeeting.title || 'Reunión'}” terminó con ${lastMeeting.lines} frases.` : 'La última reunión terminó sin frases.' }))
  if (pendingMeetings.length) {
    root.append($('div', { className: 'box' }, `${pendingMeetings.length === 1 ? 'Hay 1 reunión' : `Hay ${pendingMeetings.length} reuniones`} esperando pasar a la wiki. Se envían solas cuando Tasker CRM está abierto y conectado.`),
      $('button', { className: 'ghost', textContent: 'Enviar ahora a la app', onclick: async () => { const r = await chrome.runtime.sendMessage({ type: 'meeting:deliver' }); message = r?.ok ? '' : 'No encuentro la app abierta: abrila y refrescala.'; void renderMeeting() } }))
  }
  if (message) root.append($('div', { className: 'err', textContent: message }))
  root.append($('button', { type: 'button', className: 'link', textContent: 'Cambiar API key de Groq', onclick: () => { mform.editKey = true; void renderMeeting() } }))
}

// Documento oculto que escucha la pestaña: toma su audio, lo corta en frases, las manda a Groq (Whisper) para
// transcribir, las traduce al español y le avisa al service worker (meeting-bg.js) de cada una.
import { SAMPLE_RATE, GroqError, cleanText, createSegmenter, transcribe, translate } from './meeting-core.js'

const send = (msg) => chrome.runtime.sendMessage({ target: 'background', ...msg }).catch(() => {})
let run = null

async function start(streamId) {
  const { groqKey: key } = await chrome.storage.local.get('groqKey')
  if (!key) return send({ type: 'meeting:error', text: 'Falta la API key de Groq.' })
  let stream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { mandatory: { chromeMediaSource: 'tab', chromeMediaSourceId: streamId } }, video: false })
  } catch (e) { return send({ type: 'meeting:error', text: `No pude capturar el audio de la pestaña (${e.message}).` }) }

  // Capturar una pestaña la silencia: se la devolvemos a tus parlantes con un <audio>.
  const player = new Audio()
  player.srcObject = stream
  void player.play().catch(() => {})

  const ctx = new AudioContext({ sampleRate: SAMPLE_RATE })
  await ctx.audioWorklet.addModule('pcm-worklet.js')
  const node = new AudioWorkletNode(ctx, 'pcm')
  const mute = ctx.createGain()
  mute.gain.value = 0 // el worklet necesita estar conectado para procesar, pero no suena dos veces
  ctx.createMediaStreamSource(stream).connect(node)
  node.connect(mute).connect(ctx.destination)

  const segmenter = createSegmenter()
  const recent = [] // frases anteriores en inglés: le dan contexto a Whisper y al traductor
  let queue = Promise.resolve()
  let fatal = false

  const handle = (seg) => {
    queue = queue.then(async () => {
      if (fatal) return
      try {
        const r = await transcribe(seg.samples, { key, prompt: recent.join(' ') })
        const en = cleanText(r.text, seg.duration, r.segments)
        if (!en) return
        let es = ''
        try { es = await translate(en, { key, context: recent }) } catch (e) {
          if (e instanceof GroqError && e.status === 401) throw e
          void send({ type: 'meeting:warn', text: 'No pude traducir una frase (queda en inglés).' })
        }
        recent.push(en)
        if (recent.length > 3) recent.shift()
        void send({ type: 'meeting:line', line: { t: seg.start, en, es } })
      } catch (e) {
        if (e instanceof GroqError && e.status === 401) { fatal = true; return send({ type: 'meeting:error', text: 'La API key de Groq no sirve. Revisala en la pestaña Reunión.' }) }
        const limit = e instanceof GroqError && e.status === 429
        void send({ type: 'meeting:warn', text: limit ? 'Llegaste al límite gratuito de Groq: se saltaron frases. Probá en unos minutos.' : `No pude transcribir una frase (${e.message}).` })
        void send({ type: 'meeting:line', line: { t: seg.start, en: '', es: limit ? '[frase sin transcribir: límite de uso de Groq]' : '[frase sin transcribir: error de conexión]' } })
      }
    })
  }
  node.port.onmessage = (e) => segmenter.push(e.data).forEach(handle)

  run = {
    async stop() {
      node.port.onmessage = null
      segmenter.flush().forEach(handle)
      await queue
      stream.getTracks().forEach((t) => t.stop())
      player.pause(); player.srcObject = null
      await ctx.close().catch(() => {})
    },
  }
  void send({ type: 'meeting:ready' })
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.target !== 'offscreen') return
  if (msg.type === 'start') void start(msg.streamId)
  else if (msg.type === 'stop') void (run ? run.stop() : Promise.resolve()).finally(() => { run = null; void send({ type: 'meeting:stopped' }) })
})

// Núcleo de "Reunión": funciones puras (sin chrome.*) para poder probarlas con vitest.
// Lo usa offscreen.js (módulo). Los tests están en lib/__tests__/meeting-core.test.ts.

export const SAMPLE_RATE = 16000
export const MODELS = {
  transcribe: 'whisper-large-v3-turbo',
  // Se prueban en orden: si el primero agota su cupo gratuito, se sigue con el siguiente.
  translate: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'],
}

const rms = (a) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * a[i]; return Math.sqrt(s / (a.length || 1)) }

/**
 * Corta el audio en frases: abre un segmento cuando hay voz y lo cierra tras una pausa
 * (o al llegar al máximo). Estima el ruido de fondo para no tomarlo por voz.
 * push() recibe Float32Array a 16 kHz y devuelve los segmentos terminados: { start (s), duration (s), samples }.
 */
export function createSegmenter({ sampleRate = SAMPLE_RATE, frameMs = 30, silenceMs = 650, minSpeechMs = 400, maxMs = 12000, prerollMs = 200, threshold } = {}) {
  const frameLen = Math.round((sampleRate * frameMs) / 1000)
  const prerollFrames = Math.ceil(prerollMs / frameMs)
  let carry = new Float32Array(0)
  let consumed = 0 // muestras ya procesadas
  let floor = 0 // nivel de ruido de fondo
  let inSpeech = false
  let frames = []
  let preroll = []
  let speechFrames = 0
  let silentRun = 0
  let startSample = 0
  const out = []

  function close() {
    if (speechFrames * frameMs >= minSpeechMs) {
      const samples = new Float32Array(frames.length * frameLen)
      frames.forEach((f, i) => samples.set(f, i * frameLen))
      out.push({ start: startSample / sampleRate, duration: samples.length / sampleRate, samples })
    }
    inSpeech = false; frames = []; preroll = []; speechFrames = 0; silentRun = 0
  }

  function frame(fr) {
    const level = rms(fr)
    const voiced = level > (threshold ?? Math.max(0.01, floor * 3))
    if (!inSpeech) {
      if (!voiced) {
        floor = floor === 0 ? level : floor * 0.98 + level * 0.02
        preroll.push(fr)
        if (preroll.length > prerollFrames) preroll.shift()
        consumed += frameLen
        return
      }
      inSpeech = true
      startSample = consumed - preroll.length * frameLen
      frames = preroll; preroll = []
      speechFrames = 0; silentRun = 0
    }
    frames.push(fr)
    consumed += frameLen
    if (voiced) { speechFrames++; silentRun = 0 } else silentRun++
    if (silentRun * frameMs >= silenceMs || frames.length * frameMs >= maxMs) close()
  }

  return {
    push(chunk) {
      const all = new Float32Array(carry.length + chunk.length)
      all.set(carry); all.set(chunk, carry.length)
      let i = 0
      for (; i + frameLen <= all.length; i += frameLen) frame(all.slice(i, i + frameLen))
      carry = all.slice(i)
      return out.splice(0)
    },
    /** Cierra lo que haya quedado abierto (al terminar la reunión). */
    flush() {
      if (inSpeech) close()
      carry = new Float32Array(0)
      return out.splice(0)
    },
  }
}

/** Float32 mono → WAV de 16 bits (lo que acepta la API de Whisper). */
export function encodeWav(samples, sampleRate = SAMPLE_RATE) {
  const buf = new ArrayBuffer(44 + samples.length * 2)
  const v = new DataView(buf)
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)) }
  str(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); str(8, 'WAVE'); str(12, 'fmt ')
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true)
  v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true)
  str(36, 'data'); v.setUint32(40, samples.length * 2, true)
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true)
  }
  return buf
}

// Whisper "inventa" texto cuando le llega ruido o silencio: se descarta lo que es claramente eso.
const FILLER = /^(thanks? for watching[.!]*|thank you( very much)?[.!]*|you|bye[.!]*|\.+|♪+|music|subtitles by .*|please subscribe.*)$/i

/**
 * Texto limpio de la frase, o '' si parece una alucinación.
 * segments: los de verbose_json (no_speech_prob, avg_logprob), si los hay.
 */
export function cleanText(text, duration = 0, segments = []) {
  let t = String(text || '').replace(/\s+/g, ' ').trim()
  t = t.replace(/^[\[(][^\])]*[\])]$/, '') // "[BLANK_AUDIO]", "(music)"
  if (!t) return ''
  if (segments.length && segments.every((s) => s.no_speech_prob > 0.6 && s.avg_logprob < -1)) return ''
  if (FILLER.test(t) && duration < 2) return ''
  // Repeticiones locas ("so so so so so so …") típicas de las alucinaciones.
  const words = t.toLowerCase().split(/\s+/)
  if (words.length >= 8 && new Set(words).size <= 2) return ''
  return t
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export class GroqError extends Error {
  constructor(message, status, retryAfter = 0) { super(message); this.status = status; this.retryAfter = retryAfter }
}

async function groq(path, key, init, fetchFn) {
  const res = await fetchFn(`https://api.groq.com/openai/v1/${path}`, { ...init, headers: { ...init.headers, Authorization: `Bearer ${key}` } })
  if (res.ok) return res.json()
  let detail = ''
  try { detail = (await res.json())?.error?.message || '' } catch { /* sin detalle */ }
  throw new GroqError(detail || `Groq respondió ${res.status}`, res.status, Number(res.headers.get('retry-after')) || 0)
}

/** Audio (Float32 a 16 kHz) → { text, segments }. Un reintento si Groq pide esperar un poco. */
export async function transcribe(samples, { key, prompt = '', language = 'en', fetchFn = fetch } = {}) {
  const run = () => {
    const form = new FormData()
    form.append('file', new Blob([encodeWav(samples)], { type: 'audio/wav' }), 'audio.wav')
    form.append('model', MODELS.transcribe)
    form.append('language', language)
    form.append('response_format', 'verbose_json')
    form.append('temperature', '0')
    if (prompt) form.append('prompt', prompt.slice(-200))
    return groq('audio/transcriptions', key, { method: 'POST', body: form }, fetchFn)
  }
  try { return await run() } catch (e) {
    if (e instanceof GroqError && e.status === 429 && e.retryAfter > 0 && e.retryAfter <= 20) { await sleep(e.retryAfter * 1000); return run() }
    throw e
  }
}

/** Inglés → español rioplatense. `context` son las frases anteriores (sólo para entender, no se traducen). */
export async function translate(text, { key, context = [], fetchFn = fetch } = {}) {
  const system = 'Sos un traductor profesional de reuniones de trabajo. Traducí del inglés al español rioplatense natural (voseo, sin regionalismos raros). Mantené nombres propios, siglas y términos técnicos como se dicen en la reunión. Respondé SÓLO con la traducción, sin comillas ni explicaciones.'
  const user = (context.length ? `Contexto (no lo traduzcas):\n${context.slice(-3).join('\n')}\n\n` : '') + `Traducí esto:\n${text}`
  let last
  for (const model of MODELS.translate) {
    try {
      const r = await groq('chat/completions', key, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, temperature: 0.2, max_tokens: 800, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
      }, fetchFn)
      return (r.choices?.[0]?.message?.content || '').trim()
    } catch (e) {
      last = e
      if (!(e instanceof GroqError) || ![429, 404, 400].includes(e.status)) throw e // sólo se prueba el modelo siguiente si éste no está disponible o agotó su cupo
    }
  }
  throw last
}

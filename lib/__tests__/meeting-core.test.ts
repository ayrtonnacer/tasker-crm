// @ts-nocheck — el módulo es JavaScript plano de la extensión
import { describe, expect, it, vi } from 'vitest'
import { GroqError, SAMPLE_RATE, cleanText, createSegmenter, encodeWav, transcribe, translate } from '../../extension/meeting-core.js'

const tone = (sec: number, amp = 0.3) => Float32Array.from({ length: Math.round(sec * SAMPLE_RATE) }, (_, i) => amp * Math.sin((i / SAMPLE_RATE) * 2 * Math.PI * 220))
const silence = (sec: number) => new Float32Array(Math.round(sec * SAMPLE_RATE))
const cat = (...parts: Float32Array[]) => { const o = new Float32Array(parts.reduce((n, p) => n + p.length, 0)); let i = 0; parts.forEach((p) => { o.set(p, i); i += p.length }); return o }

describe('createSegmenter', () => {
  it('corta una frase por cada pausa y marca cuándo empezó', () => {
    const seg = createSegmenter()
    const out = seg.push(cat(silence(1), tone(2), silence(1), tone(1.5), silence(1)))
    expect(out).toHaveLength(2)
    expect(out[0].start).toBeCloseTo(0.8, 1) // 1 s de silencio menos 0,2 s de colchón
    expect(out[0].duration).toBeGreaterThan(2)
    expect(out[1].start).toBeGreaterThan(3.5)
  })
  it('ignora el silencio y los ruidos cortitos', () => {
    const seg = createSegmenter()
    expect(seg.push(cat(silence(3), tone(0.1), silence(2)))).toHaveLength(0)
    expect(seg.flush()).toHaveLength(0)
  })
  it('corta en el máximo aunque nadie haga pausa', () => {
    const seg = createSegmenter({ maxMs: 5000 })
    const out = seg.push(tone(12))
    expect(out.length).toBeGreaterThanOrEqual(2)
    out.forEach((s) => expect(s.duration).toBeLessThanOrEqual(5.1))
  })
  it('da igual cómo llegue el audio (por trocitos)', () => {
    const audio = cat(silence(1), tone(2), silence(1))
    const whole = createSegmenter().push(audio)
    const seg = createSegmenter()
    const pieces = []
    for (let i = 0; i < audio.length; i += 1000) pieces.push(...seg.push(audio.slice(i, i + 1000)))
    expect(pieces).toHaveLength(whole.length)
    expect(pieces[0].samples.length).toBe(whole[0].samples.length)
  })
  it('flush cierra la frase que quedó abierta', () => {
    const seg = createSegmenter()
    expect(seg.push(cat(silence(0.5), tone(2)))).toHaveLength(0)
    expect(seg.flush()).toHaveLength(1)
  })
  it('no toma por voz un ruido de fondo parejo y bajo', () => {
    const seg = createSegmenter()
    expect(seg.push(cat(tone(3, 0.004)))).toHaveLength(0)
  })
})

describe('encodeWav', () => {
  it('arma un WAV de 16 bits mono a 16 kHz', () => {
    const wav = new DataView(encodeWav(Float32Array.from([0, 1, -1]), 16000))
    expect(String.fromCharCode(wav.getUint8(0), wav.getUint8(1), wav.getUint8(2), wav.getUint8(3))).toBe('RIFF')
    expect(wav.byteLength).toBe(44 + 6)
    expect(wav.getUint32(24, true)).toBe(16000)
    expect(wav.getInt16(46, true)).toBe(32767)
    expect(wav.getInt16(48, true)).toBe(-32768)
  })
})

describe('cleanText', () => {
  it('descarta lo que inventa Whisper con ruido', () => {
    expect(cleanText('[BLANK_AUDIO]', 3)).toBe('')
    expect(cleanText('(music)', 3)).toBe('')
    expect(cleanText('Thank you.', 1)).toBe('')
    expect(cleanText('so so so so so so so so so', 5)).toBe('')
    expect(cleanText('anything', 4, [{ no_speech_prob: 0.9, avg_logprob: -1.5 }])).toBe('')
  })
  it('conserva lo real, aunque sea un "thank you" en una frase larga', () => {
    expect(cleanText('  Thank   you, that is all for today. ', 6)).toBe('Thank you, that is all for today.')
    expect(cleanText('Thank you.', 3)).toBe('Thank you.')
    expect(cleanText('Okay.', 1, [{ no_speech_prob: 0.1, avg_logprob: -0.2 }])).toBe('Okay.')
  })
})

const ok = (body: unknown) => ({ ok: true, json: async () => body })
const fail = (status: number, retry = '0') => ({ ok: false, status, headers: { get: () => retry }, json: async () => ({ error: { message: `error ${status}` } }) })

describe('Groq', () => {
  it('transcribe manda el audio con la clave y devuelve el texto', async () => {
    const fetchFn = vi.fn().mockResolvedValue(ok({ text: 'Hello', segments: [] }))
    const r = await transcribe(tone(1), { key: 'gsk_x', fetchFn })
    expect(r.text).toBe('Hello')
    const [url, init] = fetchFn.mock.calls[0]
    expect(url).toBe('https://api.groq.com/openai/v1/audio/transcriptions')
    expect(init.headers.Authorization).toBe('Bearer gsk_x')
    expect(init.body.get('language')).toBe('en')
  })
  it('clave inválida: error con el estado', async () => {
    const fetchFn = vi.fn().mockResolvedValue(fail(401))
    await expect(transcribe(tone(1), { key: 'mala', fetchFn })).rejects.toMatchObject({ status: 401 })
  })
  it('429 con espera corta: reintenta una vez', async () => {
    vi.useFakeTimers()
    const fetchFn = vi.fn().mockResolvedValueOnce(fail(429, '2')).mockResolvedValueOnce(ok({ text: 'Hi' }))
    const p = transcribe(tone(1), { key: 'k', fetchFn })
    await vi.advanceTimersByTimeAsync(2100)
    expect((await p).text).toBe('Hi')
    expect(fetchFn).toHaveBeenCalledTimes(2)
    vi.useRealTimers()
  })
  it('traduce y, si el primer modelo agotó su cupo, usa el siguiente', async () => {
    const fetchFn = vi.fn().mockResolvedValueOnce(fail(429)).mockResolvedValueOnce(ok({ choices: [{ message: { content: ' Hola ' } }] }))
    expect(await translate('Hello', { key: 'k', context: ['a', 'b'], fetchFn })).toBe('Hola')
    expect(JSON.parse(fetchFn.mock.calls[0][1].body).model).toBe('llama-3.3-70b-versatile')
    expect(JSON.parse(fetchFn.mock.calls[1][1].body).model).toBe('llama-3.1-8b-instant')
  })
  it('traducir con clave mala no prueba otro modelo', async () => {
    const fetchFn = vi.fn().mockResolvedValue(fail(401))
    await expect(translate('Hello', { key: 'k', fetchFn })).rejects.toBeInstanceOf(GroqError)
    expect(fetchFn).toHaveBeenCalledTimes(1)
  })
})

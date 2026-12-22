// Sonido de refuerzo al terminar una tarea. Se sintetiza con Web Audio: no hay archivos que bajar.

/** Notas del campanazo: un arpegio de do mayor que sube, como al subir de nivel. */
export const CHIME = [
  { hz: 523.25, at: 0, len: 0.22 },
  { hz: 659.25, at: 0.09, len: 0.22 },
  { hz: 783.99, at: 0.18, len: 0.22 },
  { hz: 1046.5, at: 0.3, len: 0.7 },
]

let ctx: AudioContext | null = null

function audio() {
  if (typeof window === 'undefined') return null
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return null
  ctx ??= new AC()
  return ctx
}

/** El navegador sólo deja sonar después de un gesto del usuario: se llama en el primer clic o tecla. */
export function unlockAudio() {
  const c = audio()
  if (c && c.state === 'suspended') void c.resume()
}

export function playChime(volume = 0.16) {
  const c = audio()
  if (!c) return
  if (c.state === 'suspended') void c.resume()
  const t0 = c.currentTime + 0.02
  for (const n of CHIME) {
    // Una senoidal con un armónico suave encima suena a campanita y no a pitido.
    for (const [mult, gain] of [[1, 1], [2, 0.25]] as const) {
      const osc = c.createOscillator()
      const amp = c.createGain()
      osc.type = 'sine'
      osc.frequency.value = n.hz * mult
      const start = t0 + n.at
      amp.gain.setValueAtTime(0.0001, start)
      amp.gain.exponentialRampToValueAtTime(volume * gain, start + 0.015)
      amp.gain.exponentialRampToValueAtTime(0.0001, start + n.len)
      osc.connect(amp).connect(c.destination)
      osc.start(start)
      osc.stop(start + n.len + 0.05)
    }
  }
}

// ---- sonidos del botín ----
// Todos sintetizados: un "ping" corto de moneda, un golpe y un destello para el cofre.

type Wave = OscillatorType

function tone(c: AudioContext, t0: number, hz: number, len: number, volume: number, type: Wave = 'sine', slideTo?: number) {
  const osc = c.createOscillator()
  const amp = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(hz, t0)
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + len)
  amp.gain.setValueAtTime(0.0001, t0)
  amp.gain.exponentialRampToValueAtTime(volume, t0 + 0.008)
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + len)
  osc.connect(amp).connect(c.destination)
  osc.start(t0)
  osc.stop(t0 + len + 0.03)
}

/** Tick suave y ascendente mientras gira la moneda "?": la anticipación antes de saber si hay premio. */
export function playTease(volume = 0.07) {
  const c = audio()
  if (!c) return
  if (c.state === 'suspended') void c.resume()
  const t = c.currentTime + 0.01
  ;[0, 0.14, 0.28, 0.42].forEach((at, i) => tone(c, t + at, 440 * 2 ** (i / 6), 0.07, volume, 'triangle'))
}

/** Arrancaste el timer: dos notas cortas que suben. Empezar es lo más difícil, así que también suena. */
export function playStart(volume = 0.1) {
  const c = audio()
  if (!c) return
  if (c.state === 'suspended') void c.resume()
  const t = c.currentTime + 0.01
  tone(c, t, 523.25, 0.1, volume, 'triangle')
  tone(c, t + 0.09, 783.99, 0.2, volume, 'triangle')
}

/** Monedas que caen: un "ka-ching" repetido, más largo cuanto mejor el premio. `count` es la cantidad de ping. */
export function playCoins(count: number, volume = 0.13) {
  const c = audio()
  if (!c) return
  if (c.state === 'suspended') void c.resume()
  const t = c.currentTime + 0.02
  for (let i = 0; i < count; i++) {
    const at = i * 0.075 + Math.random() * 0.02
    const jitter = 1 + (Math.random() - 0.5) * 0.08
    tone(c, t + at, 987.77 * jitter, 0.07, volume, 'square')
    tone(c, t + at + 0.06, 1318.51 * jitter, 0.22, volume * 0.9, 'square')
    tone(c, t + at + 0.06, 2637 * jitter, 0.15, volume * 0.25, 'sine')
  }
}

/** Aparece un cofre: golpe grave y un destello arriba. */
export function playChestFound(volume = 0.16) {
  const c = audio()
  if (!c) return
  if (c.state === 'suspended') void c.resume()
  const t = c.currentTime + 0.02
  tone(c, t, 180, 0.22, volume * 1.4, 'triangle', 70)
  ;[1046.5, 1318.51, 1568, 2093].forEach((hz, i) => tone(c, t + 0.16 + i * 0.07, hz, 0.3, volume * 0.6, 'sine'))
}

/** Se abre el cofre: crujido y arpegio; `rarity` (0 a 4) lo hace más largo y agudo. */
export function playChestOpen(rarity: number, volume = 0.15) {
  const c = audio()
  if (!c) return
  if (c.state === 'suspended') void c.resume()
  const t = c.currentTime + 0.02
  tone(c, t, 140, 0.18, volume, 'sawtooth', 90)
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1568, 2093].slice(0, 3 + rarity * 1)
  notes.forEach((hz, i) => tone(c, t + 0.2 + i * 0.08, hz, 0.4, volume * 0.6, 'triangle'))
  playCoins(2 + rarity * 2, volume * 0.8)
}

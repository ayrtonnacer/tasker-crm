// Pasa el audio de la reunión a offscreen.js en bloques de 2048 muestras mono (mezcla los canales).
class Pcm extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(2048); this.n = 0 }
  process(inputs) {
    const ch = inputs[0]
    if (!ch || !ch.length) return true
    for (let i = 0; i < ch[0].length; i++) {
      let s = 0
      for (let c = 0; c < ch.length; c++) s += ch[c][i]
      this.buf[this.n++] = s / ch.length
      if (this.n === this.buf.length) { this.port.postMessage(this.buf.slice()); this.n = 0 }
    }
    return true
  }
}
registerProcessor('pcm', Pcm)

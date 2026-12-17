'use client'

import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import { Sprite } from '@/components/tracker/sprite'
import { fmtHours } from '@/lib/game'
import { playCoins } from '@/lib/sound'

/** Lo que se festeja al terminar una tarea. `coins` = dólares cobrados (enteros): sin cobro es 0 y no hay monedas. */
export type Fx = { key: number; coins: number; name: string; seconds: number }

/** Cuenta de 0 a `to` en ~0,8 s, para que las monedas "caigan" una por una. */
function useCountUp(to: number, active: boolean) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!active) return
    setN(0)
    if (to <= 0) return
    const t0 = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0 - 350) / 800)
      setN(Math.round(Math.max(0, k) * to))
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [to, active])
  return n
}

/** Refuerzo positivo al terminar una tarea: tarjeta al centro con la moneda girando, monedas que saltan y el total que sube. */
export function DropFx({ fx, soundOn, onDone }: { fx: Fx | null; soundOn: boolean; onDone: () => void }) {
  const shown = useCountUp(fx?.coins ?? 0, !!fx)
  useEffect(() => {
    if (!fx) return
    if (soundOn && fx.coins > 0) window.setTimeout(() => playCoins(Math.min(6, 2 + Math.ceil(fx.coins / 10))), 350)
    const end = window.setTimeout(onDone, 3000)
    return () => window.clearTimeout(end)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fx?.key])

  if (!fx) return null
  const n = fx.coins > 0 ? Math.min(14, Math.max(5, Math.round(fx.coins / 2))) : 0
  return (
    <div className="drop-fx" aria-live="polite" key={fx.key}>
      <div className="task-done">
        <div className="task-done-hero">
          <span className="task-done-glow" />
          {fx.coins > 0
            ? <Sprite name="coin-oro" play scale={9} duration={0.7} className="task-done-coin" />
            : <span className="task-done-check"><Check /></span>}
          {Array.from({ length: n }, (_, i) => {
            const a = (Math.PI * 2 * i) / n + (i % 2) * 0.3
            const dist = 80 + (i % 4) * 24
            return <span key={i} className="task-done-spark" style={{ ['--x' as string]: `${Math.cos(a) * dist}px`, ['--y' as string]: `${Math.sin(a) * dist}px`, animationDelay: `${0.25 + i * 0.035}s` }}><Sprite name="coin-oro" play scale={3} duration={0.5} /></span>
          })}
        </div>
        <strong>¡Tarea completa!</strong>
        <span className="task-done-name">{fx.name || 'Tarea'} · {fmtHours(fx.seconds)}</span>
        {fx.coins > 0
          ? <span className="task-done-coins"><Sprite name="bag-dolar" scale={2} /> +{shown} {shown === 1 ? 'moneda' : 'monedas'}</span>
          : <span className="task-done-coins task-done-plain">Sumaste a tu racha de hoy</span>}
      </div>
    </div>
  )
}

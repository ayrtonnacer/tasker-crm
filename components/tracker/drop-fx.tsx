'use client'

import { useEffect } from 'react'
import { Sprite } from '@/components/tracker/sprite'
import { playCoins } from '@/lib/sound'

/** Las monedas de la tarea que acabás de registrar: coinciden con los dólares cobrados. Sin azar. */
export type Fx = { key: number; coins: number }

export function DropFx({ fx, soundOn, onDone }: { fx: Fx | null; soundOn: boolean; onDone: () => void }) {
  useEffect(() => {
    if (!fx) return
    if (soundOn) playCoins(Math.min(6, 1 + Math.ceil(fx.coins / 10)))
    const end = window.setTimeout(onDone, 2200)
    return () => window.clearTimeout(end)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fx?.key])

  if (!fx || fx.coins < 1) return null
  const n = Math.min(12, Math.max(3, Math.round(fx.coins / 3)))
  return (
    <div className="drop-fx" aria-live="polite">
      <div className="drop-reveal">
        <div className="drop-coins">
          {Array.from({ length: n }, (_, i) => {
            const a = (Math.PI * 2 * i) / n + (i % 2) * 0.3
            const dist = 50 + (i % 4) * 22
            return <span key={i} style={{ ['--x' as string]: `${Math.cos(a) * dist}px`, ['--y' as string]: `${Math.sin(a) * dist - 50}px`, animationDelay: `${i * 0.03}s` }}><Sprite name="coin-oro" play scale={3} duration={0.5} /></span>
          })}
        </div>
        <strong>+{fx.coins} {fx.coins === 1 ? 'moneda' : 'monedas'}</strong>
        <span>US$ {fx.coins} ganados</span>
      </div>
    </div>
  )
}

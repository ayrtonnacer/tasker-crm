'use client'

import { useEffect, useRef, useState } from 'react'
import { Flame } from 'lucide-react'
import { Sprite } from '@/components/tracker/sprite'
import type { Wallet } from '@/lib/loot'
import type { WeekDay } from '@/lib/streakweek'

/** liveGold: los dólares que va ganando la tarea en curso (todavía no registrada). */
type Props = { streak: number; lit: boolean; best: number; week: WeekDay[]; wallet: Wallet; liveGold?: number; onOpen: () => void }

/** Barra de arriba, simple como Brilliant: sólo la racha y la plata ganada (1 moneda = 1 dólar). La racha abre un resumen de la semana. */
export function GameHud({ streak, lit, best, week, wallet, liveGold = 0, onOpen }: Props) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', close); document.addEventListener('keydown', close)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close) }
  }, [open])
  const coins = Math.floor(wallet.dollars + liveGold + 1e-9)
  // La moneda gira un par de segundos cuando suma, y mientras tenés el mouse encima: el resto del tiempo queda quieta.
  const [spin, setSpin] = useState(false)
  const [hover, setHover] = useState(false)
  const last = useRef(coins)
  useEffect(() => {
    if (coins <= last.current) { last.current = coins; return }
    last.current = coins
    setSpin(true)
    const t = window.setTimeout(() => setSpin(false), 2000)
    return () => window.clearTimeout(t)
  }, [coins])
  const activeDays = week.filter((d) => d.active).length
  return (
    <div className="game-hud" ref={ref}>
      <button className={`hud-pill hud-streak ${lit ? 'lit' : ''}`} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={`Racha: ${streak} ${streak === 1 ? 'día' : 'días'}`} title="Tu semana"><Flame /> <b>{streak}</b></button>
      <button className="hud-pill" onClick={onOpen} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} title="Monedas: 1 moneda = 1 dólar ganado"><Sprite name="coin-oro" scale={2} play={spin || hover} duration={0.7} /> <b>{coins.toLocaleString('es-AR')}</b></button>
      {open && (
        <div className="streak-pop" role="dialog" aria-label="Tu racha">
          <div className="streak-pop-head"><span className={`streak-big ${lit ? 'lit' : ''}`}><Flame /> <b>{streak}</b></span><small>{streak === 0 ? 'Registrá una tarea y arrancás la racha.' : lit ? '¡Hoy ya sumaste!' : 'Registrá algo hoy para seguir.'}</small></div>
          <div className="streak-week">
            {week.map((d) => <span key={d.key} className={`${d.active ? 'on' : ''} ${d.isToday ? 'today' : ''} ${d.future ? 'future' : ''}`}><i><Flame /></i>{d.letter}</span>)}
          </div>
          <div className="streak-facts"><span><b>{activeDays}/7</b>días esta semana</span><span><b>{best}</b>racha máxima</span></div>
        </div>
      )}
    </div>
  )
}

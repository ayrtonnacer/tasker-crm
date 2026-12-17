'use client'

import { useEffect, useRef, useState } from 'react'
import { Flame } from 'lucide-react'
import { Sprite } from '@/components/tracker/sprite'
import { MAX_HEARTS, type Wallet } from '@/lib/loot'
import type { WeekDay } from '@/lib/streakweek'

/** liveCoins: las que va ganando la tarea en curso (todavía no registrada). */
type Props = { streak: number; lit: boolean; best: number; week: WeekDay[]; wallet: Wallet; liveCoins?: number; onOpen: () => void }

/** Barra de arriba, estilo Brilliant: píldoras con racha, gemas, vidas y monedas. La racha abre un resumen de la semana. */
export function GameHud({ streak, lit, best, week, wallet, liveCoins = 0, onOpen }: Props) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', close); document.addEventListener('keydown', close)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close) }
  }, [open])
  const activeDays = week.filter((d) => d.active).length
  return (
    <div className="game-hud" ref={ref}>
      <button className={`hud-pill hud-streak ${lit ? 'lit' : ''}`} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={`Racha: ${streak} ${streak === 1 ? 'día' : 'días'}`} title="Tu semana"><Flame /> <b>{streak}</b></button>
      <button className="hud-pill" onClick={onOpen} title={`${wallet.gems} ${wallet.gems === 1 ? 'gema' : 'gemas'}: cada una protege tu racha un día sin registrar`}><Sprite name="gem-azul" scale={2} /> <b>{wallet.gems}</b></button>
      <button className="hud-pill" onClick={onOpen} title={`${wallet.hearts} de ${MAX_HEARTS} vidas: cada día sin registrar perdés una; sin vidas no caen cofres`}><Sprite name="heart" scale={2} className={wallet.hearts ? '' : 'heart-empty'} /> <b>{wallet.hearts}</b></button>
      <button className="hud-pill" onClick={onOpen} title="Monedas: 1 por dólar ganado, más los premios"><Sprite name="coin-oro" scale={2} /> <b>{(wallet.coins + liveCoins).toLocaleString('es-AR')}</b></button>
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

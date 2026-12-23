'use client'

import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
import { BadgeGlyph, BagIcon, ChestIcon, CoinIcon, FlameIcon, GemIcon } from '@/components/tracker/game-icons'
import type { BadgeIcon } from '@/lib/badges'
import { fmtHours, fmtMoney } from '@/lib/game'
import { playCoins, type CoinStyle } from '@/lib/sound'

/** Lo que se festeja. Al terminar una tarea: `coins` = 0 y `pending` = lo estimado (por cobrar). Al cobrar: `coins` = dólares cobrados y `title`. Un logro nuevo: `gems` y `badge` (su ícono). */
export type Fx = { key: number; coins: number; name: string; seconds: number; pending?: number; title?: string; gems?: number; badge?: BadgeIcon; chest?: boolean; /** XP de hoy antes de esta tarea: para mostrar cuánto sumó. */ xpBefore?: number }
/** Cómo queda el día después de la tarea. */
export type FxDay = { xp: number; quests: number; questsTotal: number; weekDays: number; weekGoal: number }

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
export function DropFx({ fx, day, soundOn, coinStyle, onDone }: { fx: Fx | null; day: FxDay; soundOn: boolean; coinStyle: CoinStyle; onDone: () => void }) {
  const shown = useCountUp(fx?.coins ?? 0, !!fx)
  useEffect(() => {
    if (!fx) return
    if (soundOn && fx.coins > 0) window.setTimeout(() => playCoins(Math.min(6, 2 + Math.ceil(fx.coins / 10)), 0.13, coinStyle), 350)
    const end = window.setTimeout(onDone, fx.xpBefore === undefined ? 3000 : 4200)
    return () => window.clearTimeout(end)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fx?.key])

  if (!fx) return null
  const gems = fx.gems ?? 0
  const xp = fx.xpBefore === undefined ? 0 : Math.max(0, day.xp - fx.xpBefore)
  const n = fx.coins > 0 ? Math.min(14, Math.max(5, Math.round(fx.coins / 2))) : gems > 0 ? 8 : 0
  return (
    <div className="drop-fx" aria-live="polite" key={fx.key}>
      <div className="task-done">
        <div className="task-done-hero">
          <span className="task-done-glow" />
          {fx.coins > 0
            ? <span className="task-done-coin"><CoinIcon size={112} spin /></span>
            : fx.chest
              ? <span className="task-done-coin"><ChestIcon size={112} /></span>
            : fx.badge
              ? <span className="task-done-badge"><BadgeGlyph icon={fx.badge} size={52} /></span>
              : gems > 0
                ? <span className="task-done-coin"><GemIcon size={104} idle /></span>
                : <span className="task-done-check"><Check /></span>}
          {Array.from({ length: n }, (_, i) => {
            const a = (Math.PI * 2 * i) / n + (i % 2) * 0.3
            const dist = 80 + (i % 4) * 24
            return <span key={i} className={`task-done-spark ${fx.coins > 0 ? 'convert' : ''}`} style={{ ['--x' as string]: `${Math.cos(a) * dist}px`, ['--y' as string]: `${Math.sin(a) * dist}px`, animationDelay: `${0.25 + i * 0.035}s` }}>{fx.coins > 0 ? <CoinIcon size={30} spin /> : <GemIcon size={26} />}</span>
          })}
        </div>
        <strong>{fx.title ?? '¡Tarea completa!'}</strong>
        <span className="task-done-name">{fx.name || 'Tarea'}{fx.seconds > 0 ? ` · ${fmtHours(fx.seconds)}` : ''}</span>
        {fx.coins > 0
          ? <span className="task-done-coins"><BagIcon size={22} /> +{shown} {shown === 1 ? 'moneda' : 'monedas'}</span>
          : gems > 0
            ? <span className="task-done-coins task-done-gems"><GemIcon size={22} /> +{gems} {gems === 1 ? 'gema' : 'gemas'}</span>
            : <span className="task-done-coins task-done-plain">{fx.pending ? <><CoinIcon size={20} className="gi-ghost" /> US$ {fmtMoney(fx.pending)} en camino</> : 'Sumaste a tu racha de hoy'}</span>}
        {fx.xpBefore !== undefined && (
          <ul className="task-done-day">
            <li><b>{xp > 0 ? `+${xp}` : day.xp}</b><small>{xp > 0 ? 'XP' : 'XP hoy'}</small></li>
            <li><b>{day.quests}/{day.questsTotal}</b><small>misiones</small></li>
            <li><b><FlameIcon size={18} lit={day.weekDays > 0} /> {day.weekDays}/{day.weekGoal}</b><small>días activos</small></li>
          </ul>
        )}
      </div>
    </div>
  )
}

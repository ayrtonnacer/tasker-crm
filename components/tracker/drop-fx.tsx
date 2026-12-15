'use client'

import { useEffect, useState } from 'react'
import { Sprite } from '@/components/tracker/sprite'
import { TIER_COLOR, chestSprite } from '@/components/tracker/loot-panel'
import { tierInfo, type Drop } from '@/lib/loot'
import { playChestFound, playCoins, playTease } from '@/lib/sound'
import type { SpriteName } from '@/lib/sprites'

export type Fx = { key: number; drop: Drop | null }

const COIN_FOR: Record<string, SpriteName> = { comun: 'coin-bronce', poco: 'coin-plata', raro: 'coin-oro', epico: 'coin-oro', legendario: 'coin-oro' }

/**
 * Lo que pasa al terminar una tarea: una moneda "?" gira un instante (la anticipación) y después, con ~50 % de chances,
 * se revela un premio con sonido. Si no hay, la moneda se apaga sin ningún mensaje: no se castiga.
 */
export function DropFx({ fx, soundOn, onDone }: { fx: Fx | null; soundOn: boolean; onDone: () => void }) {
  const [stage, setStage] = useState<'tease' | 'reveal'>('tease')
  useEffect(() => {
    if (!fx) return
    setStage('tease')
    if (soundOn) playTease()
    const reveal = window.setTimeout(() => {
      if (!fx.drop) return
      setStage('reveal')
      if (soundOn) {
        if (fx.drop.chest) playChestFound()
        else playCoins(fx.drop.crit ? 9 : { comun: 2, poco: 4, raro: 5, epico: 6, legendario: 8 }[fx.drop.tier] ?? 2)
      }
    }, 900)
    const end = window.setTimeout(onDone, fx.drop ? 3200 : 1250)
    return () => { window.clearTimeout(reveal); window.clearTimeout(end) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fx?.key])

  if (!fx) return null
  const d = fx.drop
  const revealed = d && stage === 'reveal'
  const n = d && !d.chest ? Math.min(12, Math.max(4, Math.round(d.coins / 2))) : 0
  return (
    <div className="drop-fx" aria-live="polite" style={{ ['--tier' as string]: d ? TIER_COLOR[d.tier] : TIER_COLOR.comun }}>
      {!revealed && <div className={`drop-mystery ${d ? '' : 'miss'}`}><Sprite name="mystery" scale={5} /></div>}
      {revealed && d && (
        <div className="drop-reveal">
          {d.chest ? (
            <>
              <div className="drop-chest"><Sprite name={chestSprite(d)} scale={6} /></div>
              <strong>¡Cofre {tierInfo(d.tier).label.toLowerCase()}!</strong>
              <span>Abrilo en Inicio, en tu botín</span>
            </>
          ) : (
            <>
              <div className="drop-coins">
                {Array.from({ length: n }, (_, i) => {
                  const a = (Math.PI * 2 * i) / n + (i % 2) * 0.3
                  const dist = 50 + (i % 4) * 22
                  return <span key={i} style={{ ['--x' as string]: `${Math.cos(a) * dist}px`, ['--y' as string]: `${Math.sin(a) * dist - 50}px`, animationDelay: `${i * 0.03}s` }}><Sprite name={COIN_FOR[d.tier]} play scale={3} duration={0.5} /></span>
                })}
              </div>
              <strong>+{d.coins} monedas</strong>
              {d.crit ? <span className="crit">¡Golpe de suerte! ×3</span> : d.tier !== 'comun' && <span>{tierInfo(d.tier).label}</span>}
            </>
          )}
        </div>
      )}
    </div>
  )
}

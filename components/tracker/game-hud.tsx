'use client'

import { Flame } from 'lucide-react'
import { Sprite } from '@/components/tracker/sprite'
import { MAX_HEARTS, type Wallet } from '@/lib/loot'

/** liveCoins: las que va ganando la tarea en curso (todavía no registrada). */
type Props = { streak: number; lit: boolean; wallet: Wallet; liveCoins?: number; onOpen: () => void }

/** Barra fija de arriba, como en Duolingo: racha, gemas (protectores de racha), vidas y monedas, siempre a la vista. */
export function GameHud({ streak, lit, wallet, liveCoins = 0, onOpen }: Props) {
  return (
    <button className="game-hud" onClick={onOpen} title="Ver tu botín">
      <span className={`hud-stat hud-streak ${lit ? 'lit' : ''}`} title={`${streak} ${streak === 1 ? 'día' : 'días'} de racha${lit ? '' : ': registrá algo hoy para no perderla'}`}><Flame /> <b>{streak}</b></span>
      <span className="hud-stat" title={`${wallet.gems} ${wallet.gems === 1 ? 'gema' : 'gemas'}: cada una protege tu racha un día sin registrar`}><Sprite name="gem-azul" scale={2} /> <b>{wallet.gems}</b></span>
      <span className="hud-stat hud-hearts" title={`${wallet.hearts} de ${MAX_HEARTS} vidas: cada día sin registrar perdés una; sin vidas no caen cofres`}>
        <span className="hearts-full">{Array.from({ length: MAX_HEARTS }, (_, i) => <Sprite key={i} name="heart" scale={1} className={i < wallet.hearts ? '' : 'heart-empty'} />)}</span>
        <span className="hearts-compact"><Sprite name="heart" scale={2} className={wallet.hearts ? '' : 'heart-empty'} /> <b>{wallet.hearts}</b></span>
      </span>
      <span className="hud-stat" title="Monedas: 1 por dólar ganado, más los premios"><Sprite name="coin-oro" scale={2} /> <b>{(wallet.coins + liveCoins).toLocaleString('es-AR')}</b></span>
    </button>
  )
}

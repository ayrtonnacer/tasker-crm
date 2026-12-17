'use client'

import { Check } from 'lucide-react'
import { Sprite } from '@/components/tracker/sprite'
import type { Level, LootState, LootSummary } from '@/lib/loot'
import { playCoins } from '@/lib/sound'

/** Nivel y XP (los dólares ganados), junto al título de Juego. */
export function LevelBadge({ level }: { level: Level }) {
  return (
    <div className="level-chip" title={`US$ ${level.xp.toLocaleString('es-AR')} ganados · el nivel ${level.n + 1} arranca en US$ ${level.to.toLocaleString('es-AR')}`}>
      <span className="level-badge">{level.n}</span>
      <span className="level-text">
        <b>{level.title}</b>
        <span className="xp-track" aria-label={`${level.pct}% hacia el nivel ${level.n + 1}`}><i style={{ width: `${level.pct}%` }} /></span>
        <small>US$ {(level.to - level.xp).toLocaleString('es-AR')} para el nivel {level.n + 1}</small>
      </span>
    </div>
  )
}

type Props = {
  summary: LootSummary
  setState: (fn: (cur: LootState) => LootState) => void
  soundOn: boolean
}

/** Misiones del día: cada una cumplida se reclama por una estrella. Las monedas no se tocan: sólo valen dólares. */
export function LootPanel({ summary, setState, soundOn }: Props) {
  const { wallet, quests } = summary
  const doneCount = quests.filter((q) => q.done).length
  const claimable = quests.filter((q) => q.done && !q.claimed)

  function claim(keys: string[]) {
    setState((cur) => ({ ...cur, claimed: [...cur.claimed, ...keys.filter((k) => !cur.claimed.includes(k))] }))
    if (soundOn) playCoins(1)
  }

  return (
    <section className="loot-panel" id="botin" aria-label="Misiones">
      <div className="quests">
        <div className="quests-head">
          <h3>Misiones de hoy</h3>
          <small>{doneCount}/{quests.length}</small>
        </div>
        <ul>
          {quests.map((q) => {
            const pct = Math.min(100, Math.round((q.progress / q.target) * 100))
            const shown = (n: number) => (q.unit ? q.unit(n) : String(n))
            return (
              <li key={q.key} className={q.done ? 'done' : ''}>
                <span className="quest-check">{q.done && <Check />}</span>
                <span className="quest-text">
                  <span>{q.label}</span>
                  <span className="quest-bar"><i style={{ width: `${pct}%` }} /></span>
                </span>
                <small className="quest-num">{shown(Math.min(q.progress, q.target))}/{shown(q.target)}</small>
                {q.done && !q.claimed ? <button className="quest-claim" onClick={() => claim([q.key])}>Reclamar</button> : <span className="quest-reward" title="1 estrella">{q.claimed ? <Check /> : <Sprite name="star" scale={2} />}</span>}
              </li>
            )
          })}
        </ul>
        {claimable.length > 1 && <button className="text-button" onClick={() => claim(claimable.map((q) => q.key))}>Reclamar las {claimable.length}</button>}
      </div>

      <div className="loot-side">
        <ul className="wallet-list">
          <li><Sprite name="bag-dolar" scale={2} /><span><b>{wallet.coins.toLocaleString('es-AR')}</b> monedas</span><small>1 moneda = 1 dólar ganado. Lo que no se cobra no suma.</small></li>
          <li><Sprite name="gem-azul" scale={2} /><span><b>{wallet.gems}</b> {wallet.gems === 1 ? 'gema' : 'gemas'}</span><small>Una cada 5 días con tareas. Si un día no registrás, se gasta sola y la racha sigue.</small></li>
          <li><Sprite name="star" scale={2} /><span><b>{wallet.stars}</b> {wallet.stars === 1 ? 'estrella' : 'estrellas'}</span><small>Una por cada misión reclamada.</small></li>
        </ul>
      </div>
    </section>
  )
}

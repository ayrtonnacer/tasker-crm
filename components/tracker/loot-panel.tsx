'use client'

import { Check } from 'lucide-react'
import { BagIcon, GemIcon, ShieldIcon } from '@/components/tracker/game-icons'
import { GEM_RULES, type Level, type LootSummary } from '@/lib/loot'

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

/** Misiones del día (se cumplen solas y cada una da una gema) y tu billetera: monedas (dólares), gemas y protectores. */
export function LootPanel({ summary }: { summary: LootSummary }) {
  const { wallet, quests } = summary
  const doneCount = quests.filter((q) => q.done).length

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
                <span className={`quest-reward ${q.done ? 'got' : ''}`} title={q.done ? 'Ya ganaste la gema' : `${GEM_RULES.quest} gema al cumplirla`}><GemIcon size={20} className={q.done ? 'gi-pop' : ''} />+{GEM_RULES.quest}</span>
              </li>
            )
          })}
        </ul>
        <small className="quests-note">Se cumplen solas con lo que registrás. Mañana salen otras tres.</small>
      </div>

      <div className="loot-side">
        <ul className="wallet-list">
          <li><BagIcon size={26} /><span><b>{wallet.coins.toLocaleString('es-AR')}</b> monedas</span><small>1 moneda = 1 dólar cobrado. Llegan cuando marcás un pago como cobrado y no se gastan nunca.</small></li>
          <li><GemIcon size={26} idle /><span><b>{wallet.gems}</b> {wallet.gems === 1 ? 'gema' : 'gemas'}</span><small>Se ganan con tus hábitos (tabla de abajo) y se gastan en tus antojos y en protectores.</small></li>
          <li><ShieldIcon size={26} idle={wallet.protectors > 0} /><span><b>{wallet.protectors}</b> {wallet.protectors === 1 ? 'protector' : 'protectores'}</span><small>Si un día no registrás, se usa uno solo y la racha sigue.</small></li>
        </ul>
      </div>
    </section>
  )
}

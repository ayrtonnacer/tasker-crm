'use client'

import { Flame } from 'lucide-react'
import { Sprite } from '@/components/tracker/sprite'
import { LevelBadge, LootPanel } from '@/components/tracker/loot-panel'
import { fmtHours, fmtMoney, fmtShort } from '@/lib/game'
import type { LootState, LootSummary, Milestone } from '@/lib/loot'
import { MAX_HEARTS } from '@/lib/loot'
import type { SpriteName } from '@/lib/sprites'

type Props = {
  monthName: string
  monthLive: number
  monthTarget: number
  barTarget: number
  marks: Milestone[]
  steps: number[]
  todayGold: number
  collected: number | null
  monthEarned: number
  streak: number
  workedToday: boolean
  todaySeconds: number
  summary: LootSummary
  setLoot: (fn: (cur: LootState) => LootState) => void
  soundOn: boolean
  onDefineGoal: () => void
}

const markSprite = (m: Milestone): SpriteName => (m.goal ? 'bag-dolar' : m.coins >= 60 ? 'coin-oro' : m.coins >= 40 ? 'coin-plata' : 'coin-bronce')

/** La tarjeta de juego: lo que ganaste este mes, tu racha, vidas, misiones y cofres, todo junto bajo el timer. */
export function GameCard(p: Props) {
  const { wallet } = p.summary
  const nextMark = p.marks.find((m) => m.value > p.monthLive)
  return (
    <section className="card game-card" aria-label="Tu mes y tu juego">
      <div className="game-top">
        <div className="game-money">
          <div className="card-label"><span>Ganado en {p.monthName} <small title="Horas × tarifa más cobros y bonus. Lo que te pagaron de verdad está abajo.">(estimado)</small></span>{p.monthTarget ? <span>Meta US$ {fmtShort(p.monthTarget)}</span> : <button className="text-button" onClick={p.onDefineGoal}>Definir meta</button>}</div>
          <div className="hero-number">US$ {fmtMoney(p.monthLive)}</div>
          <div className="carrot-track">
            <div className="carrot-fill" style={{ width: `${Math.min(100, (p.monthLive / p.barTarget) * 100)}%` }} />
            {p.marks.map((m, i) => {
              const done = p.monthLive >= m.value
              const name = m.goal ? 'Meta del mes' : `Micro objetivo ${i + 1}`
              return <span key={m.value} className={`track-chest ${done ? 'done' : ''} ${m === nextMark ? 'next' : ''}`} style={{ left: `${Math.min(100, (m.value / p.barTarget) * 100)}%` }}><Sprite name={markSprite(m)} scale={m === nextMark ? 2 : 1} /><em className="step-tip">{name}: US$ {fmtShort(m.value)} · +{m.coins} monedas{done ? ' · ganadas' : ''}</em></span>
            })}
          </div>
          <div className="card-foot">
            {nextMark ? <span>Faltan <b>US$ {fmtShort(Math.ceil((nextMark.value - p.monthLive) * 100) / 100)}</b> para <b>+{nextMark.coins} monedas</b></span> : p.monthTarget ? <span><b>¡Meta del mes cumplida!</b></span> : <span>Con una meta vas a ver micro objetivos en esta barra.</span>}
            <span>Hoy US$ {fmtMoney(p.todayGold)}</span>
          </div>
          {p.collected !== null && <div className="card-foot"><span>Cobrado en {p.monthName} <b>US$ {fmtMoney(p.collected)}</b></span>{p.monthEarned > 0 && <span>{p.collected >= p.monthEarned ? 'Al día' : `Falta cobrar US$ ${fmtShort(Math.round(p.monthEarned - p.collected))}`}</span>}</div>}
        </div>
        <div className="game-side">
          <LevelBadge level={p.summary.level} />
          <div className={`game-stats ${p.workedToday ? 'lit' : ''}`}>
            <span title={p.workedToday ? `Hoy ${fmtHours(p.todaySeconds)}` : 'Registrá algo hoy para sumar un día'}><Flame className="streak-flame" /><b>{p.streak}</b> {p.streak === 1 ? 'día' : 'días'}</span>
            <span title="Gemas: protegen la racha, una por día sin registrar"><Sprite name="gem-azul" scale={2} /><b>{wallet.gems}</b></span>
            <span title={`Vidas: cada día sin registrar resta una (máx. ${MAX_HEARTS})`}><Sprite name="heart" scale={2} /><b>{wallet.hearts}</b>/{MAX_HEARTS}</span>
          </div>
          <small className="game-hint">{wallet.gems > 0 ? `${wallet.gems} ${wallet.gems === 1 ? 'gema protege' : 'gemas protegen'} tu racha` : 'Sin gemas: un día sin registrar corta la racha'}</small>
        </div>
      </div>
      <LootPanel embedded summary={p.summary} setState={p.setLoot} soundOn={p.soundOn} />
    </section>
  )
}

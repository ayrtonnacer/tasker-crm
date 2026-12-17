'use client'

import { ChevronRight } from 'lucide-react'
import { Sprite } from '@/components/tracker/sprite'
import { fmtMoney, fmtShort } from '@/lib/game'
import type { LootSummary, Milestone } from '@/lib/loot'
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
  summary: LootSummary
  onDefineGoal: () => void
  onOpenGame: () => void
}

const markSprite = (m: Milestone): SpriteName => (m.goal ? 'bag-dolar' : m.coins >= 60 ? 'coin-oro' : m.coins >= 40 ? 'coin-plata' : 'coin-bronce')

/** La tarjeta de juego: lo que ganaste este mes, tu racha, vidas, misiones y cofres, todo junto bajo el timer. */
export function GameCard(p: Props) {
  const doneCount = p.summary.quests.filter((q) => q.done).length
  const pending = p.summary.pending.length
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
      </div>
      <button className="game-strip" onClick={p.onOpenGame}>
        <span className="game-strip-level"><b>Nivel {p.summary.level.n}</b> · {p.summary.level.title}</span>
        <span className="game-strip-missions">Misiones {doneCount}/{p.summary.quests.length}</span>
        {pending > 0 && <span className="game-strip-chests">{pending === 1 ? '1 cofre para abrir' : `${pending} cofres para abrir`}</span>}
        <ChevronRight />
      </button>
    </section>
  )
}

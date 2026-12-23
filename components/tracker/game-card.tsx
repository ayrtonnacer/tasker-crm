'use client'

import { ChestIcon, CoinIcon, GemIcon } from '@/components/tracker/game-icons'
import { fmtMoney, fmtShort } from '@/lib/game'
import { monthPace } from '@/lib/pace'
import type { OnTheWay } from '@/lib/stack'
import type { MonthChest } from '@/lib/season'

type Props = {
  today: string
  hourRate: number
  monthName: string
  monthTarget: number
  barTarget: number
  collected: number | null
  monthEarned: number
  /** Trabajado y sin cobrar, de cualquier mes. */
  way: OnTheWay
  onDefineGoal: () => void
  /** Un cofre por micro objetivo y otro en la meta (vacío sin meta). */
  chests: MonthChest[]
  /** Abre uno (tocando el cofre) o todos los ganados (el botón). */
  onOpenChests: (list: MonthChest[]) => void
}

/** Tarjeta del mes: lo cobrado, y la barra a la meta con un cofre en cada micro objetivo. */
export function GameCard(p: Props) {
  const cobrado = p.collected ?? 0
  const pace = p.monthTarget > 0 ? monthPace(p.monthTarget, cobrado, p.today, p.hourRate) : null
  const pctOf = (n: number) => Math.min(100, (n / p.barTarget) * 100)
  const ready = p.chests.filter((c) => c.ready)
  const next = p.chests.find((c) => !c.done)
  const hours = pace && pace.hoursPerDay > 0 ? ` (≈ ${(Math.round(pace.hoursPerDay * 10) / 10).toString().replace('.', ',')} h)` : ''
  return (
    <section className="card game-card" aria-label="Tu mes">
      <div className="game-top">
        <div className="game-money">
          <div className="card-label"><span>Cobrado en {p.monthName}</span>{p.monthTarget ? <span>Meta US$ {fmtShort(p.monthTarget)}</span> : <button className="text-button" onClick={p.onDefineGoal}>Definir meta</button>}</div>
          <div className="hero-number">US$ {fmtMoney(cobrado)}</div>
          <div className="carrot-track">
            {/* En camino: fantasma, atrás de lo cobrado. Sólo lo cobrado abre un cofre. */}
            {p.way.total > 0 && <div className="carrot-ghost" style={{ width: `${pctOf(cobrado + p.way.total)}%` }} />}
            <div className="carrot-fill" style={{ width: `${pctOf(cobrado)}%` }} />
            {p.chests.map((c) => {
              const text = `${c.label}: US$ ${fmtShort(c.value)}${c.opened ? ' · abierto' : ` · ${c.gems} gemas`}`
              const art = <ChestIcon size={p.chests.length > 6 ? 22 : c.goal ? 36 : 30} open={c.opened} off={!c.done} idle={c.ready} />
              const props = { className: `track-chest ${pctOf(c.value) > 50 ? 'tip-left' : ''} ${c.ready ? 'ready' : ''}`, style: { left: `${pctOf(c.value)}%` } }
              return c.ready
                ? <button key={c.id} {...props} onClick={() => p.onOpenChests([c])} aria-label={`Abrir el cofre. ${text}`}>{art}<em className="step-tip">{text}</em></button>
                : <span key={c.id} {...props} role="img" aria-label={text}>{art}<em className="step-tip">{text}</em></span>
            })}
          </div>
          {ready.length > 0
            ? <button className="primary-button month-open" onClick={() => p.onOpenChests(ready)}>{ready.length === 1 ? 'Abrir el cofre' : `Abrir ${ready.length} cofres`} <GemIcon size={18} />+{ready.reduce((s, c) => s + c.gems, 0)}</button>
            : next && <p className="month-next">Próximo cofre: cobrar <b>US$ {fmtShort(Math.ceil(next.value))}</b> <span><GemIcon size={16} />+{next.gems}</span></p>}
          <div className="card-foot">
            <span title="Horas × tarifa más cobros y bonus: lo que ya trabajaste, cobrado o no.">Estimado <b>US$ {fmtMoney(p.monthEarned)}</b></span>
            <span className="way-foot" title="Lo que ya trabajaste y todavía no cobraste, de cualquier mes. Es un pronóstico: no abre cofres hasta que lo cobres.">{p.way.total > 0 ? <><CoinIcon size={18} ghost /> En camino <b>US$ {fmtShort(Math.round(p.way.total))}</b></> : p.monthEarned > 0 ? 'Al día' : ''}</span>
          </div>
          {pace && <div className="card-foot pace-line">{pace.done ? <span><b>¡Meta del mes cumplida!</b></span> : <><span>Para la meta: <b>US$ {fmtShort(Math.ceil(pace.perDay))}/día</b>{hours}</span><span>quedan {pace.daysLeft} día{pace.daysLeft === 1 ? '' : 's'}</span></>}</div>}
        </div>
      </div>
    </section>
  )
}

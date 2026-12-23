'use client'

import { DAILY_ODDS } from '@/lib/daily'
import { TimeLeft } from '@/components/tracker/time-left'
import { useState } from 'react'
import { Check, Headphones, Lock } from 'lucide-react'
import { ChestIcon, FlameIcon, GemIcon } from '@/components/tracker/game-icons'
import { activeTreats, type LootState, type Treat } from '@/lib/loot'
import { BET_PRIZE, BET_STAKE, COSMETICS, REPAIR_COST, WEEK_DAY_OPTIONS, betLabel, betProgress, betState, freeWeekOptions, type Bet, type BetKind, type Chest, type CosmeticKind, type Pick, type WeeklyStreak } from '@/lib/season'
import { weekStart } from '@/lib/dates'
import type { Day } from '@/lib/loot'
import type { WeekDay } from '@/lib/streakweek'

export type SeasonActions = {
  onDaily: () => void
  onRepair: () => void
  onFreeWeek: (week: string) => void
  onWeekGoal: (n: number) => void
  onOpenChest: (c: Chest) => void
  onClaim: (p: Pick, t: Treat) => void
  onBet: (kind: BetKind, target: number) => void
  onBuyCosmetic: (id: string) => void
  onEquip: (kind: CosmeticKind, id: string) => void
  onBundle: (name: string, url: string) => void
  onProfileChecked: () => void
}

const short = (day: string) => `${Number(day.slice(8, 10))}/${Number(day.slice(5, 7))}`

/** La oferta de reparar la semana que se cortó: con una misión de regreso o con gemas. */
export function RepairOffer({ repair, gems, onRepair }: { repair: NonNullable<WeeklyStreak['repair']>; gems: number; onRepair: () => void }) {
  return (
    <div className="repair">
      <b>Podés recuperar tu racha de {repair.lost} {repair.lost === 1 ? 'semana' : 'semanas'}</b>
      <small>Hasta el {short(repair.until)}: una postulación o un seguimiento {repair.sent ? '✓' : ''} y un bloque de 25 min {repair.block ? '✓' : ''}.</small>
      <button className="ghost-button" onClick={onRepair} disabled={gems < REPAIR_COST}><GemIcon size={16} /> {REPAIR_COST} · o repararla con gemas</button>
    </div>
  )
}

/** El popover de la llama: la racha semanal primero; la diaria y los protectores quedan abajo. */
export function WeekStreakBlock({ streak, week, gems, loot, today, actions }: { streak: WeeklyStreak; week: WeekDay[]; gems: number; loot: LootState; today: string; actions: SeasonActions }) {
  const free = new Set(loot.freeWeeks ?? [])
  return (
    <>
      <div className="streak-pop-head">
        <span className={`streak-big ${streak.current ? 'lit' : ''}`}><FlameIcon size={28} lit={streak.current > 0} /> <b>{streak.current}</b></span>
        <small>{streak.current === 1 ? 'semana activa' : 'semanas activas'} seguidas. Esta semana: <b>{streak.thisWeek} de {streak.goal}</b> días con una acción que trae plata o 25 min de foco.</small>
      </div>
      <div className="streak-week">
        {week.map((d) => <span key={d.key} className={`${d.active ? 'on' : ''} ${d.isToday ? 'today' : ''} ${d.future ? 'future' : ''}`}><i><FlameIcon size={16} /></i>{d.letter}</span>)}
      </div>
      <div className="streak-facts"><span><b>{streak.current}</b>actual</span><span><b>{streak.best}</b>mejor racha</span></div>
      {streak.repair && <RepairOffer repair={streak.repair} gems={gems} onRepair={actions.onRepair} />}
      <div className="week-settings">
        <label>Semana activa con<select value={streak.goal} onChange={(e) => actions.onWeekGoal(Number(e.target.value))}>{WEEK_DAY_OPTIONS.map((n) => <option key={n} value={n}>{n} días</option>)}</select></label>
        <div className="free-weeks" title="Vacaciones o una semana complicada: marcala antes y no corta la racha">
          <span>Semana libre:</span>
          {freeWeekOptions(today).map((o) => <button key={o.week} className={free.has(o.week) ? 'preset-on' : ''} aria-pressed={free.has(o.week)} onClick={() => actions.onFreeWeek(o.week)}>{o.label}</button>)}
        </div>
      </div>
    </>
  )
}

/** El premio del día: uno por entrar, con gemas al azar. Las chances están a la vista. */
export function DailyPrize({ ready, onClaim }: { ready: boolean; onClaim: () => void }) {
  return (
    <div className={`daily-prize ${ready ? 'ready' : ''}`}>
      <ChestIcon size={56} idle={ready} open={!ready} />
      <span>
        <b>{ready ? 'Tu premio de hoy' : 'Premio reclamado'}</b>
        {ready ? <small>Entre 1 y 10 gemas, al azar</small> : <TimeLeft prefix="El próximo, en " />}
        <details><summary>Qué puede salir</summary><ul>{DAILY_ODDS.map((o) => <li key={o.gems}><GemIcon size={14} />{o.gems} <small>{o.chance} %</small></li>)}</ul></details>
      </span>
      {ready && <button className="primary-button" onClick={onClaim}>Reclamar</button>}
    </div>
  )
}

/** Cofres de la semana: se sabe lo que traen y no vencen. */
export function ChestList({ chests, onOpen }: { chests: Chest[]; onOpen: (c: Chest) => void }) {
  if (!chests.length) return null
  // Uno por vez, el más viejo primero.
  const c = chests[0]
  return (
    <ul className="chests">
      <li>
        <ChestIcon size={40} idle />
        <span><b>Cofre de la semana del {short(c.week)}</b><small>{[c.active ? `semana activa (${c.activeDays} días)` : '', c.quests ? `${c.quests} misiones` : '', chests.length > 1 ? `y ${chests.length - 1} más esperando` : ''].filter(Boolean).join(' · ')}</small></span>
        <button className="primary-button" onClick={() => onOpen(c)}>Abrir <GemIcon size={16} />{c.gems}</button>
      </li>
    </ul>
  )
}

/** Premios ganados por el camino a la meta del mes: elegís cuál antojo te das, sin pagar gemas. */
export function PickList({ picks, loot, onClaim }: { picks: Pick[]; loot: LootState; onClaim: (p: Pick, t: Treat) => void }) {
  if (!picks.length) return null
  const treats = activeTreats(loot)
  // Uno por vez: los demás esperan, no vencen.
  const pick = picks[0]
  const options = treats.filter((t) => t.cost <= pick.cap)
  return (
    <div className="picks">
      <b>Elegí tu premio · {pick.label}</b>
      <small>{picks.length > 1 ? `Tenés ${picks.length} para elegir; no vencen. ` : ''}Cualquier antojo de hasta {pick.cap} gemas, sin gastarlas.</small>
      {options.length > 0
        ? <div className="pick-options">{options.map((t) => <button key={t.id} className="ghost-button" onClick={() => onClaim(pick, t)}>{t.name}</button>)}</div>
        : <small>Agregá un antojo de hasta {pick.cap} gemas y elegilo acá.</small>}
    </div>
  )
}

/** Apuesta de la semana: opcional, con gemas, nunca con plata. */
export function BetBox({ loot, days, today, gems, goal, onBet }: { loot: LootState; days: Map<string, Day>; today: string; gems: number; goal: number; onBet: (kind: BetKind, target: number) => void }) {
  const week = weekStart(today)
  const bet = (loot.bets ?? []).find((b) => b.week === week)
  const early = today <= new Date(new Date(`${week}T12:00:00`).getTime() + 86400000).toISOString().slice(0, 10)
  const past = (loot.bets ?? []).filter((b) => b.week < week).slice(-3).reverse()
  const line = (b: Bet) => <li key={b.week}><span>{short(b.week)} · {betLabel(b)}</span><b>{betState(days, b, today) === 'ganada' ? `+${BET_PRIZE}` : betState(days, b, today) === 'perdida' ? 'no se dio' : `${betProgress(days, b)}/${b.target}`}</b></li>
  return (
    <div className="bet">
      <div className="quests-head"><h3>Apuesta de la semana</h3><small>opcional</small></div>
      <small className="quests-note">Ponés {BET_STAKE} gemas; si cumplís, vuelven {BET_PRIZE}. Se apuesta lunes o martes.</small>
      {bet ? <ul className="bet-list">{line(bet)}</ul>
        : early && !(loot.freeWeeks ?? []).includes(week)
          ? <div className="pick-options">
            <button className="ghost-button" disabled={gems < BET_STAKE} onClick={() => onBet('activa', goal)}>Semana activa ({goal} días)</button>
            {[3, 5].map((n) => <button key={n} className="ghost-button" disabled={gems < BET_STAKE} onClick={() => onBet('postulaciones', n)}>{n} postulaciones</button>)}
          </div>
          : <small className="quests-note">La próxima se abre el lunes.</small>}
      {past.length > 0 && <ul className="bet-list">{past.map(line)}</ul>}
    </div>
  )
}

const KIND_LABEL: Record<CosmeticKind, string> = { accent: 'Color', sound: 'Sonido del cobro', title: 'Título' }

/** Cosméticos: cambian cómo se ve o suena, nada más. */
export function CosmeticShop({ loot, gems, onBuy, onEquip }: { loot: LootState; gems: number; onBuy: (id: string) => void; onEquip: (kind: CosmeticKind, id: string) => void }) {
  const owned = new Set(loot.owned ?? [])
  return (
    <div className="cosmetics">
      {(['accent', 'sound', 'title'] as CosmeticKind[]).map((kind) => (
        <div key={kind}>
          <h4>{KIND_LABEL[kind]}</h4>
          <div className="pick-options">
            <button className={`ghost-button ${!loot.equipped?.[kind] ? 'on' : ''}`} onClick={() => onEquip(kind, '')}>{!loot.equipped?.[kind] && <Check />} El de siempre</button>
            {COSMETICS.filter((c) => c.kind === kind).map((c) => owned.has(c.id)
              ? <button key={c.id} className={`ghost-button ${loot.equipped?.[kind] === c.id ? 'on' : ''}`} onClick={() => onEquip(kind, c.id)}>{loot.equipped?.[kind] === c.id && <Check />} {c.label}</button>
              : <button key={c.id} className="ghost-button" disabled={gems < c.cost} onClick={() => onBuy(c.id)} title={gems < c.cost ? `Te faltan ${c.cost - gems} gemas` : `Comprar por ${c.cost} gemas`}>{gems < c.cost && <Lock />} {c.label} <GemIcon size={14} />{c.cost}</button>)}
          </div>
        </div>
      ))}
    </div>
  )
}

/** Modo podcast: tu tentación, sólo para cuando buscás trabajo. */
export function BundleBox({ loot, today, onSave }: { loot: LootState; today: string; onSave: (name: string, url: string) => void }) {
  const [name, setName] = useState(loot.bundle?.name ?? '')
  const [url, setUrl] = useState(loot.bundle?.url ?? '')
  const stale = !!loot.bundle?.name && Date.parse(today) - Date.parse(loot.bundle.at) > 30 * 86400000
  return (
    <details className="missions-how">
      <summary><Headphones className="inline-icon" /> Modo podcast{loot.bundle?.name ? `: ${loot.bundle.name}` : ''}</summary>
      <p className="xp-note">Elegí algo que te tiente (un podcast, una serie) y escuchalo sólo mientras buscás trabajo. Aparece en el timer cuando la tarea es una postulación, un examen o un seguimiento.{stale ? ' Ya lleva un mes: cambiala, la de siempre deja de tirar.' : ''}</p>
      <form className="treat-form" onSubmit={(e) => { e.preventDefault(); onSave(name, url) }}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tu tentación" aria-label="Tu tentación" maxLength={80} />
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Link (opcional)" aria-label="Link" />
        <div className="treat-actions"><button className="ghost-button">Guardar</button></div>
      </form>
    </details>
  )
}

/** Volviste: sin contar lo perdido, una sola cosa de 2 minutos. */
export function ReturnCard({ task, action, onTask, onAction, repair, gems, onRepair }: { task?: string; action?: string; onTask: () => void; onAction: () => void; repair: WeeklyStreak['repair']; gems: number; onRepair: () => void }) {
  return (
    <section className="panel return-card" aria-label="Volviste">
      <h3>Volviste</h3>
      <p>Elegí una sola cosa de 2 minutos.</p>
      <div className="return-options">
        {task && <button className="primary-button" onClick={onTask}>Empezar: {task}</button>}
        {action && <button className="ghost-button" onClick={onAction}>{action}</button>}
      </div>
      {repair && <RepairOffer repair={repair} gems={gems} onRepair={onRepair} />}
    </section>
  )
}

'use client'

import { useEffect, useRef, useState } from 'react'
import { CoinIcon, FlameIcon, GemIcon, ShieldIcon } from '@/components/tracker/game-icons'
import { GemRules, ProtectorShop, TreatShop, type TreatActions } from '@/components/tracker/gem-shop'
import { fmtShort } from '@/lib/game'
import { MAX_PROTECTORS, type LootState, type LootSummary } from '@/lib/loot'
import { ChestList, PickList, WeekStreakBlock, type SeasonActions } from '@/components/tracker/season-cards'
import type { Chest, Pick, WeeklyStreak } from '@/lib/season'
import type { OnTheWay } from '@/lib/stack'
import type { WeekDay } from '@/lib/streakweek'

type Props = { streak: number; lit: boolean; best: number; week: WeekDay[]; summary: LootSummary; loot: LootState; way: OnTheWay; treats: TreatActions; onBuy: () => void; onOpen?: () => void
  weekly: WeeklyStreak; activeWeek: WeekDay[]; chests: Chest[]; picks: Pick[]; today: string; season: SeasonActions }
type Pop = 'racha' | 'monedas' | 'gemas' | null

/** Cuando un número sube: devuelve cuánto subió durante ~1,5 s (para el "+N" flotante y el saltito del ícono). `max` evita festejar saltos que no hizo el usuario (ej. una sincronización). */
export function useGain(value: number, max = Infinity) {
  const last = useRef(value)
  const [gain, setGain] = useState<{ n: number; key: number } | null>(null)
  useEffect(() => {
    const d = value - last.current
    last.current = value
    if (d <= 0 || d > max) return
    setGain({ n: d, key: Date.now() })
    const t = window.setTimeout(() => setGain(null), 1600)
    return () => window.clearTimeout(t)
  }, [value, max])
  return gain
}

/** Barra de arriba, simple como Duolingo: 🔥 racha, 🪙 monedas (dólares cobrados) y 💎 gemas (hábitos). Cada una abre su resumen. */
export function GameHud({ streak, lit, best, week, summary, loot, way, treats, onBuy, onOpen, weekly, activeWeek, chests, picks, today, season }: Props) {
  const [open, setOpen] = useState<Pop>(null)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(null) }
    document.addEventListener('mousedown', close); document.addEventListener('keydown', close)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close) }
  }, [open])
  const toggle = (p: Exclude<Pop, null>) => setOpen((cur) => (cur === p ? null : p))
  const { coins, gems, protectors } = summary.wallet
  const coinGain = useGain(coins)
  const gemGain = useGain(gems, 12)
  const flameGain = useGain(weekly.current, 1)
  const [hover, setHover] = useState(false)
  const activeDays = week.filter((d) => d.active).length
  const lvl = summary.level
  return (
    <div className="game-hud" ref={ref}>
      <button className={`hud-pill hud-streak ${lit ? 'lit' : ''}`} onClick={() => toggle('racha')} aria-expanded={open === 'racha'} aria-label={`Racha: ${weekly.current} ${weekly.current === 1 ? 'semana' : 'semanas'}`} title="Tu racha de semanas activas">
        <FlameIcon lit={lit} className={flameGain ? 'gi-pop' : ''} /> <b className={flameGain ? 'bump' : ''}>{weekly.current}</b><small className="hud-unit">sem</small>
        {flameGain && <i className="hud-plus" key={flameGain.key}>+{flameGain.n}</i>}
      </button>
      <button className="hud-pill hud-coin" onClick={() => toggle('monedas')} aria-expanded={open === 'monedas'} aria-label={`Monedas: ${coins}`} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} title="Monedas: 1 moneda = 1 dólar cobrado">
        <CoinIcon size={20} spin={!!coinGain || hover} idle /> <b className={coinGain ? 'bump' : ''}>{coins.toLocaleString('es-AR')}</b>
        {coinGain && <i className="hud-plus" key={coinGain.key}>+{coinGain.n.toLocaleString('es-AR')}</i>}
      </button>
      <button className="hud-pill hud-gem" onClick={() => toggle('gemas')} aria-expanded={open === 'gemas'} aria-label={`Gemas: ${gems}`} title="Gemas: se ganan con tus buenos hábitos">
        <GemIcon size={20} idle className={gemGain ? 'gi-pop' : ''} /> <b className={gemGain ? 'bump' : ''}>{gems}</b>
        {chests.length + picks.length > 0 && <span className="hud-dot" aria-label="Tenés premios para abrir" />}
        {gemGain && <i className="hud-plus gem" key={gemGain.key}>+{gemGain.n}</i>}
      </button>

      {open === 'racha' && (
        <div className="streak-pop" role="dialog" aria-label="Tu racha">
          <WeekStreakBlock streak={weekly} week={activeWeek} gems={gems} loot={loot} today={today} actions={season} />
          <p className="daily-line">Racha diaria: <b>{streak}</b> {streak === 1 ? 'día' : 'días'} (mejor: {best}). {lit ? '¡Hoy ya sumaste!' : streak > 0 ? `Registrá algo hoy para seguir. ${activeDays}/7 días con registro.` : ''}</p>
          <div className="pop-shields">
            <span className="shop-slots" aria-hidden="true">{Array.from({ length: MAX_PROTECTORS }, (_, i) => <ShieldIcon key={i} size={22} className={i < protectors ? 'on' : 'off'} />)}</span>
            <small>{protectors === 0 ? 'Sin protectores. Comprá uno con gemas: si un día no registrás, la racha sigue.' : `${protectors} ${protectors === 1 ? 'protector' : 'protectores'}: si un día no registrás, se usa uno y la racha sigue.`}</small>
          </div>
        </div>
      )}
      {open === 'monedas' && (
        <div className="streak-pop" role="dialog" aria-label="Tus monedas">
          <div className="streak-pop-head"><span className="streak-big"><CoinIcon size={28} spin idle /> <b>{coins.toLocaleString('es-AR')}</b></span><small>1 moneda = 1 dólar cobrado. Llegan cuando marcás un pago como cobrado; no se gastan.</small></div>
          {way.total > 0 && <div className="way-line" title="Lo que ya trabajaste y todavía no cobraste, de cualquier mes. Se vuelve moneda cuando marcás el pago como cobrado.">
            <CoinIcon size={26} className="gi-ghost" />
            <span><b>US$ {fmtShort(Math.round(way.total))} en camino</b><small>{way.atRisk > 0 ? `US$ ${fmtShort(Math.round(way.atRisk))} esperan hace más de 60 días: reclamalos.` : 'Trabajado, sin cobrar todavía.'}</small></span>
          </div>}
          <div className="level-mini" title={`US$ ${lvl.xp.toLocaleString('es-AR')} cobrados`}>
            <span className="level-badge">{lvl.n}</span>
            <span className="level-text"><b>{lvl.title}</b><span className="xp-track"><i style={{ width: `${lvl.pct}%` }} /></span><small>US$ {(lvl.to - lvl.xp).toLocaleString('es-AR')} para el nivel {lvl.n + 1}</small></span>
          </div>
          {onOpen && <button className="text-button pop-link" onClick={() => { setOpen(null); onOpen() }}>Ver Juego →</button>}
        </div>
      )}
      {open === 'gemas' && (
        <div className="streak-pop gem-pop" role="dialog" aria-label="Tus gemas">
          <div className="streak-pop-head"><span className="streak-big"><GemIcon size={28} idle /> <b>{gems}</b></span><small>Se ganan con las misiones del día (en Tareas) y se gastan en tus antojos o en protectores.</small></div>
          <ChestList chests={chests} onOpen={season.onOpenChest} />
          <PickList picks={picks} loot={loot} onClaim={season.onClaim} />
          <TreatShop gems={gems} loot={loot} {...treats} />
          <ProtectorShop gems={gems} owned={protectors} onBuy={onBuy} />
          <details className="missions-how"><summary>Cómo se ganan</summary><GemRules /></details>
          {onOpen && <button className="text-button pop-link" onClick={() => { setOpen(null); onOpen() }}>Logros, apuesta y cosméticos →</button>}
        </div>
      )}
    </div>
  )
}

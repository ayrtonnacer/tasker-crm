'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, ChevronUp, X } from 'lucide-react'
import { Sprite } from '@/components/tracker/sprite'
import { ALL_GEMS, QUEST_COINS, openChest, tierInfo, tierRank, type Drop, type GemId, type Level, type LootState, type LootSummary } from '@/lib/loot'
import { playChestOpen, playCoins } from '@/lib/sound'
import type { SpriteName } from '@/lib/sprites'

export const TIER_COLOR = { comun: '#a19fc0', poco: '#58cc6b', raro: '#4fb3e8', epico: '#e0569b', legendario: '#f2b33d' } as const
export const chestSprite = (d: Pick<Drop, 'tier'>): SpriteName => tierInfo(d.tier).chest ?? 'chest-verde'
const SHAPE_LABEL: Record<string, string> = { gem: 'Gema', gemrect: 'Cristal', gemdiamond: 'Diamante' }
const COLOR_LABEL: Record<string, [string, string]> = { azul: ['azul', 'azul'], rosa: ['rosa', 'rosa'], verde: ['verde', 'verde'], rojo: ['roja', 'rojo'] }
export const gemLabel = (id: GemId) => { const [s, c] = id.split('-'); return `${SHAPE_LABEL[s]} ${COLOR_LABEL[c][s === 'gemdiamond' || s === 'gemrect' ? 1 : 0]}` }
const SOURCE_TEXT: Record<Drop['source'], (d: Drop) => string> = {
  tarea: (d) => `De una tarea del ${d.date.slice(8)}/${d.date.slice(5, 7)}.`,
  misiones: () => 'Por cumplir las 3 misiones del día.',
  meta: (d) => (d.tier === 'legendario' ? '¡Por llegar a la meta del mes!' : 'Por pasar un micro objetivo del mes.'),
}

/** Nivel y XP, junto al saludo. */
export function LevelBadge({ level }: { level: Level }) {
  return (
    <div className="level-chip" title={`${level.xp.toLocaleString('es-AR')} XP · el nivel ${level.n + 1} arranca en ${level.to.toLocaleString('es-AR')}`}>
      <span className="level-badge">{level.n}</span>
      <span className="level-text">
        <b>{level.title}</b>
        <span className="xp-track" aria-label={`${level.pct}% hacia el nivel ${level.n + 1}`}><i style={{ width: `${level.pct}%` }} /></span>
        <small>{(level.to - level.xp).toLocaleString('es-AR')} XP para el nivel {level.n + 1}</small>
      </span>
    </div>
  )
}

type Props = {
  summary: LootSummary
  setState: (fn: (cur: LootState) => LootState) => void
  soundOn: boolean
}

/** Misiones del día y cofres para abrir, pegados al timer. */
export function LootPanel({ summary, setState, soundOn }: Props) {
  const [chest, setChest] = useState<Drop | null>(null)
  const [album, setAlbum] = useState(false)
  const { wallet, quests, pending } = summary
  const doneCount = quests.filter((q) => q.done).length
  const claimable = quests.filter((q) => q.done && !q.claimed)
  const foundKinds = ALL_GEMS.filter((g) => (wallet.found[g] ?? 0) > 0).length

  function claim(keys: string[]) {
    setState((cur) => ({ ...cur, claimed: [...cur.claimed, ...keys.filter((k) => !cur.claimed.includes(k))] }))
    if (soundOn) playCoins(2 + keys.length)
  }

  return (
    <section className="loot-panel" id="botin" aria-label="Misiones y cofres">
      <div className="quests">
        <div className="quests-head">
          <h3>Misiones de hoy</h3>
          <small>{doneCount}/{quests.length}{summary.questsAllDone ? ' · ¡cofre ganado!' : ' · las 3 dan un cofre'}</small>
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
                {q.done && !q.claimed ? <button className="quest-claim" onClick={() => claim([q.key])}>Reclamar</button> : <span className="quest-reward" title={`${QUEST_COINS} monedas y 1 estrella`}>{q.claimed ? <Check /> : <Sprite name="star" scale={2} />}</span>}
              </li>
            )
          })}
        </ul>
        {claimable.length > 1 && <button className="text-button" onClick={() => claim(claimable.map((q) => q.key))}>Reclamar las {claimable.length}</button>}
      </div>

      <div className="loot-side">
        {summary.noChestsToday && <p className="no-lives"><Sprite name="heart" scale={2} className="heart-empty" /> <span><b>Sin vidas:</b> hoy no caen cofres, sólo monedas. Registrá algo y mañana recuperás una.</span></p>}
        <div className="chest-row">
          <span className="chest-label">{pending.length === 0 ? 'Sin cofres por abrir' : pending.length === 1 ? '1 cofre para abrir' : `${pending.length} cofres para abrir`}</span>
          <div className="chests">
            {pending.length === 0 && <span className="chest-empty"><Sprite name="chest-madera" scale={3} frame={3} /></span>}
            {pending.slice(0, 6).map((d) => (
              <button key={d.id} className="chest-btn" onClick={() => setChest(d)} style={{ ['--tier' as string]: TIER_COLOR[d.tier] }} title={`Cofre ${tierInfo(d.tier).label.toLowerCase()}`}>
                <Sprite name={chestSprite(d)} scale={3} />
              </button>
            ))}
            {pending.length > 6 && <small>+{pending.length - 6}</small>}
          </div>
        </div>
        <div className="side-stats">
          <span title="Estrellas: de las misiones y los cofres"><Sprite name="star" scale={2} /> <b>{wallet.stars}</b> estrellas</span>
          <button className="text-button album-toggle" onClick={() => setAlbum((v) => !v)}>Colección {foundKinds}/{ALL_GEMS.length} {album ? <ChevronUp /> : <ChevronDown />}</button>
        </div>
        {album && (
          <ul className="album">
            {ALL_GEMS.map((g) => {
              const n = wallet.found[g] ?? 0
              return <li key={g} className={n ? 'owned' : ''} title={n ? `${gemLabel(g)} ×${n}` : 'Todavía no la encontraste: salen de los cofres'}><Sprite name={g} scale={2} play={n > 0} duration={1.4} />{n > 1 && <small>×{n}</small>}</li>
            })}
          </ul>
        )}
      </div>

      {chest && <ChestModal key={chest.id} drop={chest} left={pending.length - 1} soundOn={soundOn} onOpened={(id) => setState((cur) => (cur.opened.includes(id) ? cur : { ...cur, opened: [...cur.opened, id] }))} onNext={() => setChest(pending.find((p) => p.id !== chest.id) ?? null)} onClose={() => setChest(null)} />}
    </section>
  )
}

function ChestModal({ drop, left, soundOn, onOpened, onNext, onClose }: { drop: Drop; left: number; soundOn: boolean; onOpened: (id: string) => void; onNext: () => void; onClose: () => void }) {
  const [phase, setPhase] = useState<'closed' | 'opening' | 'open'>('closed')
  const [frame, setFrame] = useState(0)
  const timers = useRef<number[]>([])
  const contents = openChest(drop)
  useEffect(() => { const t = timers.current; return () => t.forEach((x) => window.clearTimeout(x)) }, [])

  function open() {
    if (phase !== 'closed') return
    setPhase('opening')
    if (soundOn) playChestOpen(tierRank(drop.tier))
    ;[1, 2, 3].forEach((f, i) => timers.current.push(window.setTimeout(() => setFrame(f), 110 * (i + 1))))
    timers.current.push(window.setTimeout(() => { setPhase('open'); onOpened(drop.id) }, 620))
  }

  let i = 0
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card chest-modal" onClick={(e) => e.stopPropagation()} style={{ ['--tier' as string]: TIER_COLOR[drop.tier] }} role="dialog" aria-label="Cofre">
        <button className="modal-close" onClick={onClose} aria-label="Cerrar"><X /></button>
        <h2>Cofre {tierInfo(drop.tier).label.toLowerCase()}</h2>
        <p>{SOURCE_TEXT[drop.source](drop)}</p>
        <div className={`chest-stage ${phase}`}>
          <button className="chest-big" onClick={open} disabled={phase !== 'closed'} aria-label="Abrir cofre"><Sprite name={chestSprite(drop)} scale={8} frame={frame} /></button>
          {phase === 'closed' && <span className="chest-hint">Tocá el cofre para abrirlo</span>}
        </div>
        {phase === 'open' && (
          <ul className="contents">
            <li style={{ ['--i' as string]: i++ }}><Sprite name="coin-oro" play scale={3} duration={1} /><b>+{contents.coins}</b> monedas{contents.crit && <em className="crit">¡Golpe de suerte! ×3</em>}</li>
            {contents.gems.map((g, k) => <li key={k} style={{ ['--i' as string]: i++ }}><Sprite name={g} play scale={3} duration={1.2} /><span><b>{gemLabel(g)}</b> · protege tu racha un día</span></li>)}
            {contents.stars > 0 && <li style={{ ['--i' as string]: i++ }}><Sprite name="star" play scale={3} duration={1} /><b>+{contents.stars}</b> {contents.stars === 1 ? 'estrella' : 'estrellas'}</li>}
          </ul>
        )}
        {phase === 'open' && <div className="modal-actions">{left > 0 && <button className="ghost-button" onClick={onNext}>Siguiente cofre ({left})</button>}<button className="primary-button" onClick={onClose}>Listo</button></div>}
      </div>
    </div>
  )
}

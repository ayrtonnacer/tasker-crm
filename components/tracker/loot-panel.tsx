'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, ChevronUp, X } from 'lucide-react'
import { Sprite } from '@/components/tracker/sprite'
import { ALL_GEMS, QUEST_COINS, openChest, tierInfo, type Drop, type GemId, type LootState, type LootSummary } from '@/lib/loot'
import { playChestOpen, playCoins } from '@/lib/sound'
import type { SpriteName } from '@/lib/sprites'

export const TIER_COLOR = { comun: '#9b9a97', poco: '#448361', raro: '#337ea9', epico: '#c14c8a', legendario: '#cb912f' } as const
export const chestSprite = (d: Pick<Drop, 'tier'>): SpriteName => tierInfo(d.tier).chest ?? 'chest-verde'
const GEM_LABEL: Record<string, string> = { gem: 'Gema', gemrect: 'Cristal', gemdiamond: 'Diamante' }
const GEM_COLOR: Record<string, string> = { azul: 'azul', rosa: 'rosa', verde: 'verde', rojo: 'roja' }
export const gemLabel = (id: GemId) => { const [s, c] = id.split('-'); return `${GEM_LABEL[s]} ${s === 'gem' ? (c === 'rojo' ? 'roja' : GEM_COLOR[c]) : GEM_COLOR[c]}` }

type Props = {
  summary: LootSummary
  state: LootState
  setState: (fn: (cur: LootState) => LootState) => void
  soundOn: boolean
  /** Ayer sin registrar, con una racha andando y un corazón para salvarla. */
  restDate: string | null
  streak: number
}

export function LootPanel({ summary, state, setState, soundOn, restDate, streak }: Props) {
  const [chest, setChest] = useState<Drop | null>(null)
  const [album, setAlbum] = useState(false)
  const { wallet, level, quests, pending } = summary
  const gemTotal = Object.values(wallet.gems).reduce((a, b) => a + (b ?? 0), 0)
  const doneCount = quests.filter((q) => q.done).length
  const claimable = quests.filter((q) => q.done && !q.claimed).length

  function claim(key: string) {
    setState((cur) => (cur.claimed.includes(key) ? cur : { ...cur, claimed: [...cur.claimed, key] }))
    if (soundOn) playCoins(3)
  }

  return (
    <section className="loot-panel" aria-label="Botín">
      <div className="loot-top">
        <div className="loot-level">
          <span className="level-badge" title={`${level.xp} XP · el próximo nivel arranca en ${level.to}`}>{level.n}</span>
          <div>
            <strong>{level.title}</strong>
            <div className="xp-track" aria-label={`${level.pct}% hacia el nivel ${level.n + 1}`}><i style={{ width: `${level.pct}%` }} /></div>
            <small>{level.to - level.xp} XP para el nivel {level.n + 1}</small>
          </div>
        </div>
        <ul className="wallet" aria-label="Lo que tenés">
          <li title="Monedas"><Sprite name="coin-oro" play duration={1.1} scale={2} /> <b>{wallet.coins}</b></li>
          <li title="Gemas"><Sprite name="gem-azul" scale={2} /> <b>{gemTotal}</b></li>
          <li title="Estrellas: se ganan con las misiones y los cofres"><Sprite name="star" scale={2} /> <b>{wallet.stars}</b></li>
          <li title="Corazones: salvan un día sin registrar para no perder la racha"><Sprite name="heart" scale={2} /> <b>{wallet.hearts}</b></li>
        </ul>
      </div>

      {restDate && (
        <button className="rest-banner" onClick={() => setState((cur) => ({ ...cur, rests: [...cur.rests, restDate] }))}>
          <Sprite name="heart" scale={2} />
          <span><b>Ayer no registraste nada.</b> Gastá un corazón para salvar tu racha de {streak} {streak === 1 ? 'día' : 'días'}.</span>
        </button>
      )}

      {pending.length > 0 && (
        <div className="chest-row">
          <span className="chest-label">{pending.length === 1 ? '1 cofre para abrir' : `${pending.length} cofres para abrir`}</span>
          <div className="chests">
            {pending.slice(0, 8).map((d) => (
              <button key={d.id} className="chest-btn" onClick={() => setChest(d)} style={{ ['--tier' as string]: TIER_COLOR[d.tier] }} title={`Cofre ${tierInfo(d.tier).label.toLowerCase()}${d.source === 'misiones' ? ' (misiones del día)' : ''}`}>
                <Sprite name={chestSprite(d)} scale={3} />
              </button>
            ))}
            {pending.length > 8 && <small>+{pending.length - 8}</small>}
          </div>
        </div>
      )}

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
                {q.done && !q.claimed ? <button className="quest-claim" onClick={() => claim(q.key)}>Reclamar</button> : <span className="quest-reward" title={`${QUEST_COINS} monedas y 1 estrella`}>{q.claimed ? <Check /> : <Sprite name="star" scale={1} frame={0} />}</span>}
              </li>
            )
          })}
        </ul>
        {claimable > 1 && <button className="text-button" onClick={() => quests.filter((q) => q.done && !q.claimed).forEach((q) => claim(q.key))}>Reclamar las {claimable}</button>}
      </div>

      <button className="text-button album-toggle" onClick={() => setAlbum((v) => !v)}>
        Colección de gemas · {ALL_GEMS.filter((g) => (wallet.gems[g] ?? 0) > 0).length}/{ALL_GEMS.length} {album ? <ChevronUp /> : <ChevronDown />}
      </button>
      {album && (
        <ul className="album">
          {ALL_GEMS.map((g) => {
            const n = wallet.gems[g] ?? 0
            return <li key={g} className={n ? 'owned' : ''} title={n ? `${gemLabel(g)} ×${n}` : 'Todavía no la encontraste: salen de los cofres'}><Sprite name={g} scale={3} play={n > 0} duration={1.4} />{n > 1 && <small>×{n}</small>}</li>
          })}
        </ul>
      )}

      {chest && <ChestModal key={chest.id} drop={chest} left={pending.length - 1} soundOn={soundOn} onOpened={(id) => setState((cur) => (cur.opened.includes(id) ? cur : { ...cur, opened: [...cur.opened, id] }))} onNext={() => { const next = pending.find((p) => p.id !== chest.id); setChest(next ?? null) }} onClose={() => setChest(null)} />}
    </section>
  )
}

function ChestModal({ drop, left, soundOn, onOpened, onNext, onClose }: { drop: Drop; left: number; soundOn: boolean; onOpened: (id: string) => void; onNext: () => void; onClose: () => void }) {
  const [phase, setPhase] = useState<'closed' | 'opening' | 'open'>('closed')
  const [frame, setFrame] = useState(0)
  const timers = useRef<number[]>([])
  const info = tierInfo(drop.tier)
  const contents = openChest(drop)
  const rarity = ['comun', 'poco', 'raro', 'epico', 'legendario'].indexOf(drop.tier)
  useEffect(() => { const t = timers.current; return () => t.forEach((x) => window.clearTimeout(x)) }, [])

  function open() {
    if (phase !== 'closed') return
    setPhase('opening')
    if (soundOn) playChestOpen(rarity)
    ;[1, 2, 3].forEach((f, i) => timers.current.push(window.setTimeout(() => setFrame(f), 110 * (i + 1))))
    timers.current.push(window.setTimeout(() => { setPhase('open'); onOpened(drop.id) }, 620))
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card chest-modal" onClick={(e) => e.stopPropagation()} style={{ ['--tier' as string]: TIER_COLOR[drop.tier] }} role="dialog" aria-label="Cofre">
        <button className="modal-close" onClick={onClose} aria-label="Cerrar"><X /></button>
        <h2>Cofre {info.label.toLowerCase()}</h2>
        <p>{drop.source === 'misiones' ? 'Por cumplir las 3 misiones del día.' : `De la tarea del ${drop.date}.`}</p>
        <div className={`chest-stage ${phase}`}>
          <button className="chest-big" onClick={open} disabled={phase !== 'closed'} aria-label="Abrir cofre"><Sprite name={chestSprite(drop)} scale={8} frame={frame} /></button>
          {phase === 'closed' && <span className="chest-hint">Tocá el cofre para abrirlo</span>}
        </div>
        {phase === 'open' && (
          <ul className="contents">
            <li style={{ ['--i' as string]: 0 }}><Sprite name="coin-oro" play scale={3} duration={1} /><b>+{contents.coins}</b> monedas{contents.crit && <em className="crit">¡Golpe de suerte! ×3</em>}</li>
            {contents.gem && <li style={{ ['--i' as string]: 1 }}><Sprite name={contents.gem} play scale={3} duration={1.2} /><b>{gemLabel(contents.gem)}</b> para tu colección</li>}
            {contents.stars > 0 && <li style={{ ['--i' as string]: 2 }}><Sprite name="star" play scale={3} duration={1} /><b>+{contents.stars}</b> {contents.stars === 1 ? 'estrella' : 'estrellas'}</li>}
            {contents.hearts > 0 && <li style={{ ['--i' as string]: 3 }}><Sprite name="heart" scale={3} /><b>+1 corazón</b> para salvar un día de racha</li>}
          </ul>
        )}
        {phase === 'open' && <div className="modal-actions">{left > 0 && <button className="ghost-button" onClick={onNext}>Siguiente cofre ({left})</button>}<button className="primary-button" onClick={onClose}>Listo</button></div>}
      </div>
    </div>
  )
}

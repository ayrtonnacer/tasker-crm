'use client'

import { useState } from 'react'
import { Check, Lock, X } from 'lucide-react'
import { GemIcon, MedalIcon } from '@/components/tracker/game-icons'
import { closestMedal, medals, type Badge, type Medal } from '@/lib/badges'
import { GEM_RULES, MAJOR_BADGES, addDays } from '@/lib/loot'

type Props = {
  badges: Badge[]
  /** Los que se ven en color (cumplidos ahora o ya festejados). */
  unlocked: Set<string>
  /** Logros festejados → fecha ('ya' = ya los tenías al empezar). */
  dates: Record<string, string>
  today: string
}

const num = (n: number) => n.toLocaleString('es-AR', { maximumFractionDigits: 0 })
const gemsOf = (id: string) => (MAJOR_BADGES.has(id) ? GEM_RULES.majorBadge : GEM_RULES.badge)
const pctOf = (b: Badge) => (b.goal > 0 ? Math.min(100, Math.round((b.now / b.goal) * 100)) : 0)
const dayOf = (d: string) => `${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}/${d.slice(2, 4)}`

/** Logros como medallas que suben de nivel: las ganadas primero. Al tocar una se ven sus niveles. */
export function BadgesGrid({ badges, unlocked, dates, today }: Props) {
  const [open, setOpen] = useState<string | null>(null)
  const recent = addDays(today, -3)
  const isFresh = (id: string) => unlocked.has(id) && !!dates[id] && dates[id] !== 'ya' && dates[id] >= recent
  const all = medals(badges, unlocked)
  const list = [...all.filter((m) => m.level > 0), ...all.filter((m) => m.level === 0)]
  const near = closestMedal(all)
  const shown = all.find((m) => m.id === open)
  return (
    <section className="badges" aria-label="Logros">
      <div className="quests-head"><h3>Logros</h3><small>{badges.filter((b) => unlocked.has(b.id)).length} de {badges.length}</small></div>
      {near?.next && (
        <button className="medal-near" onClick={() => setOpen(near.id)}>
          <MedalIcon group={near.group} icon={near.next.icon} on size={52} />
          <span><small>El que tenés más cerca</small><b>{near.next.title}</b><span className="quest-bar"><i style={{ width: `${pctOf(near.next)}%` }} /></span></span>
          <small>{num(near.next.now)}/{num(near.next.goal)}</small>
        </button>
      )}
      <ul className="medal-grid">
        {list.map((m) => (
          <li key={m.id}>
            <button className={`medal-tile ${m.tiers.some((t) => isFresh(t.id)) ? 'fresh' : ''}`} onClick={() => setOpen(m.id)}>
              <MedalIcon group={m.group} icon={m.icon} mark={m.mark} on={m.level > 0} />
              <b>{m.title}</b>
              <small>{m.tiers.length > 1 ? `${m.level} de ${m.tiers.length}` : m.level ? 'Ganado' : 'Por ganar'}</small>
            </button>
          </li>
        ))}
      </ul>
      {shown && <MedalDetail medal={shown} unlocked={unlocked} dates={dates} onClose={() => setOpen(null)} />}
    </section>
  )
}

function MedalDetail({ medal, unlocked, dates, onClose }: { medal: Medal; unlocked: Set<string>; dates: Record<string, string>; onClose: () => void }) {
  return (
    <div className="modal-backdrop" onClick={onClose} onKeyDown={(e) => { if (e.key === 'Escape') onClose() }}>
      <div className="modal-card medal-detail" role="dialog" aria-modal="true" aria-label={medal.title} onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" autoFocus onClick={onClose} aria-label="Cerrar"><X /></button>
        <MedalIcon group={medal.group} icon={medal.icon} mark={medal.mark} on={medal.level > 0} size={132} />
        <h2>{medal.title}</h2>
        <ul>
          {medal.tiers.map((b) => {
            const on = unlocked.has(b.id)
            const date = dates[b.id]
            return (
              <li key={b.id} className={on ? 'on' : ''}>
                <span className="medal-state">{on ? <Check /> : <Lock />}</span>
                <span className="badge-text">
                  <b>{b.title}</b>
                  <small>{b.desc}</small>
                  {!on && b.goal > 1 && <span className="badge-prog"><span className="quest-bar"><i style={{ width: `${pctOf(b)}%` }} /></span><small>{num(b.now)}/{num(b.goal)}</small></span>}
                </span>
                {on ? <small>{date && date !== 'ya' ? dayOf(date) : ''}</small> : <span className="badge-reward" title={`${gemsOf(b.id)} gemas al ganarlo`}><GemIcon size={16} />+{gemsOf(b.id)}</span>}
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

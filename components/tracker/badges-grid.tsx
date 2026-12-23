'use client'

import { useState } from 'react'
import { Check, Lock, X } from 'lucide-react'
import { BadgeArt } from '@/components/tracker/badge-art'
import { GemIcon } from '@/components/tracker/game-icons'
import { medals, type Badge, type Medal } from '@/lib/badges'
import { GEM_RULES, MAJOR_BADGES, addDays } from '@/lib/loot'

type Props = {
  badges: Badge[]
  /** Las que se ven en color (cumplidas ahora o ya festejadas). */
  unlocked: Set<string>
  /** Festejadas → fecha ('ya' = ya las tenías al empezar). */
  dates: Record<string, string>
  today: string
}

const num = (n: number) => n.toLocaleString('es-AR', { maximumFractionDigits: 0 })
const gemsOf = (id: string) => (MAJOR_BADGES.has(id) ? GEM_RULES.majorBadge : GEM_RULES.badge)
const pctOf = (b: Badge) => (b.goal > 0 ? Math.min(100, Math.round((b.now / b.goal) * 100)) : 0)
const dayOf = (d: string) => `${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}/${d.slice(2, 4)}`

/** Las insignias, ilustradas y por niveles: primero las ganadas. Al tocar una se ven sus niveles y cuánto falta. */
export function BadgesGrid({ badges, unlocked, dates, today }: Props) {
  const [open, setOpen] = useState<string | null>(null)
  const recent = addDays(today, -3)
  const isFresh = (id: string) => unlocked.has(id) && !!dates[id] && dates[id] !== 'ya' && dates[id] >= recent
  const all = medals(badges, unlocked)
  const list = [...all.filter((m) => m.level > 0), ...all.filter((m) => m.level === 0)]
  const shown = all.find((m) => m.id === open)
  return (
    <section className="badges" aria-label="Insignias">
      <div className="quests-head"><h3>Insignias</h3><small>{all.filter((m) => m.level > 0).length} de {all.length}</small></div>
      <ul className="medal-grid">
        {list.map((m) => (
          <li key={m.id}>
            <button className="medal-tile" onClick={() => setOpen(m.id)}>
              <BadgeArt id={m.id} group={m.group} mark={m.mark} on={m.level > 0} size={96} />
              <b>{m.title}</b>
              {m.tiers.some((t) => isFresh(t.id)) ? <small className="medal-new">Nueva</small> : <small>{m.tiers.length > 1 ? `${m.level} de ${m.tiers.length}` : m.level ? 'Ganada' : 'Por ganar'}</small>}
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
        <BadgeArt id={medal.id} group={medal.group} mark={medal.mark} on={medal.level > 0} size={168} />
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
                {on ? <small>{date && date !== 'ya' ? dayOf(date) : ''}</small> : <span className="badge-reward" title={`${gemsOf(b.id)} gemas al ganarla`}><GemIcon size={16} />+{gemsOf(b.id)}</span>}
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

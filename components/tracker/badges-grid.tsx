'use client'

import { Lock } from 'lucide-react'
import { BadgeGlyph, GemIcon } from '@/components/tracker/game-icons'
import { BADGE_GROUPS, type Badge } from '@/lib/badges'
import { GEM_RULES, MAJOR_BADGES, addDays } from '@/lib/loot'

type Props = {
  badges: Badge[]
  /** Los que se ven en color (cumplidos ahora o ya festejados). */
  unlocked: Set<string>
  /** Logros festejados → fecha ('ya' = ya los tenías al empezar). */
  dates: Record<string, string>
  today: string
}

/** Logros: los ganados en color y con brillo, los que faltan en gris con su avance. Un logro nuevo (últimos 3 días) salta. */
export function BadgesGrid({ badges, unlocked, dates, today }: Props) {
  const got = badges.filter((b) => unlocked.has(b.id)).length
  const recent = addDays(today, -3)
  return (
    <section className="badges" aria-label="Logros">
      <div className="quests-head"><h3>Logros</h3><small>{got}/{badges.length}</small></div>
      {BADGE_GROUPS.map((g) => {
        const list = badges.filter((b) => b.group === g.id)
        if (!list.length) return null
        return (
          <div key={g.id} className="badge-group">
            <h4>{g.label}</h4>
            <ul className="badge-grid">
              {list.map((b) => {
                const on = unlocked.has(b.id)
                const fresh = on && !!dates[b.id] && dates[b.id] !== 'ya' && dates[b.id] >= recent
                const pct = b.goal > 0 ? Math.min(100, Math.round((b.now / b.goal) * 100)) : 0
                const num = (n: number) => (Number.isInteger(n) ? n.toLocaleString('es-AR') : n.toLocaleString('es-AR', { maximumFractionDigits: 0 }))
                return (
                  <li key={b.id} className={`badge-tile ${on ? 'on' : ''} ${fresh ? 'fresh' : ''}`}>
                    <span className="badge-ico">{on ? <BadgeGlyph icon={b.icon} /> : <Lock />}</span>
                    <span className="badge-text">
                      <b>{b.title}</b>
                      <small>{b.desc}</small>
                      {!on && b.goal > 1 && <span className="badge-prog"><span className="quest-bar"><i style={{ width: `${pct}%` }} /></span><small>{num(b.now)}/{num(b.goal)}</small></span>}
                    </span>
                    <span className="badge-reward" title={`${MAJOR_BADGES.has(b.id) ? GEM_RULES.majorBadge : GEM_RULES.badge} gemas al ganarlo`}><GemIcon size={16} />+{MAJOR_BADGES.has(b.id) ? GEM_RULES.majorBadge : GEM_RULES.badge}</span>
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </section>
  )
}

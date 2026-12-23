'use client'

import { Award, CalendarRange, Flame, Send, Sparkles, Zap, type LucideIcon } from 'lucide-react'
import type { MonthMedal, PersonalRecord, RecordId } from '@/lib/records'

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const ICONS: Record<RecordId, LucideIcon> = { mes: CalendarRange, xp: Zap, racha: Flame, perfectos: Sparkles, postulaciones: Send }
const monthOf = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`
const when = (d?: string) => (!d ? '' : d.length === 7 ? monthOf(d) : `${Number(d.slice(8, 10))} ${monthOf(d)}`)
const NOTE: Partial<Record<RecordId, string>> = { perfectos: 'último: ', postulaciones: 'semana del ' }

/** Tus récords: competís contra vos. Los que siguen en cero no se muestran. */
export function RecordsCard({ records }: { records: PersonalRecord[] }) {
  const list = records.filter((r) => r.value > 0)
  if (!list.length) return null
  return (
    <section className="game-block" aria-label="Tus récords">
      <div className="quests-head"><h3>Tus récords</h3></div>
      <ul className="records">
        {list.map((r) => {
          const Icon = ICONS[r.id]
          return (
            <li key={r.id} className={`record record-${r.id}`}>
              {r.fresh && <em>Nuevo</em>}
              <Icon />
              <strong>{r.id === 'mes' ? `US$ ${r.value.toLocaleString('es-AR')}` : r.value.toLocaleString('es-AR')}</strong>
              <b>{r.label}</b>
              {r.date && <small>{NOTE[r.id] ?? ''}{when(r.date)}</small>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Medalla del mes por misiones cumplidas, y la colección de los meses anteriores. No vence nada: el mes que viene empieza otra. */
export function MonthMedals({ list }: { list: MonthMedal[] }) {
  const [now, ...past] = list
  if (!now) return null
  const kept = past.filter((m) => m.tier)
  const pct = now.next ? Math.round((now.quests / now.next.at) * 100) : 100
  return (
    <section className="game-block" aria-label="Medalla del mes">
      <div className="quests-head"><h3>Medalla de {monthOf(now.month)}</h3><small>{now.quests} {now.quests === 1 ? 'misión' : 'misiones'}</small></div>
      <div className="month-medal">
        <span className={`coin-medal ${now.tier ?? ''}`}><Award /></span>
        <span className="month-medal-text">
          <b>{now.tier ? `Ya tenés la de ${now.tier}` : 'Todavía sin medalla'}</b>
          <span className="quest-bar"><i style={{ width: `${pct}%` }} /></span>
          <small>{now.next ? `${now.next.at - now.quests} misiones más para la de ${now.next.tier}` : 'La más alta. Lo que queda del mes es tuyo.'}</small>
        </span>
      </div>
      {kept.length > 0 && <ul className="medal-shelf">{kept.map((m) => <li key={m.month} title={`${m.quests} misiones`}><span className={`coin-medal small ${m.tier}`}><Award /></span><small>{monthOf(m.month)}</small></li>)}</ul>}
    </section>
  )
}

'use client'

import { fmtShort } from '@/lib/game'
import type { YearProgress } from '@/lib/progress'

const LETTERS = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']
const SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

type Props = { progress: YearProgress; today: string; onEditGoal: () => void }

/**
 * Planeado vs. real del año: la línea punteada es tu meta acumulada mes a mes y la llena, lo que cobraste.
 * Lo cobrado es la verdad: acá no entra lo estimado por horas.
 */
export function ProgressPanel({ progress: p, today, onEditGoal }: Props) {
  const day = Number(today.slice(8, 10))
  const m = Number(today.slice(5, 7)) - 1
  const days = new Date(Date.UTC(Number(p.year), m + 1, 0)).getUTCDate()
  const max = Math.max(p.plannedYear, p.actualNow, 1) * 1.08
  // x: 0 = 1 de enero, 1 = 31 de diciembre. Cada punto cae al final de su mes; el de hoy, en el día de hoy.
  const pt = (x: number, v: number) => `${(x * 100).toFixed(2)},${(100 - (v / max) * 100).toFixed(2)}`
  const planned = [pt(0, 0), ...p.points.map((q, i) => pt((i + 1) / 12, q.planned))].join(' ')
  const nowX = (m + day / days) / 12
  const actual = [pt(0, 0), ...p.points.slice(0, m).map((q, i) => pt((i + 1) / 12, q.actual ?? 0)), pt(nowX, p.actualNow)].join(' ')
  const ahead = p.gap >= 0
  const hasGoal = p.plannedYear > 0

  return (
    <section className="panel progress-panel" aria-label="Planeado contra cobrado en el año">
      <div className="card-label"><span>Cobrado en {p.year}</span><button className="text-button" onClick={onEditGoal}>{hasGoal ? 'Editar meta' : 'Definir meta'}</button></div>
      <div className="progress-top">
        <strong className="progress-big">US$ {fmtShort(Math.round(p.actualNow))}</strong>
        {hasGoal && <span className={`progress-gap ${ahead ? 'is-ahead' : 'is-behind'}`}>{ahead ? 'Vas adelante' : 'Vas atrás'} US$ {fmtShort(Math.round(Math.abs(p.gap)))}</span>}
      </div>
      <p className="progress-sub">{hasGoal ? <>Planeado a hoy <b>US$ {fmtShort(Math.round(p.plannedNow))}</b> · meta del año <b>US$ {fmtShort(Math.round(p.plannedYear))}</b></> : 'Definí una meta para ver la línea de lo planeado y si vas adelante o atrás.'}</p>

      <div className="progress-chart">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {[25, 50, 75].map((y) => <line key={y} x1="0" x2="100" y1={y} y2={y} className="progress-grid" />)}
          {hasGoal && <polyline points={planned} className="progress-planned" />}
          <polyline points={actual} className="progress-actual" />
        </svg>
        {hasGoal && p.points.map((q, i) => <i key={q.month} className="progress-dot" style={{ left: `${((i + 1) / 12) * 100}%`, bottom: `${(q.planned / max) * 100}%` }} title={`${SHORT[i]}: planeado US$ ${fmtShort(Math.round(q.planned))}${q.actual !== null ? ` · cobrado US$ ${fmtShort(Math.round(q.actual))}` : ''}`} />)}
        <span className="progress-now" style={{ left: `${nowX * 100}%`, bottom: `${(p.actualNow / max) * 100}%` }}><b>hoy</b></span>
      </div>
      <div className="progress-months" aria-hidden="true">{LETTERS.map((l, i) => <span key={i} className={i === m ? 'is-now' : ''}><span className="m-long">{SHORT[i]}</span><span className="m-short">{l}</span></span>)}</div>
      <div className="progress-legend"><span><i className="lg-planned" /> Planeado</span><span><i className="lg-actual" /> Cobrado</span></div>
    </section>
  )
}

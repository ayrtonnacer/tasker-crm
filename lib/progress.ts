// Planeado vs. real: cómo vas en el año contra tu meta, como una línea punteada (lo planeado) y una llena (lo cobrado).
// Todo acumulado desde enero: así se ve de un vistazo si vas adelante o atrás, no sólo mes a mes.
import { goalTarget, monthCollected, type Goal, type Payment } from './game'

export type ProgressPoint = { month: string; planned: number; actual: number | null }
export type YearProgress = {
  year: string
  points: ProgressPoint[]
  /** Lo planeado para todo el año (0 = sin meta). */
  plannedYear: number
  /** Lo que tendrías que llevar cobrado hoy, contando la parte del mes en curso que ya pasó. */
  plannedNow: number
  /** Cobrado en el año hasta hoy. */
  actualNow: number
  /** Cobrado − planeado a hoy: positivo = vas adelante. */
  gap: number
}

const round = (n: number) => Math.round(n * 100) / 100
const daysIn = (month: string) => { const [y, m] = month.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate() }

/** El año de `today` (enero a diciembre). Lo real llega hasta el mes en curso; después queda en null. */
export function yearProgress(goal: Goal | null, payments: Payment[], today: string): YearProgress {
  const year = today.slice(0, 4)
  const current = today.slice(0, 7)
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`)
  let planned = 0
  let actual = 0
  let plannedNow = 0
  const points = months.map((month) => {
    const target = goalTarget(goal, month)
    if (month < current) plannedNow += target
    if (month === current) plannedNow += target * (Number(today.slice(8, 10)) / daysIn(month))
    planned += target
    if (month <= current) actual += monthCollected(month, payments)
    return { month, planned: round(planned), actual: month <= current ? round(actual) : null }
  })
  return { year, points, plannedYear: round(planned), plannedNow: round(plannedNow), actualNow: round(actual), gap: round(actual - plannedNow) }
}

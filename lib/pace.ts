/** Ritmo del mes: cuánto falta para la meta y a qué paso hay que ir hasta fin de mes. Puro, sin estado. */

export type MonthPace = {
  daysLeft: number // contando hoy
  remaining: number // US$ que faltan (0 si ya llegaste)
  perDay: number // US$ por día calendario, desde hoy
  perWeek: number
  hoursPerDay: number // 0 si no hay tarifa efectiva
  done: boolean
}

/** `today` = 'YYYY-MM-DD'. `hourRate` = tarifa efectiva (US$/h); 0 si no se conoce. */
export function monthPace(target: number, earned: number, today: string, hourRate = 0): MonthPace {
  const [y, m, d] = today.split('-').map(Number)
  const lastDay = new Date(y, m, 0).getDate()
  const daysLeft = Math.max(1, lastDay - d + 1)
  const remaining = Math.max(0, target - earned)
  const perDay = remaining / daysLeft
  return {
    daysLeft,
    remaining,
    perDay,
    perWeek: perDay * 7,
    hoursPerDay: hourRate > 0 ? perDay / hourRate : 0,
    done: target > 0 && remaining <= 0,
  }
}

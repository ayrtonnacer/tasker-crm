// Premio del día: un cofre por entrar, con una cantidad de gemas al azar. Es lo único al azar del juego y sólo da gemas
// (nunca monedas: ésas son dólares). El resultado depende de la fecha, así que recargar o abrir otro dispositivo no lo cambia.
import { rng, type LootState } from './loot'

/** Qué puede salir y con qué chance (en %). Es la tabla que se muestra. */
export const DAILY_ODDS: { gems: number; chance: number }[] = [
  { gems: 1, chance: 40 }, { gems: 2, chance: 30 }, { gems: 3, chance: 18 }, { gems: 5, chance: 9 }, { gems: 10, chance: 3 },
]

export function dailyPrize(date: string): number {
  let roll = rng(`premio:${date}`)() * 100
  for (const o of DAILY_ODDS) { if (roll < o.chance) return o.gems; roll -= o.chance }
  return DAILY_ODDS[0].gems
}

export const canClaimDaily = (state: LootState, today: string): boolean => !!state.gemsFrom && state.daily?.[today] === undefined

export const claimDaily = (state: LootState, today: string): LootState =>
  canClaimDaily(state, today) ? { ...state, daily: { ...(state.daily ?? {}), [today]: dailyPrize(today) } } : state

/** Cuánto falta para que cambien las misiones y el premio (a la medianoche). */
export function timeLeftToday(now: Date): string {
  const mins = 24 * 60 - (now.getHours() * 60 + now.getMinutes())
  return mins >= 60 ? `${Math.floor(mins / 60)} h` : `${mins} min`
}

import { describe, expect, it } from 'vitest'
import { DEFAULT_AVATAR, readAvatar } from '../avatar'
import { DAILY_ODDS, canClaimDaily, claimDaily, dailyPrize, timeLeftToday } from '../daily'
import { EMPTY_LOOT, GEM_RULES, addDays, gemBreakdown, mergeLoot, migrateLoot, unlockLevels, type LootState } from '../loot'

const D = '2026-03-10'
const base: LootState = { ...EMPTY_LOOT, gemsFrom: '2026-03-01' }

describe('premio del día', () => {
  it('las chances suman 100 y salen más o menos como se muestran', () => {
    expect(DAILY_ODDS.reduce((s, o) => s + o.chance, 0)).toBe(100)
    const n = 4000
    const got = new Map<number, number>()
    for (let i = 0; i < n; i++) { const g = dailyPrize(addDays('2026-01-01', i)); got.set(g, (got.get(g) ?? 0) + 1) }
    for (const o of DAILY_ODDS) expect(Math.abs(((got.get(o.gems) ?? 0) / n) * 100 - o.chance)).toBeLessThan(4)
  })
  it('uno por día; recargar o usar otro dispositivo no lo cambia ni lo duplica', () => {
    const a = claimDaily(base, D)
    const b = claimDaily(base, D)
    expect(a).toEqual(b)
    expect(canClaimDaily(a, D)).toBe(false)
    expect(claimDaily(a, D)).toBe(a)
    expect(canClaimDaily(a, addDays(D, 1))).toBe(true)
    const both = migrateLoot(JSON.parse(JSON.stringify(mergeLoot(a, b))))
    expect(gemBreakdown({}, both, D)).toMatchObject({ daily: dailyPrize(D), earned: dailyPrize(D) })
  })
  it('dice cuánto falta para el próximo', () => {
    expect(timeLeftToday(new Date(2026, 2, 10, 16, 0))).toBe('8 h')
    expect(timeLeftToday(new Date(2026, 2, 10, 23, 45))).toBe('15 min')
  })
})

describe('niveles', () => {
  it('los que ya tenías no pagan; los nuevos pagan una vez', () => {
    const first = unlockLevels(base, 3, D)
    expect(first.fresh).toEqual([])
    const up = unlockLevels(first.state, 4, D)
    expect(up.fresh).toEqual([4])
    expect(unlockLevels(up.state, 4, D).state).toBe(up.state)
    expect(gemBreakdown({}, migrateLoot(JSON.parse(JSON.stringify(up.state))), D).levels).toBe(GEM_RULES.level)
    expect(gemBreakdown({}, mergeLoot(up.state, up.state), D).levels).toBe(GEM_RULES.level)
  })
  it('un salto grande (importar o sincronizar) no paga', () => {
    const s = unlockLevels(unlockLevels(base, 1, D).state, 9, D)
    expect(s.fresh).toEqual([])
    expect(gemBreakdown({}, s.state, D).levels).toBe(0)
  })
})

it('el avatar guardado con piezas que no existen vuelve a las de siempre', () => {
  expect(readAvatar({ skin: 2, hair: 99, bg: 'x' })).toEqual({ ...DEFAULT_AVATAR, skin: 2 })
  expect(readAvatar(undefined)).toEqual(DEFAULT_AVATAR)
})

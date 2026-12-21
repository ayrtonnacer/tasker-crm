import { describe, expect, it } from 'vitest'
import { currentConstraint, stageOf } from '../constraint'
import type { Health, Signal } from '../health'

const sig = (id: string, level: Signal['level']): Signal => ({ id, level, title: id, detail: '' })
const health = (signals: Signal[]): Health => ({ level: 'warn', headline: '', signals, working: 1 })

describe('restricción', () => {
  it('cada señal cae en su eslabón', () => {
    expect(stageOf('sequia-abc')).toBe('trabajo')
    expect(stageOf('horas')).toBe('tiempo')
    expect(stageOf('baja-tarifa-x')).toBe('tarifa')
    expect(stageOf('cobrar-x')).toBe('cobro')
    expect(stageOf('techo')).toBe('cuidado')
  })

  it('gana la más grave y, si empatan, la de más arriba en la cadena', () => {
    expect(currentConstraint(health([sig('pagos', 'warn'), sig('horas', 'bad')]))?.stage).toBe('tiempo')
    const c = currentConstraint(health([sig('pagos', 'warn'), sig('tarifa-a', 'warn'), sig('pipeline', 'warn')]))
    expect(c?.stage).toBe('trabajo')
    expect(c?.more).toBe(2)
  })

  it('las sugerencias (info) no son una restricción', () => {
    expect(currentConstraint(health([sig('stack-ancla', 'info')]))).toBeNull()
  })
})

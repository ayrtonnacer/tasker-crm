// Teoría de restricciones aplicada a tus ingresos: la plata sale de una cadena (conseguir trabajo → tener horas →
// cobrar buena tarifa → que te paguen). Lo que más rinde es trabajar en el eslabón que hoy frena todo: la restricción.
// Se arma con las señales del semáforo (lib/health.ts), sin datos nuevos.
import type { Health, Signal } from './health'

export type Stage = 'trabajo' | 'tiempo' | 'tarifa' | 'cobro' | 'cuidado'

export const STAGES: Record<Stage, { label: string; question: string }> = {
  trabajo: { label: 'Conseguir trabajo', question: '¿Tenés plataformas con tareas y postulaciones en marcha?' },
  tiempo: { label: 'Horas de trabajo', question: '¿Llegás a las horas que querés trabajar?' },
  tarifa: { label: 'Tarifa', question: '¿Lo que te pagan por hora está por encima de tu piso?' },
  cobro: { label: 'Cobrar', question: '¿Te pagan lo que trabajaste, a tiempo?' },
  cuidado: { label: 'Cuidarte', question: '¿Trabajás sin pasarte de tu techo de horas ni de tu tope de facturación?' },
}

/** El orden de la cadena: si dos eslabones fallan igual, frena más el de más arriba. */
export const CHAIN: Stage[] = ['trabajo', 'tiempo', 'tarifa', 'cobro', 'cuidado']

/** A qué eslabón de la cadena pertenece una señal del semáforo. */
export function stageOf(id: string): Stage {
  if (/^(horas|superpuestas)$/.test(id)) return 'tiempo'
  if (/^(tarifa-|baja-tarifa-|concentracion$)/.test(id)) return 'tarifa'
  if (/^(pagos$|cobrar-)/.test(id)) return 'cobro'
  if (/^(techo|tope)$/.test(id)) return 'cuidado'
  return 'trabajo' // cuentas, sequía, postulaciones, exámenes, stack, radar, gente, pruebas, exclusividad
}

export type Constraint = { stage: Stage; signal: Signal; /** Otras alertas que también piden atención. */ more: number }

const weight = { bad: 0, warn: 1, info: 2 } as const

/** La restricción de hoy: la alerta más grave y, a igual gravedad, la del eslabón más arriba. null = nada frena. */
export function currentConstraint(health: Health): Constraint | null {
  const alerts = health.signals.filter((s) => s.level !== 'info')
  if (!alerts.length) return null
  const [top] = [...alerts].sort((a, b) => weight[a.level] - weight[b.level] || CHAIN.indexOf(stageOf(a.id)) - CHAIN.indexOf(stageOf(b.id)))
  return { stage: stageOf(top.id), signal: top, more: alerts.length - 1 }
}

// La tabla de "qué da cada cosa": una fila por acción, con su XP y sus gemas juntas. Sale de las reglas (XP_RULES y
// GEM_RULES), así lo que se muestra es lo que de verdad paga.
import { DAILY_ODDS } from './daily'
import { GEM_RULES, TASK_GEMS_PER_DAY } from './loot'
import { XP_RULES, type XpId } from './oficio'
import { ACTIVE_WEEK_GEMS, MONTH_GOAL_GEMS, MONTH_STEPS_GEMS, QUESTS_PER_CHEST_GEM, RETURN_GEMS } from './season'

export type PointRow = { label: string; note?: string; xp?: number; gems?: string }
export type PointGroup = { title: string; rows: PointRow[] }

/** Lo que además de XP da gemas. */
const ALSO_GEMS: Partial<Record<XpId, string>> = { tarea: `+${GEM_RULES.task}`, revision: `+${GEM_RULES.review}`, regreso: `+${RETURN_GEMS}` }
const LABEL: Partial<Record<XpId, { label: string; note?: string }>> = {
  tarea: { label: 'Registrar una tarea', note: `gemas por las primeras ${TASK_GEMS_PER_DAY} del día; desde la 6.ª, menos XP` },
}

export function pointGroups(): PointGroup[] {
  const row = (id: XpId): PointRow => {
    const r = XP_RULES.find((x) => x.id === id)!
    return { label: r.label, note: r.note, ...LABEL[id], xp: r.xp, gems: ALSO_GEMS[id] }
  }
  const daily: XpId[] = ['tarea', 'foco', 'arranque', 'seguimiento', 'pago', 'cobrado']
  const grow = XP_RULES.map((r) => r.id).filter((id) => !daily.includes(id) && id !== 'revision' && id !== 'regreso')
  const prizes = DAILY_ODDS.map((o) => o.gems)
  return [
    { title: 'Todos los días', rows: [
      ...daily.map(row),
      { label: 'Cumplir una misión', note: `las 3 del día suman ${GEM_RULES.allQuests} más`, gems: `+${GEM_RULES.quest}` },
      { label: 'Entrar a la app', note: 'el premio del día, al azar', gems: `+${Math.min(...prizes)} a ${Math.max(...prizes)}` },
    ] },
    { title: 'Crecer', rows: grow.map(row) },
    { title: 'La semana', rows: [
      row('revision'),
      { label: 'Cofre de una semana activa', note: `y 1 más cada ${QUESTS_PER_CHEST_GEM} misiones`, gems: `+${ACTIVE_WEEK_GEMS}` },
      row('regreso'),
    ] },
    { title: 'El mes', rows: [
      { label: 'Cofre de cada micro objetivo', note: `entre todos reparten ${MONTH_STEPS_GEMS}`, gems: `+${Math.floor(MONTH_STEPS_GEMS / 3)}` },
      { label: 'Cofre de la meta', gems: `+${MONTH_GOAL_GEMS}` },
    ] },
    { title: 'Una sola vez', rows: [
      { label: 'Nivel nuevo', gems: `+${GEM_RULES.level}` },
      { label: 'Insignia nueva', note: 'las grandes, el doble', gems: `+${GEM_RULES.badge}` },
    ] },
  ]
}

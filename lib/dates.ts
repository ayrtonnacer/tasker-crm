// Fechas AAAA-MM-DD en hora local.

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00`)
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Lunes de la semana de `date`: la clave de la semana (una revisión por semana). */
export function weekStart(date: string): string {
  const dow = new Date(`${date}T12:00:00`).getDay()
  return addDays(date, -((dow + 6) % 7))
}

/** Días enteros de `a` a `b`. */
export const daysBetween = (a: string, b: string): number => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000)

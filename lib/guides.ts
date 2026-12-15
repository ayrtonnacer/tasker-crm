// Guías del negocio: notas de la wiki que se reconocen por una etiqueta. La app sólo las enlaza (abre la nota); el texto vive en la wiki.
import { norm, type WikiNote } from './wiki'

export type Guide = { tag: string; title: string; help: string }

export const GUIDES: Guide[] = [
  { tag: 'estafas', title: 'Playbook anti-estafas', help: 'Cómo verificar una empresa o un reclutador antes de pasar datos, instalar algo o hacer un examen.' },
  { tag: 'sequia', title: 'Qué hago cuando me quedo sin tareas', help: 'Primero diagnosticar (falla técnica, proyecto pausado, calidad, perfil) y después decidir cuánto esperar.' },
  { tag: 'assessments', title: 'Cómo paso los assessments', help: 'Lo que aprendiste de los exámenes de cada plataforma: qué miran, cuánto tardan, errores a evitar.' },
  { tag: 'checklist-plataforma', title: 'Checklist de plataforma nueva', help: 'Qué mirar antes de postularte: dominio oficial, cómo y cuándo pagan, tarifas, reseñas, referidos.' },
  { tag: 'reglas', title: 'Reglas de cada plataforma', help: 'Uso de IA, otras plataformas, registro de horas, VPN y NDA de cada contrato. Un solo timer a la vez.' },
  { tag: 'cobros', title: 'Cobros e impuestos', help: 'Cómo cobra cada plataforma, a qué billetera, cuándo pasar los dólares a tu cuenta y qué hablar con el contador.' },
  { tag: 'rutina', title: 'Mi rutina de trabajo', help: 'Por dónde empezás el día, bloques de una sola plataforma, qué hacés si no hay tareas y el día de admin.' },
  { tag: 'fuentes', title: 'Mis fuentes de oportunidades', help: 'Subreddits, newsletters, Discords y agregadores que vale la pena mirar, y cada cuánto.' },
]

/** Nota de la wiki que hace de guía para esa etiqueta: la fijada, y si no, la editada más recientemente. */
export function findGuide(notes: WikiNote[], tag: string): WikiNote | null {
  const t = norm(tag)
  const hits = notes.filter((n) => n.tags.some((x) => norm(x) === t))
  return hits.sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.updated.localeCompare(a.updated))[0] ?? null
}

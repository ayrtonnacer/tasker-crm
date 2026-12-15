// ¿Es momento de buscar otra plataforma? Junta las señales de tus ingresos en un semáforo. Funciones puras.
import { IDLE_DAYS, MIN_ACCOUNTS, clientStatus, paymentClientId, paymentKind, projectStatus, type Client, type Payment, type Project, type Settings, type Task } from './game'
import { CONCENTRATION_LIMIT, clientTasks } from './finance'
import { lastWeekHours, overlaps, survival, trialStatus, unpaidWork, yearIncome } from './stack'
import { addDays, daysBetween, entrySeconds, openProcesses, statusDate } from './pipeline'
import { radarRanking, staleContacts, troubledPlatforms } from './radar'
import type { Contact, Signal as RadarSignal } from './game'

export type Level = 'ok' | 'warn' | 'bad'

export type Signal = {
  id: string
  /** info no cambia el semáforo: es una sugerencia. */
  level: 'info' | 'warn' | 'bad'
  title: string
  detail: string
  /** Texto para mandar al backlog como pendiente. */
  todo?: string
  /** Etiqueta de la guía de la wiki que ayuda con esta señal (ver lib/guides.ts). */
  guide?: string
  /** Cambio de etapa de una plataforma que se sugiere. */
  fix?: { type: 'pause' | 'activate'; clientId: string; label: string }
}

export type Health = { level: Level; headline: string; signals: Signal[]; working: number }

const RECENT = 14
const RATE_WINDOW = 60
const WAIT_ALERT = 7
const LATE_PAYMENT = 14
const MIN_RATE_SECONDS = 2 * 3600
const EXAM_ALERT = 7
/** Días de trabajo sin cobrar a partir de los que avisa (los pagos suelen ser semanales o quincenales). */
const UNPAID_ALERT = 21

type Input = { clients: Client[]; projects: Project[]; tasks: Task[]; payments: Payment[]; today: string; settings: Settings; contacts?: Contact[]; radar?: RadarSignal[] }

const r1 = (n: number) => Math.round(n * 10) / 10
const r2 = (n: number) => Math.round(n * 100) / 100
/** Decimales con coma, como en el resto de la app. */
const num = (n: number) => String(n).replace('.', ',')
const hrs = (s: number) => `${num(r1(s / 3600))} h`

export function incomeHealth({ clients, projects, tasks, payments, today, settings, contacts = [], radar = [] }: Input): Health {
  // Un dispositivo nuevo, sin plataformas ni tareas, no tiene nada que evaluar.
  if (clients.length === 0 && tasks.length === 0) return { level: 'ok', headline: 'Todavía no hay datos para evaluar', signals: [], working: 0 }

  const signals: Signal[] = []
  const from = addDays(today, -(RECENT - 1))
  const projectsOf = (c: Client) => projects.filter((p) => p.clientId === c.id)
  const tasksOf = (c: Client) => {
    const ids = new Set(projectsOf(c).map((p) => p.id))
    return tasks.filter((t) => (t.projectId ? ids.has(t.projectId) : t.client === c.name))
  }
  const lastDate = (ts: Task[]) => ts.reduce((m, t) => (t.date > m ? t.date : m), '')

  // 1. Cuántas plataformas te dieron trabajo en las últimas dos semanas.
  const working = clients.filter((c) => tasksOf(c).some((t) => t.date >= from && t.date <= today))
  const pipelineCount = openProcesses(clients, projects)
  if (working.length < MIN_ACCOUNTS) {
    const none = working.length === 0
    signals.push({
      id: 'cuentas',
      level: none ? 'bad' : 'warn',
      title: none ? `Ninguna plataforma te dio trabajo en ${RECENT} días` : `Sólo ${working.length} plataforma${working.length === 1 ? '' : 's'} con trabajo en ${RECENT} días`,
      detail: `Conviene tener al menos ${MIN_ACCOUNTS}: las plataformas de AI training se quedan sin tareas de un día para el otro.`,
      todo: 'Postularme a 2 proyectos o plataformas nuevas',
      guide: 'sequia',
    })
  }
  // 2. Siempre buscando: procesos abiertos (postulaciones, exámenes, plataformas aplicadas). Si te falta trabajo es alerta; si no, sugerencia.
  const minProc = settings.minProcesses ?? 3
  if (minProc > 0 && pipelineCount < minProc) {
    signals.push({
      id: 'pipeline',
      level: working.length < MIN_ACCOUNTS ? 'warn' : 'info',
      title: pipelineCount === 0 ? 'No tenés postulaciones en curso' : `Tenés ${pipelineCount} postulaci${pipelineCount === 1 ? 'ón' : 'ones'} en curso y te conviene tener ${minProc}`,
      detail: 'Los exámenes y las respuestas tardan días o semanas: con procesos abiertos, si una cuenta se queda sin tareas ya tenés con qué reemplazarla.',
      todo: `Postularme a ${Math.max(2, minProc - pipelineCount)} proyectos o plataformas esta semana`,
      guide: 'checklist-plataforma',
    })
  }

  // 3. Plataformas "activas" que se quedaron sin tareas; y pausadas que volvieron a andar.
  for (const c of clients) {
    const st = clientStatus(c)
    const last = lastDate(tasksOf(c)) || c.since || ''
    if (st === 'activo' && last && daysBetween(last, today) >= IDLE_DAYS) {
      signals.push({ id: `sequia-${c.id}`, level: 'warn', title: `${c.name}: ${daysBetween(last, today)} días sin tareas`, detail: 'Figura como activa pero no la estás usando. Pasarla a En pausa te muestra con cuántas cuentas contás de verdad.', fix: { type: 'pause', clientId: c.id, label: 'Pasar a En pausa' }, guide: 'sequia' })
    }
    if (st === 'pausado') {
      const l = lastDate(tasksOf(c))
      if (l && daysBetween(l, today) <= 7) signals.push({ id: `revive-${c.id}`, level: 'info', title: `${c.name}: taskeaste hace poco`, detail: 'Está En pausa pero tiene trabajo reciente.', fix: { type: 'activate', clientId: c.id, label: 'Pasar a Activo' } })
    }
  }

  // 4. Horas por semana contra tu meta (sólo con al menos dos semanas de historia).
  const first = tasks.reduce((m, t) => (!m || t.date < m ? t.date : m), '')
  if (settings.weeklyHours > 0 && first && daysBetween(first, today) >= RECENT) {
    const secs = tasks.filter((t) => t.date >= from && t.date <= today).reduce((s, t) => s + t.seconds, 0)
    const weekly = secs / 3600 / (RECENT / 7)
    const ratio = weekly / settings.weeklyHours
    if (ratio < 0.7) signals.push({ id: 'horas', level: ratio < 0.4 ? 'bad' : 'warn', title: `Trabajás ${num(r1(weekly))} h por semana y querías ${settings.weeklyHours} h`, detail: `Promedio de las últimas dos semanas. Si es por falta de tareas, hace falta otra plataforma; si es por falta de foco, ayuda planificar el día.` })
  }

  // 5. Tarifa efectiva baja: lo ganado ÷ todas las horas puestas en la plataforma, exámenes incluidos.
  if (settings.rateFloor > 0) {
    const since = addDays(today, -(RATE_WINDOW - 1))
    for (const c of clients) {
      const ts = tasksOf(c).filter((t) => t.date >= since && t.date <= today)
      const seconds = ts.reduce((s, t) => s + t.seconds, 0)
      if (seconds < MIN_RATE_SECONDS) continue
      const extra = payments.filter((p) => p.paid && paymentKind(p) !== 'payout' && p.date >= since && p.date <= today && paymentClientId(p, projects) === c.id).reduce((s, p) => s + p.amount, 0)
      const rate = r2((ts.reduce((s, t) => s + t.amount, 0) + extra) / (seconds / 3600))
      if (rate >= settings.rateFloor) continue
      const entry = projectsOf(c).reduce((s, p) => s + entrySeconds(p, tasks), 0)
      signals.push({ id: `tarifa-${c.id}`, level: 'warn', title: `${c.name}: te rinde ${num(rate)} US$/h y tu piso es ${settings.rateFloor}`, detail: `Últimos ${RATE_WINDOW} días, contando todas las horas${entry > 0 ? ` (${hrs(entry)} fueron de exámenes y onboarding antes de entrar)` : ''}. Revisá si conviene seguir o priorizar otra plataforma.`, todo: `Revisar si me conviene seguir en ${c.name}` })
    }
  }

  // 6. Demasiado de una sola plataforma: alerta si además, sin ella, no cubrís tus gastos fijos (prueba de supervivencia).
  const surv = survival(clients, projects, tasks, payments, today, settings.fixedCosts ?? 0)
  if (surv && surv.top.pct > CONCENTRATION_LIMIT && surv.covers !== true) {
    signals.push({
      id: 'concentracion',
      level: 'warn',
      title: `${surv.top.pct}% de lo que ganaste en 90 días viene de ${surv.top.name}`,
      detail: surv.covers === false
        ? `Sin ${surv.top.name} te quedarían unos US$ ${num(Math.round(surv.monthlyRest))} por mes y tus gastos fijos son US$ ${num(settings.fixedCosts)}. Si se cae, no llegás.`
        : 'Si se cae, se cae casi todo. Cargá tus gastos fijos abajo para saber si con el resto llegás.',
      todo: 'Sumar una plataforma para repartir ingresos',
      guide: 'sequia',
    })
  }

  // 6b. Un solo timer a la vez: horas facturables que se pisan (la misma hora cobrada dos veces).
  const over = overlaps(tasks, addDays(today, -29), today)
  if (over.length) {
    const o = over[0]
    signals.push({
      id: 'superpuestas',
      level: 'bad',
      title: `${over.length} registro${over.length === 1 ? '' : 's'} con horas superpuestas en 30 días`,
      detail: `Por ejemplo el ${o.date.split('-').reverse().join('/')}: “${o.a.name}” (${o.a.client}) y “${o.b.name}” (${o.b.client}) se pisan ${o.minutes} min. Facturar la misma hora a dos plataformas es causa de descuento y de baja: corregí las horas en Tareas.`,
      guide: 'reglas',
    })
  }

  // 6c. Techo de horas: cansado bajás calidad, y con baja calidad perdés los proyectos buenos.
  if ((settings.maxWeeklyHours ?? 0) > 0) {
    const week = lastWeekHours(tasks, today)
    if (week > settings.maxWeeklyHours) signals.push({ id: 'techo', level: 'warn', title: `Trabajaste ${num(week)} h en 7 días y tu techo es ${settings.maxWeeklyHours} h`, detail: 'Seis meses constantes rinden más que tres a fondo y después quemado. Tu puntaje de calidad es lo que te da acceso a los proyectos mejor pagos.' })
  }

  // 6d. Plataformas a prueba: el objetivo y la fecha de salida que te pusiste antes de sumarlas.
  for (const c of clients) {
    if (!['activo', 'pausado'].includes(clientStatus(c))) continue
    const t = trialStatus(c, clientTasks(c, projects, tasks), today)
    if (!t?.due) continue
    signals.push(t.met
      ? { id: `prueba-${c.id}`, level: 'info', title: `${c.name} pasó la prueba: ${num(t.avg)} h por semana (pediste ${num(t.minHours)})`, detail: 'Llegó la fecha de salida y cumplió. Sacale la fecha de la ficha o poné otra.' }
      : { id: `prueba-${c.id}`, level: 'warn', title: `${c.name} no cumplió tu objetivo: ${num(t.avg)} h por semana y pediste ${num(t.minHours)}`, detail: 'Llegó la fecha de salida que le pusiste. Dejarla también es una opción: el tiempo que te saca lo podés poner en una que rinda.', todo: `Decidir si dejo ${c.name}` })
  }

  // 6e. Reglas del contrato: si una plataforma limita trabajar en otras y tenés otras con trabajo.
  for (const c of clients.filter((x) => clientStatus(x) === 'activo' && (x.others === 'limitado' || x.others === 'no'))) {
    const rest = working.filter((w) => w.id !== c.id)
    if (rest.length) signals.push({ id: `exclusiva-${c.id}`, level: 'info', title: `${c.name} ${c.others === 'no' ? 'pide exclusividad' : 'limita otras plataformas'} y trabajás en ${rest.map((w) => w.name).join(', ')}`, detail: 'Releé esa cláusula del contrato y, si no está clara, preguntá por escrito cómo la interpretan.', guide: 'reglas' })
  }

  // 6e'. Composición del stack: un Earner que paga bien y un Ancla para cuando se seca (sólo si ya les pusiste rol).
  const active = clients.filter((c) => clientStatus(c) === 'activo')
  if (active.some((c) => c.role)) {
    const has = (r: string) => active.some((c) => c.role === r)
    if (!has('ancla')) signals.push({ id: 'stack-ancla', level: 'info', title: 'No tenés una plataforma Ancla', detail: 'Es la de volumen estable, aunque pague menos: la que abrís cuando tu Earner está sin tareas.', todo: 'Postularme a una plataforma Ancla', guide: 'checklist-plataforma' })
    if (!has('earner')) signals.push({ id: 'stack-earner', level: 'info', title: 'No tenés una plataforma Earner', detail: 'Es tu motor: buena tarifa y volumen. Sin ella dependés de lo esporádico o de lo que paga poco.', todo: 'Postularme a un rol de buena tarifa (código, experto)', guide: 'checklist-plataforma' })
  }

  // 6f. Saldo sin cobrar: si te desactivan la cuenta, es lo primero que se pierde.
  for (const c of clients) {
    const u = unpaidWork(c, projects, tasks, payments, today)
    if (u && u.days > UNPAID_ALERT) signals.push({ id: `cobrar-${c.id}`, level: 'warn', title: `${c.name}: US$ ${num(u.amount)} trabajados sin cobrar desde hace ${u.days} días`, detail: 'Es lo trabajado después del último pago que registraste. Si ya te pagaron, registralo en Pagos; si no, reclamalo.', todo: `Revisar el pago de ${c.name}`, guide: 'cobros' })
  }

  // 6g. Tope anual de facturación (monotributo u otro régimen).
  if ((settings.taxCap ?? 0) > 0) {
    const y = yearIncome(tasks, payments, today)
    const pct = Math.round((y.amount / settings.taxCap) * 100)
    if (pct >= 80) signals.push({ id: 'tope', level: pct >= 100 ? 'bad' : 'warn', title: `Facturaste el ${pct}% de tu tope anual en 12 meses`, detail: `US$ ${num(Math.round(y.amount))}${y.real ? ' cobrados' : ' estimados por horas'} de US$ ${num(settings.taxCap)}. Hablalo con tu contador antes de pasarte: recategorizar o cambiar de régimen.`, todo: 'Consultar con el contador por el tope de facturación', guide: 'cobros' })
  }

  // 7. Postulaciones que llevan demasiado esperando: preguntá.
  for (const p of projects.filter((x) => projectStatus(x) === 'espera')) {
    const since = statusDate(p, 'espera')
    if (since && daysBetween(since, today) >= WAIT_ALERT) signals.push({ id: `espera-${p.id}`, level: 'info', title: `${p.name}: ${daysBetween(since, today)} días esperando resultado`, detail: 'Escribile a soporte o revisá el panel de la plataforma.' })
  }

  // 8. Exámenes que quedaron sin hacer.
  for (const p of projects.filter((x) => projectStatus(x) === 'examen')) {
    const since = statusDate(p, 'examen')
    if (since && daysBetween(since, today) >= EXAM_ALERT) signals.push({ id: `examen-${p.id}`, level: 'info', title: `${p.name}: el examen está pendiente hace ${daysBetween(since, today)} días`, detail: 'Los cupos de los proyectos se llenan: hacelo o descartalo.', todo: `Hacer el examen de ${p.name}`, guide: 'assessments' })
  }

  // 9. La tarifa de un proyecto bajó en los últimos 60 días.
  for (const p of projects) {
    const last = p.rateChanges?.[p.rateChanges.length - 1]
    if (last && (p.billing ?? 'hora') === 'hora' && last.to < last.from && daysBetween(last.date, today) <= RATE_WINDOW) {
      const owner = clients.find((c) => c.id === p.clientId)
      signals.push({ id: `baja-tarifa-${p.id}`, level: 'warn', title: `${p.name}: la tarifa bajó de ${num(last.from)} a ${num(last.to)} US$/h`, detail: 'Pagar menos por el mismo trabajo suele anticipar el cierre del proyecto o una baja general.', todo: `Buscar reemplazo para ${p.name}${owner ? ` (${owner.name})` : ''}` })
    }
  }

  // 10. Radar: plataformas tuyas con señales malas y gente sin revisar.
  for (const r of troubledPlatforms(radarRanking({ clients, contacts, signals: radar, today }))) {
    signals.push({ id: `radar-${r.key}`, level: 'warn', title: `${r.name}: ${r.negative} señales malas en 30 días`, detail: 'Bajas de tarifa, despidos o pagos atrasados que anotaste en el radar. Que no te agarre sin otra cuenta.', todo: `Sumar una plataforma por si ${r.name} se cae`, guide: 'checklist-plataforma' })
  }
  const stale = staleContacts(contacts, today)
  if (stale.length) signals.push({ id: 'gente', level: 'info', title: `${stale.length} persona${stale.length === 1 ? '' : 's'} del radar sin revisar hace un mes`, detail: 'Mirá a qué plataformas se movió tu gente: es la señal más temprana de dónde hay trabajo.', todo: 'Revisar en LinkedIn a dónde se movió mi gente' })

  // 11. Pagos que no llegaron.
  const late = payments.filter((p) => !p.paid && p.amount > 0 && p.date && daysBetween(p.date, today) > LATE_PAYMENT)
  if (late.length) signals.push({ id: 'pagos', level: 'warn', title: `${late.length} pago${late.length === 1 ? '' : 's'} sin cobrar hace más de ${LATE_PAYMENT} días`, detail: `Suman US$ ${num(r2(late.reduce((s, p) => s + p.amount, 0)))}. Reclamalo antes de seguir trabajando para esa plataforma.`, todo: 'Reclamar pagos atrasados' })

  const level: Level = signals.some((s) => s.level === 'bad') ? 'bad' : signals.some((s) => s.level === 'warn') ? 'warn' : 'ok'
  const headline = level === 'bad' ? 'Buscá otra plataforma esta semana' : level === 'warn' ? 'Conviene sumar postulaciones' : 'No hace falta buscar otra plataforma'
  const order = { bad: 0, warn: 1, info: 2 }
  return { level, headline, signals: signals.sort((a, b) => order[a.level] - order[b.level]), working: working.length }
}

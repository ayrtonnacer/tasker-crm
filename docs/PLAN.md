# Plan: el CRM como corazón del negocio de tasker / AI trainer

Plan de trabajo para que un agente (o vos) lo ejecute fase por fase. Cada fase se puede subir sola: deja la app andando, con `pnpm typecheck` y `pnpm test` en verde.

## Para qué existe el CRM

Responder todos los días cinco preguntas, con la menor fricción posible:

1. **¿Qué hago ahora?** Lo resuelven el Backlog y "Tu próxima tarea" (ya están).
2. **¿Cómo voy?** Horas, ingresos, pagos y metas (ya están).
3. **¿Tengo que buscar otra plataforma?** El semáforo (está, se amplía en la Fase 2).
4. **¿Dónde está la próxima oportunidad?** El Radar: gente, señales y plataformas por probar (Fase 1).
5. **¿Qué aprendí y qué cuento?** La wiki y, más adelante, el contenido para tu marca personal (Fases 5 y 7).

## Regla para no hacer una ensalada: un dato, un lugar

| Si es… | Va en | Ejemplos |
|---|---|---|
| Algo que vas a **releer** | Wiki (general, plataforma o proyecto) | Playbook anti-estafas, guía para cuando te quedás sin tareas, cómo pasar assessments, fuentes, instrucciones de un proyecto |
| Un **hecho con fecha** | Registro: tareas y memos (lo que hiciste) y señales (lo que pasó afuera) | "Juan se pasó a Mercor", "Outlier bajó la tarifa de X" |
| Un **dato operativo** | Plataformas, proyectos, postulaciones y gente | Tarifa, etapa, links, pagos, plataforma actual de un contacto |
| Un **número** | Se calcula, nunca se tipea | Semáforo, estadísticas, embudo, ranking del radar |
| Algo **efímero** | No se guarda | Noticias: si importa, se convierte en señal con un clic |
| Algo para **hacer** | Backlog | "Postularme a Mercor", "Assessment de Alignerr" |

Las demás secciones muestran referencias (chips, contadores, links) y nunca copias.

---

## Fase 1: Radar (gente y señales)

Sirve para enterarte de oportunidades antes de necesitarlas. Es tu idea del *copy trading* con los ex compañeros de Scale.

### 1.1 Modelo de datos (`lib/game.ts`)
- [x] El tipo `Contact`: `{ id, name, url?, platformId?, platformName?, note?, checkedAt?, history?: { platform: string; date: string }[] }`. Guarda la plataforma actual y los cambios con fecha.
- [x] El tipo `Signal`: `{ id, date, kind, clientId?, platformName?, title, url?, note?, contactId? }`, con `kind` en `'gente' | 'tarifa' | 'despidos' | 'oportunidad' | 'pagos' | 'estafa' | 'otro'`.
- [x] Usar el estado de plataforma `vista` como "en el radar": plataformas que todavía no probaste. No hace falta un tipo nuevo.
- [x] Constantes: `CONTACT_STALE_DAYS = 30` y `SIGNAL_WINDOW_DAYS = 30`.

### 1.2 Lógica pura (`lib/radar.ts` + `lib/__tests__/radar.test.ts`)
- [x] `moveContact(contact, platform, today)` actualiza la plataforma, agrega el cambio a `history` y devuelve también la `Signal` de tipo `gente`. Si es la misma plataforma, no hace nada.
- [x] `staleContacts(contacts, today)`: los contactos que hace más de 30 días que no revisás.
- [x] `radarRanking({ clients, contacts, signals, today })`: por plataforma, cuántos contactos hay ahí, cuántas señales hubo en los últimos 30 días (positivas y negativas) y si ya estás en ella. Ordena primero las que no probaste y tienen más señales positivas.
- [x] `signalTone(kind)`: `oportunidad` y `gente` suman, mientras que `despidos`, `tarifa`, `pagos` y `estafa` restan.
- [x] Tests: cambio de plataforma, contactos vencidos, ranking y empates.

### 1.3 Guardado y sincronización
- [x] Estado `contacts` y `signals` en `app/page.tsx`, guardado en `localStorage` (`tiempo-oro-v1`). Si el dato viejo no los tiene, arrancan vacíos.
- [x] `lib/sync.ts`: serializarlos en el bloque `tasker:data`, una línea JSON por ítem, igual que los proyectos. Que un `.md` viejo sin estos campos se siga leyendo.
- [x] `lib/backup.ts` y `lib/export.ts`: incluirlos.
- [x] Tests de ida y vuelta en sync y backup.

### 1.4 UI: pestaña "Radar" en Plataformas (`components/tracker/radar-view.tsx`)
- [x] **Gente:** lista con nombre, link, plataforma actual y "revisado hace N días". Botones "Revisé" (actualiza `checkedAt`) y "Se mudó a…" (llama a `moveContact`). Los vencidos van arriba.
- [x] **Señales:** formulario corto (tipo, plataforma, título, link) y lista por fecha. Cada señal tiene "Al backlog", que crea un `PlanItem` del tipo "Revisar X".
- [x] **Plataformas en el radar:** el ranking, con "Postularme", que crea la plataforma en `vista`, la postulación en `postulado` y la tarea en el backlog.
- [ ] Chip en la tarjeta de cada plataforma: "3 contactos · 2 señales".
- [x] Estilos en `app/globals.css`, para claro y oscuro.

### 1.5 Cierre
- [x] Documentar `lib/radar.ts` en `CLAUDE.md`.
- [x] Revisión visual con Playwright (datos de prueba sólo en el test).

## Fase 2: Semáforo 2.0 (señales accionables)

Que cada alerta diga qué hacer y cree la tarea con un clic.

### 2.1 Historial de tarifa
- [x] `Project.rateHistory?: { rate: number; date: string }[]`, que se registra al editar la tarifa. Los datos viejos se leen sin historial.
- [ ] Mostrar el historial en el modal del proyecto.

### 2.2 Señales nuevas (`lib/health.ts` + tests)
- [x] `pipeline`: menos de 3 postulaciones abiertas, con la acción "Postulate a 2 o 3 esta semana". Usa la regla de la comunidad: con menos de 3 procesos activos, postulate a 5.
- [x] `baja-tarifa-<id>`: la tarifa de un proyecto bajó respecto de la anterior (warn).
- [x] `radar-<id>`: una plataforma donde vos trabajás acumula 2 o más señales negativas en 30 días (warn). Ejemplos: despidos, pagos o baja de tarifa.
- [x] `gente`: contactos sin revisar hace más de 30 días (info, con "Revisar gente").
- [x] `examen-<id>`: postulaciones en `examen` desde hace más de 7 días sin hacerlo (info).
- [x] Revisar los textos: cada señal tiene título, explicación de una línea y acción.

### 2.3 Ajustes
- [x] En `Settings`: `minProcesses` (3), editable; `idleDays` (14) sigue fijo por ahora, editables en el panel de salud. Se guardan sólo en localStorage, como `rateFloor`.

## Fase 3: Revisión semanal (el ritual "siempre buscando")

Treinta minutos por semana que mantienen todo vivo sin pensar.

### 3.1 Lógica (`lib/review.ts` + tests)
- [x] `weeklyReview(state, today)` arma la lista de pasos con su estado:
  1. Semáforo: nivel y señales.
  2. Gente por revisar.
  3. Señales nuevas de la semana.
  4. Postulaciones que esperan resultado.
  5. Pagos pendientes.
  6. Meta de la semana que viene (horas y postulaciones).
- [x] `reviewDue(lastReview, today, weekday)`: la revisión vence el día elegido (domingo por defecto).
- [x] La fecha de la última revisión se guarda (por ahora sólo en este navegador, como los ajustes). Pendiente: sincronizarla y un memo con el resumen.

### 3.2 UI
- [x] Tarjeta en Inicio "Revisión semanal pendiente" cuando vence, que abre un modal paso a paso. Cada paso tiene sus botones de acción (revisar contacto, cargar señal, pasar al backlog) y "Listo".
- [x] Al terminar, guarda la fecha y muestra un resumen: "Agregaste 3 tareas, 2 señales".

## Fase 4: Noticias configurables (fuentes → señales)

### 4.1 Lector de feeds
- [x] `lib/news.ts`: un parser genérico de RSS y Atom (título, link, fecha, resumen) con tests sobre XML de ejemplo. El parser HTML de Anthropic se mantiene como una fuente más.
- [x] `app/api/news/route.ts`: recibe la lista de feeds (`?feeds=` o POST), con timeout, caché y límite de cantidad. Sólo acepta `https://`.
- [x] En `Settings`: `newsFeeds: { url, label }[]`, editable. Arranca con las fuentes de Anthropic de hoy y no se agregan otras solas.

### 4.2 UI
- [x] El panel de noticias muestra tus fuentes, con un filtro por fuente.
- [x] Botón "→ señal" en cada noticia: abre el formulario de señal ya completado con título, link y fecha.
- [ ] Cargar a mano tus feeds (Breaking Even, aitrainer.work en Buttondown, subreddits con `/.rss`): yo no pude verificarlos desde acá. No hay feeds precargados.

## Fase 5: Wiki como manual del negocio

### 5.1 Contenido (lo hacés vos, la app sólo facilita)
- [ ] (Tuyo) Importar desde Notion, con el importador que ya existe: "Playbook anti-estafas", "Playbook de búsqueda laboral", "Fuentes para mi agente de noticias", "Ai trainers en LinkedIn".
- [ ] (Tuyo) Notas nuevas para escribir: "Guía para cuando me quedo sin tareas" (diagnóstico antes de decidir), "Cómo paso assessments" y "Checklist para una plataforma nueva" (verificar el dominio, cómo pagan, referidos).

### 5.2 Conexiones (sin copiar texto)
- [x] Etiquetas fijas, en `lib/guides.ts`: `estafas`, `sequia`, `assessments`, `checklist-plataforma`, `fuentes`.
- [x] En el Radar, "Mis guías": abre la nota de cada guía o crea una vacía con su etiqueta.
- [x] En el semáforo, cada señal puede abrir la nota de guía que le corresponde (por ejemplo, la sequía abre la guía de cuando te quedás sin tareas), si existe.

## Fase 6: Menos fricción (captura en un gesto)

### 6.1 Captura rápida con prefijos
- [x] En la captura de Inicio:
  - `s: título @Plataforma #tipo url` → señal (oportunidad por defecto; `#tarifa`, `#despidos`, `#pagos`, `#estafa`, `#gente`, `#otro`).
  - `g: nombre @Plataforma url` → persona (`_` en la plataforma es un espacio: `@Scale_AI`).
  - Sin prefijo → backlog, como hoy.
- [x] La lógica va en `lib/capture.ts`, con tests.

### 6.2 Extensión de Chrome
- [x] En un perfil de LinkedIn: botón "Guardar en el radar" que manda `{ tasker: "cmd" }` con nombre y URL. En cualquier página: "Guardar como señal".
- [x] Subir la versión en `extension/manifest.json` y `EXT_LATEST` en `lib/focus.ts`, y actualizar `extension/README.md`.

### 6.3 Inicio como centro de mando (orden final)
1. Timer y próxima tarea.
2. Backlog de hoy.
3. Revisión semanal, si vence.
4. Semáforo.
5. Lo nuevo del radar (resumen de una línea).
6. Semana e ingresos.
7. Noticias.

- [ ] Dividir `app/page.tsx`, que es muy grande, moviendo el estado a hooks (`lib/use-store.ts`) sin cambiar el formato guardado.

## Fase 7: Marca personal y contenido (más adelante, sólo diseño ahora)

- [x] Una entidad `ContentIdea { id, date, title, source (señal / nota / tarea), status: idea | guion | grabado | publicado, url? }`. Es un registro con fecha, no va en la wiki.
- [x] "→ idea de contenido" desde una señal o una nota: lo que aprendés del mercado es material para tu marca.
- [ ] (Pendiente) Integración con code-reel-studio: exportar una idea con su snippet o guion en un formato que ese proyecto lea.
- [ ] (Pendiente, sesión aparte) Publicación automática: decidir el canal (LinkedIn o Instagram) y la herramienta. Es fuera de la app y con credenciales, así que va en una sesión aparte.
- [x] Métrica: publicadas en 30 días y por semana (arriba de la pestaña Contenido; falta llevarla a Estadísticas).

## Fase 8: Calidad (en cada fase)

- [ ] Lógica en `lib/` con tests en `lib/__tests__/`. Los componentes sólo muestran.
- [ ] `pnpm typecheck` y `pnpm test` antes de cada commit.
- [ ] Revisión visual con Playwright de las pantallas tocadas, sin datos de ejemplo en la app.
- [ ] Mantener `CLAUDE.md` al día con cada archivo nuevo de `lib/`.
- [ ] Un commit por fase, en el branch de trabajo; a `main` sólo con tu ok.

---

## Fase 9: Estructura del stack (según el Mapa de supervivencia y la Guía)

Sale de los dos documentos de diciembre y noviembre de 2026. Lo que ya cubría el semáforo (cuentas con trabajo, sequía de 14 días, horas contra la meta, tarifa efectiva contra el piso, pagos atrasados, menos de 3 postulaciones) quedó igual.

- [x] Rol de cada plataforma en el stack: Earner, Ancla o Unicornio (`Client.role`). Se elige en la ficha y se ve como chip en la lista. El semáforo sugiere un Ancla o un Earner si te falta, pero sólo cuando ya usás roles.
- [x] Reglas del contrato en la ficha: uso de IA, si permite otras plataformas y con qué registra horas (`ai`, `others`, `tracker`). Si una limita otras plataformas y trabajás en otras, el semáforo avisa. El detalle va en la guía `reglas`.
- [x] Objetivo y fecha de salida (`Client.trial`): "si para esa fecha no me da N horas por semana, la dejo". Al llegar la fecha, el semáforo dice si cumplió.
- [x] Rutina de la mañana en Inicio, "Por dónde empezar hoy":
  - Muestra las plataformas activas de la que mejor paga a la que menos, con sus reglas a la vista.
  - Botones Entrar y Taskear, este último elige el proyecto en el timer.
  - "Sin tareas" marca el día (`Client.emptyDays`). Si ninguna tiene tareas, sugiere aprender o descansar.
- [x] Volumen confiable en la ficha: porcentaje de días con tareas (contra los días marcados sin tareas) y semanas sin tareas en los últimos 3 meses.
- [x] Un solo timer a la vez: el semáforo se pone en rojo con horas facturables superpuestas en 30 días.
- [x] Techo de horas por semana (`Settings.maxWeeklyHours`) para no quemarte.
- [x] Prueba de supervivencia (`Settings.fixedCosts`): la concentración arriba del 60% sólo avisa si, sin esa plataforma, no cubrís tus gastos fijos (o si todavía no los cargaste).
- [x] Saldo sin cobrar: trabajo de más de 21 días después del último pago registrado de esa plataforma.
- [x] Tope anual de facturación (`Settings.taxCap`, por ejemplo el de tu categoría de monotributo en US$): avisa al 80% de lo cobrado en 12 meses.
- [x] Revisión semanal, paso de pagos: retirar el saldo de las billeteras y pasar los dólares a la cuenta en USD (hay 20 días hábiles).
- [x] Guías nuevas en la wiki: `reglas`, `cobros` y `rutina`.
- [x] Métodos de pago Deel y Stripe.
- [ ] Vos: importar el Mapa y la Guía a la wiki (Wiki → Importar, o una nota por sección) con las etiquetas `reglas`, `cobros`, `rutina`, `sequia` y `assessments`, para que los botones "Guía" abran tu texto.
- [ ] Vos: cargar rol, reglas y fecha de salida en cada plataforma, y en el semáforo tus gastos fijos, techo y tope.

## Decisiones tuyas (antes o durante)

1. **Día de la revisión semanal:** se propone el domingo.
2. **Gente:** ¿sólo ex compañeros o también "referentes" (AI trainers que seguís)? Se propone las dos cosas, con una etiqueta.
3. **Feeds:** cuáles cargás primero. Se pueden agregar después.
4. **Fase 7:** cuándo arrancarla. Se propone después de usar el Radar 2 o 3 semanas.

## Orden sugerido

Fase 1 → Fase 2 → Fase 3 → Fase 6.1 → Fase 4 → Fase 5 → Fase 6.2 y 6.3 → Fase 7.

Las fases 1 a 3 son las que te dan señales y acciones; el resto baja la fricción y suma fuentes.

## De dónde sale cada cosa

- **De tus notas de Notion:** el copy trading de ex compañeros, el benchmark activo/pasivo y el agente de noticias, las fuentes del agente de noticias y de carrera, y el playbook anti-estafas.
- **De la investigación (diciembre de 2026, sólo resúmenes de buscador):**
  - El umbral de unos 14 días sin tareas (un solo blog, sin verificar).
  - La regla de "menos de 3 procesos activos" (un post de DEV).
  - Las bajas de tarifa y los despidos sin aviso como señales.
  - Los agregadores: aitrainer.work y Breaking Even.
  - Los tips de la comunidad overemployed: proteger la fuente principal y elegir trabajos asíncronos.

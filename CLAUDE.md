# Tasker CRM

App Next.js 16 (App Router) + React 19 + Tailwind 4 para registrar tiempo, plataformas (clientes), pagos y metas de taskers/freelancers. Textos de la UI en español rioplatense (voseo).

## Comandos
- `pnpm dev` / `pnpm build`
- `pnpm typecheck` y `pnpm test` (vitest): correr ambos antes de commitear.

## Cómo está armado
- `app/page.tsx`: estado de toda la app y pestañas. Los datos viven en `localStorage` (clave `tiempo-oro-v1`, se mantiene por compatibilidad: no renombrarla).
- `lib/game.ts`: tipos y reglas de negocio (tareas, proyectos, facturación). `lib/finance.ts`, `lib/stats.ts`, `lib/activity.ts`: cálculos puros.
- `lib/sync.ts` + `lib/use-sync.ts`: sincronización opcional con un repo privado de GitHub, datos como `.md` con un bloque `tasker:data` (se sigue leyendo el viejo `trakker:data`).
- `extension/`: extensión de Chrome (popup para iniciar/parar el timer y modo foco). Habla con la app por el DOM del `<html>`: `data-focus*`, `data-tasker-state`, `data-focus-log` y mensajes `{tasker:"cmd"}`. Comandos del popup a la app: `start`, `later`, `update`, `radarContact`, `radarSignal`, etc. (ver `commandRef` en `app/page.tsx`). Al cambiarla, subir la versión en `manifest.json` y `EXT_LATEST` en `lib/focus.ts`.
- `lib/pipeline.ts` + `lib/health.ts`: adquisición de plataformas. Los proyectos tienen su propio embudo (`postulado → examen → espera → activo`, o `rechazado`), con `history` de cambios de etapa; un proyecto asignado entra directo en `activo`. `pipeline.ts` calcula el embudo, días de respuesta y el costo de entrada (horas de examen); `health.ts` arma el semáforo "¿buscar otra plataforma?" (cuentas con trabajo, sequía, horas vs. meta, tarifa vs. piso, concentración, pagos atrasados, menos postulaciones abiertas que `minProcesses`, baja de tarifa reciente (`rateChanges` de cada proyecto, ver `withRate`), exámenes pendientes, plataformas propias con señales malas en el radar y gente sin revisar). Los ajustes `rateFloor`/`weeklyHours`/`minProcesses`/`fixedCosts`/`maxWeeklyHours`/`taxCap` (`Settings`) se guardan sólo en localStorage.
- `lib/stack.ts`: el stack de plataformas. Incluye: rol (`Client.role`: earner/ancla/unicornio), reglas del contrato (`ai`, `others`, `tracker`), objetivo y fecha de salida (`trial`), y días sin tareas (`emptyDays`, ver `toggleEmpty`). Calcula el orden de la rutina de la mañana (`todayOrder`, panel "Por dónde empezar hoy" en Inicio, `components/tracker/today-platforms.tsx`), la disponibilidad, las semanas sin tareas, las horas superpuestas (un solo timer a la vez), la prueba de supervivencia (`Settings.fixedCosts`), el trabajo sin cobrar y la facturación de 12 meses contra `Settings.taxCap`. `health.ts` usa todo esto, más el techo `Settings.maxWeeklyHours`.
- `lib/radar.ts`: radar de oportunidades. `Contact` (gente que seguís: ex compañeros, referentes, con la plataforma donde están y su historial) y `Signal` (hechos con fecha del mercado: oportunidad, gente, baja de tarifa, despidos, pagos, estafa). Calcula el ranking de plataformas por probar, los contactos para revisar (30 días) y las plataformas propias con señales malas. Se guardan en localStorage y se sincronizan en `radar.md`. Vista: pestaña Radar en Plataformas (`components/tracker/radar-view.tsx`).
- `lib/news.ts` + `app/api/news/route.ts`: noticias de Anthropic (HTML) y feeds RSS/Atom propios (`Settings.newsFeeds`, sólo en localStorage; el servidor sólo pide https públicos, ver `isSafeFeedUrl`). Cada noticia puede pasar al radar con "Señal"; las noticias no se guardan.
- `lib/guides.ts`: guías del negocio = notas de la wiki con una etiqueta fija (`estafas`, `sequia`, `assessments`, `checklist-plataforma`, `reglas`, `cobros`, `rutina`, `fuentes`). El Radar ("Mis guías") y el semáforo (`Signal.guide`) sólo las abren o crean vacías: el texto vive en la wiki.
- `lib/content.ts`: ideas de contenido para la marca personal (`ContentIdea`: idea → guion → listo → publicado, con ritmo de publicación). Pestaña Contenido; se sincroniza en `contenido.md`. El guion largo es una nota de la wiki (etiqueta `guion`) enlazada por `noteId`; una señal del radar puede pasar a idea.
- `lib/capture.ts`: la captura rápida de Inicio entiende `s: …` (señal) y `g: …` (persona) con `@Plataforma`, `#tipo` y un link; el resto va al backlog.
- `lib/review.ts`: revisión semanal (semáforo, gente, mercado, postulaciones, pagos, backlog). `reviewDue` según `Settings.reviewDay` (domingo por defecto); `lastReview` se guarda sólo en localStorage. Vista: `components/tracker/review-modal.tsx`, con aviso en Inicio cuando toca.
- `lib/wiki.ts`, `lib/markdown.ts`, `lib/import.ts`, `lib/zip.ts`: wiki (notas markdown, [[enlaces]], importar export de Notion). Cada nota se sincroniza como `wiki/<id>.md`.
- `components/tracker/*`: vistas. Estilos en `app/globals.css`, con variables `--fs`, `--ok`, etc. (claro/oscuro).

## Convenciones
- No hay datos de ejemplo: un dispositivo nuevo arranca vacío. No agregar seeds.
- La lógica va en `lib/` como funciones puras con tests en `lib/__tests__/`; los componentes sólo muestran.
- Cualquier cambio en el formato guardado debe seguir leyendo los datos viejos.
- Gestor de paquetes: pnpm (no npm/yarn).
- Un dato, un lugar. Tareas y memos = registro de lo que hiciste (con fecha). Plataformas/proyectos = datos operativos (tarifa, pagos, links, notas rápidas). Wiki = lo que se vuelve a leer (instrucciones, guías, artículos). Las demás secciones muestran referencias (chips, listas que abren la nota), nunca copias del texto.
- La wiki tiene tres ámbitos y nada más: general, plataforma o proyecto. El resto se organiza con etiquetas y [[enlaces]], no con carpetas.

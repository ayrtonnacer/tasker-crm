# Norte: para qué existe Tasker CRM

Este documento es la vara para decidir qué entra en la app, qué queda chico y qué sale. `analisis-mvp.md` aplica esta vara pantalla por pantalla.

## Para quién y para qué

Un profesional de la economía gig (tasker, freelancer) que vive de varias plataformas y clientes. La app tiene que ayudarlo a:

1. **Mantener a su familia:** que entre plata suficiente, a tiempo y sin depender de una sola fuente.
2. **Crecer como profesional:** saber cuál es el próximo paso para ganar más (mejor tarifa, mejor plataforma, nueva habilidad, marca personal).
3. **Tener una vida laboral plena:** constancia sin quemarse. Horas con techo, días libres sin culpa y nada de castigos.

No es un Toggl, un Notion, un CRM ni un Duolingo por separado. Es **un sistema operativo para vivir del trabajo gig**, y toma de cada uno solo lo que sirve para esos tres fines.

## El foco: ganar más

La gracia de la app es llevar registro de cuánto ganás, ver tu progreso, detectar en qué estás fallando para ganar más y llevar tus plataformas. Todo lo demás está al servicio de eso: **qué tareas necesito hacer para ganar más.**

**Teoría de restricciones.** Los ingresos salen de una cadena: conseguir trabajo → tener horas → cobrar buena tarifa → que te paguen (y cuidarte para sostenerlo). La cadena rinde lo que rinde su eslabón más débil, así que lo que más paga es trabajar ahí y no en otro lado. La app lo calcula con las alertas del semáforo (`lib/constraint.ts`) y lo muestra en el informe del sprint ("Dónde poner el foco", se abre con el chip de Inicio), con la tarea concreta para mandarla al sprint.

**Sprint.** Cada semana la revisión del sprint mira el negocio y la app arma el sprint sola desde el backlog (lo que vence y lo más prioritario). Vos lo confirmás o lo ajustás.

## La regla de la plata

**Lo cobrado es la verdad. Lo estimado es un pronóstico.**

- **Cobrado:** lo que entró al banco o a la cuenta. Es el número grande de Inicio, la barra de la meta y las monedas del juego.
- **Estimado:** horas × tarifa. Sirve para saber cuánto vas a cobrar y cuándo, y para detectar atrasos ("por cobrar"). Nunca se festeja como si fuera plata.
- Registrar el tiempo vale porque alimenta ese pronóstico, la tarifa efectiva real y el control de horas. No es un fin en sí.

## Las preguntas que la app contesta

Cada función tiene que ayudar a contestar al menos una:

| # | Pregunta | Dónde |
|---|---|---|
| 1 | ¿Qué hago ahora? | Informe del sprint (foco), sprint, timer y backlog |
| 2 | ¿Cuánto cobré de verdad y cuánto me deben? | Tarjeta del mes, Pagos |
| 3 | ¿Llego a fin de mes / a la meta? ¿Cómo vengo en el año? | Meta, ritmo necesario, planeado vs. cobrado, prueba de supervivencia |
| 4 | ¿Tengo que buscar otra plataforma? | Semáforo, stack |
| 5 | ¿Cuál es mi próximo paso para ganar más? | La restricción, postulaciones, radar, revisión del sprint |
| 6 | ¿Me estoy cuidando? (horas, tarifa piso, tope anual) | Semáforo, ajustes |

## Núcleo, apoyo y extra

- **Núcleo** (si falla, la app no sirve): timer y tareas con tarifa, plataformas y proyectos, pagos (cobrado vs. estimado), meta del mes, backlog, semáforo, postulaciones y backup/sync.
- **Apoyo** (mejora las respuestas): revisión semanal, radar, stack, estadísticas, captura rápida, extensión, wiki como guías.
- **Extra** (agradable, chico, nunca compite por atención): juego, modo foco, noticias, contenido.
- **Fuera:** todo lo que no contesta ninguna pregunta de la tabla, por lindo que sea.

## Cómo usamos la psicología (diseño de comportamiento)

- **Refuerzo honesto:** las monedas son dólares cobrados. Nunca al azar ni infladas. Lo único al azar es el premio del día, que da gemas y muestra sus chances; el cofre de la semana trae algo que se sabe de antemano y no vence.
- **Constancia sin castigo:** la racha principal es semanal (con semanas libres y reparación); la diaria se protege con protectores que se compran con gemas (10 💎, hasta 2). No hay vidas ni pérdidas.
- **Gemas = hábitos, monedas = plata:** las gemas premian entrar (el premio del día), las misiones, la revisión semanal, los niveles y las insignias; nunca horas de más. Se gastan en antojos (premios de verdad que definís vos), protectores, reparar la racha, cosméticos y una apuesta voluntaria (la única forma de perder gemas). Las monedas (dólares cobrados) no se gastan ni se cambian por gemas.
- **Premio inmediato a lo que trae plata:** la XP de oficio premia postularte, rendir exámenes, seguir contactos, arrancar y subir la tarifa, hace tu nivel (los dólares no) y vale doble en la restricción del día. Se juzga por esas acciones, no por los puntos (ver `juego.md`).
- **Freno de fábrica:** pasarte de tus horas o trabajar de madrugada no suma.
- **Progreso visible:** una meta, una barra y un ritmo necesario. Un solo aviso a la vez.
- **Fricción mínima para lo que importa:** arrancar el timer y anotar algo tiene que tomar un toque.
- **Mirar hacia adelante una vez por semana:** la revisión semanal convierte alertas en tareas concretas.

## Menú: lo principal

Inicio (resumen), Tareas (timer, sprint, backlog, registros), Finanzas (Plataformas y Pagos: la estructura de la plata) y Docs (la wiki). El perfil se abre desde el avatar de arriba. Estadísticas, Noticias y Contenido quedan fuera del menú por ahora: son *nice to have*. Vuelven si contestan mejor una pregunta de la tabla.

## Diseño

- **Un número protagonista por tarjeta.** El resto, en líneas chicas. Si dos datos dicen lo mismo, queda uno.
- **Resumen en Inicio, detalle en su pestaña.** Inicio contesta "dónde pongo el foco y cómo voy" en un vistazo de celular; se trabaja (timer) en Tareas.
- **Pensado primero para el celular:** columnas que no se aprieten, textos de 15 px efectivos o más.
- **Variables de tema, no colores fijos.** Voseo rioplatense en toda la UI.

## Ingeniería

- **Lógica pura en `lib/` con tests.** Los componentes solo muestran.
- **Un dato, un lugar.** Todo lo demás se deriva (el juego no guarda monedas: las calcula).
- **Compatibilidad hacia atrás** en todo lo guardado.
- **Sin datos de ejemplo.**
- `pnpm typecheck` y `pnpm test` antes de cada commit.
- **Deuda conocida:** `app/page.tsx` concentra el estado de toda la app. Conviene partirlo en hooks por dominio antes de sumar funciones grandes.

## Cómo decidir una función nueva

1. ¿Qué pregunta de la tabla contesta? Si ninguna, no entra.
2. ¿Ya hay un lugar donde vive ese dato? Si sí, se muestra una referencia, no una copia.
3. ¿Es núcleo, apoyo o extra? Los extras no van en Inicio ni en la barra principal.
4. ¿Se puede probar con una función pura y un test? Si no, se replantea.

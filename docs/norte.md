# Norte: para qué existe Tasker CRM

Este documento es la vara para decidir qué entra en la app, qué queda chico y qué sale. `analisis-mvp.md` aplica esta vara pantalla por pantalla.

## Para quién y para qué

Un profesional de la economía gig (tasker, freelancer) que vive de varias plataformas y clientes. La app tiene que ayudarlo a:

1. **Mantener a su familia:** que entre plata suficiente, a tiempo y sin depender de una sola fuente.
2. **Crecer como profesional:** saber cuál es el próximo paso para ganar más (mejor tarifa, mejor plataforma, nueva habilidad, marca personal).
3. **Tener una vida laboral plena:** constancia sin quemarse. Horas con techo, días libres sin culpa y nada de castigos.

No es un Toggl, un Notion, un CRM ni un Duolingo por separado. Es **un sistema operativo para vivir del trabajo gig**, y toma de cada uno solo lo que sirve para esos tres fines.

## La regla de la plata

**Lo cobrado es la verdad. Lo estimado es un pronóstico.**

- **Cobrado:** lo que entró al banco o a la cuenta. Es el número grande de Inicio, la barra de la meta y las monedas del juego.
- **Estimado:** horas × tarifa. Sirve para saber cuánto vas a cobrar y cuándo, y para detectar atrasos ("por cobrar"). Nunca se festeja como si fuera plata.
- Registrar el tiempo vale porque alimenta ese pronóstico, la tarifa efectiva real y el control de horas. No es un fin en sí.

## Las preguntas que la app contesta

Cada función tiene que ayudar a contestar al menos una:

| # | Pregunta | Dónde |
|---|---|---|
| 1 | ¿Qué hago ahora? | Timer, backlog, Inicio |
| 2 | ¿Cuánto cobré de verdad y cuánto me deben? | Tarjeta del mes, Pagos |
| 3 | ¿Llego a fin de mes / a la meta? | Meta, ritmo necesario, prueba de supervivencia |
| 4 | ¿Tengo que buscar otra plataforma? | Semáforo, stack |
| 5 | ¿Cuál es mi próximo paso para ganar más? | Postulaciones, radar, revisión semanal |
| 6 | ¿Me estoy cuidando? (horas, tarifa piso, tope anual) | Semáforo, ajustes |

## Núcleo, apoyo y extra

- **Núcleo** (si falla, la app no sirve): timer y tareas con tarifa, plataformas y proyectos, pagos (cobrado vs. estimado), meta del mes, backlog, semáforo, postulaciones y backup/sync.
- **Apoyo** (mejora las respuestas): revisión semanal, radar, stack, estadísticas, captura rápida, extensión, wiki como guías.
- **Extra** (agradable, chico, nunca compite por atención): juego, modo foco, noticias, contenido.
- **Fuera:** todo lo que no contesta ninguna pregunta de la tabla, por lindo que sea.

## Cómo usamos la psicología (diseño de comportamiento)

- **Refuerzo honesto:** las monedas son dólares cobrados. Sin azar, sin cofres, sin recompensas infladas.
- **Constancia sin castigo:** la racha se protege con protectores que se compran con gemas (10 💎, hasta 2). No hay vidas ni pérdidas.
- **Gemas = hábitos, monedas = plata:** las gemas premian registrar, cumplir misiones de calidad, cargar pagos, la revisión semanal y los logros; nunca horas de más. Las monedas (dólares cobrados) no se gastan ni se cambian por gemas.
- **Progreso visible:** una meta, una barra y un ritmo necesario. Un solo aviso a la vez.
- **Fricción mínima para lo que importa:** arrancar el timer y anotar algo tiene que tomar un toque.
- **Mirar hacia adelante una vez por semana:** la revisión semanal convierte alertas en tareas concretas.

## Diseño

- **Un número protagonista por tarjeta.** El resto, en líneas chicas. Si dos datos dicen lo mismo, queda uno.
- **Resumen en Inicio, detalle en su pestaña.** Inicio contesta "qué hago y cómo voy" en un vistazo de celular.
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

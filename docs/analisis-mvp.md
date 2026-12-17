# Análisis de MVP: qué es imprescindible, qué sobra y qué se cambió

Base: `docs/PLAN.md`, `CLAUDE.md`, el código y **un recorrido pantalla por pantalla con datos realistas de un tasker**: 2 plataformas con cuenta (Outlier, Alignerr), 2 en proceso (Mercor con examen, DataAnnotation), 40 días de tareas, payouts, backlog, una persona y dos señales en el radar, una nota en la wiki y una idea de contenido. Los datos no son los tuyos. Lo que sigue sobre **uso** (qué abrís de verdad) sigue siendo hipótesis. Lo que sigue sobre **pantallas** (qué se repite, qué se rompe, qué satura) está visto.

## 1. La vara

Sos un tasker que quiere **ganar más y no depender de una sola plataforma**. Cada función tiene que ayudar a contestar al menos una de estas preguntas:

1. ¿Qué hago ahora?
2. ¿Cuánto gané de verdad y cuánto me deben?
3. ¿Tengo que buscar otra plataforma?
4. ¿Dónde está la próxima oportunidad?
5. ¿Estoy cuidando lo que tengo (piso de tarifa, horas, tope anual)?

- **Imprescindible:** sin ella, una de esas preguntas no tiene respuesta.
- **Importante:** la respuesta llega igual, pero peor.
- **Deseable:** sólo hace la app más agradable.
- **Fuera de foco:** no contesta ninguna de las cinco.

## 2. Veredicto por función

| Función | Pregunta | Veredicto | Decisión |
|---|---|---|---|
| Timer, tareas con proyecto y tarifa | 1, 2 | Imprescindible | Queda |
| Plataformas y proyectos (tarifa, rol, links, reglas) | 2, 3 | Imprescindible | Queda |
| Pagos: cobrado vs. estimado, comisiones, atrasos | 2 | Imprescindible | Queda |
| Postulaciones y embudo | 3, 4 | Imprescindible: es "sumar plataformas" | Queda |
| Semáforo "¿buscar otra plataforma?" | 3, 5 | Imprescindible | Queda, más limpio (ver 4) |
| Backlog y "Por dónde empezar hoy" | 1 | Imprescindible | Queda |
| Meta del mes | 2 | Imprescindible | Queda |
| Backup y sync con GitHub | todas | Imprescindible (los datos viven en el navegador) | Queda |
| Stack (rol, reglas del contrato, días sin tareas, topes) | 3, 5 | Importante | Queda; no ampliar |
| Revisión semanal | 3, 4 | Importante | Queda |
| Radar (gente y señales) | 4 | Importante: es tu diferencial | Queda |
| Captura rápida y extensión | 1, 4 | Importante | Queda |
| Estadísticas | 2 | Importante: es el detalle del resumen de Inicio | Queda en la barra |
| Wiki | 1, 4 | Deseable, pero el semáforo y el radar la usan | Queda; no extender |
| Juego (monedas = dólares, racha, misiones) | motivación | Deseable, capa fina | Queda en la barra, al final |
| Modo foco, PDF, exportar | 1, 2 | Deseable | Quedan donde están |
| Noticias | 4 (sólo si pasás una a señal) | Deseable, bajo valor | **Pasa a "Más"** |
| Contenido (marca personal) | ninguna | Fuera de foco: es otro producto | **Pasa a "Más"** |

**Nada se borra.** Contenido y Noticias siguen funcionando, con sus datos y su sync. Sólo dejan de competir por atención en la barra.

## 3. Lo que vi pantalla por pantalla

**Inicio.** Es un buen resumen: saludo, avisos en chips, timer, tarjeta del mes, "Por dónde empezar hoy", backlog, semana y últimos registros.
- *Bug:* la bolsa del próximo hito quedaba más abajo que las demás. Su animación pisaba el centrado.
- *Bug:* el chip del semáforo mostraba un punto verde con alerta amarilla.

**Tareas.** Rutinas, backlog y la lista completa de días, sin límite.
- Con 40 días cargados la página medía unos 5600 px. Con un año de uso sería interminable.

**Plataformas.** Es el corazón del CRM y donde más se acumulaba:
- **Concentración dicha dos veces.** El semáforo decía "72% de lo que ganaste viene de Outlier". Justo abajo, un cuadro naranja repetía lo mismo.
- **Configuración mezclada con alertas.** Seis campos (piso, horas, postulaciones mínimas, techo, gastos fijos, tope) y un párrafo largo aparecían cada vez que abrías el semáforo. Se cargan una vez y no se vuelven a tocar.
- **Conteos que no coincidían.** El resumen decía "2 postulaciones esperando" y la pestaña Postulaciones mostraba 1. Uno cuenta plataformas y el otro proyectos.
- **Estado vacío roto.** En "Sin proyectos. Tocá [ícono] para agregar uno.", el ícono caía solo en una línea.
- El Radar es denso ("Mis guías" con 7 botones "Escribir"), pero sus partes se usan. Queda igual.

**Pagos.** Claro: cobrado, estimado, atrasos y comisiones. Sin cambios.

**Estadísticas.** Repite la semana y la meta de Inicio, pero como detalle: año completo, horas por día y rachas. Es la relación resumen/detalle que buscamos. Queda.

**Juego.** Misiones y billetera. Es chico y honesto: 1 moneda = 1 dólar. Queda.

**Wiki.** Notas, enlaces y etiquetas. El semáforo y el radar abren guías de acá. Queda.

**Contenido.** Una lista de ideas con guion y estado. No comparte datos con plataformas ni plata. Es útil, pero es otro objetivo (marca personal).

**Noticias.** Novedades de Anthropic y tus feeds. No se guardan. Sólo valen si las pasás a señal del radar.

**Barra de arriba.** Tenía nueve pestañas en orden casi arbitrario, con Juego segundo y Contenido antes que Plataformas.

## 4. Cambios aplicados

1. **Barra ordenada por importancia:** Inicio, Tareas, Plataformas, Pagos, Wiki, Estadísticas, Juego. **Noticias y Contenido van en "Más"**: el menú muestra la pestaña elegida y se cierra con clic afuera o Esc. En el celular siguen todas en el menú.
2. **Semáforo con los ajustes plegados.** "Ajustar el semáforo" los muestra. Si todavía no cargaste ninguno, aparecen abiertos.
3. **Concentración una sola vez.** El aviso queda en el semáforo. El cuadro de abajo pasa a ser informativo ("De dónde sale tu plata"), con la barra y el reparto, sin repetir la alarma.
4. **"2 plataformas en proceso"** en lugar de "postulaciones esperando", para que no choque con el conteo de proyectos de la pestaña Postulaciones.
5. **Tareas muestra las últimas 14 jornadas con registros.** "Ver días anteriores" carga 14 más. Con un filtro o una búsqueda se ve todo, igual que antes. Con los datos de prueba la página pasó de unos 5600 px a unos 2850 px.
6. **Bugs:**
   - la bolsa del próximo hito vuelve a estar centrada;
   - el ícono del estado vacío queda en la línea;
   - el chip del semáforo en Inicio toma el color del nivel.

## 5. Lo que no se cambió, y por qué

- **Backlog en tres lugares** (Inicio, Tareas, captura rápida). Son tres puertas a la misma lista, no tres copias: Inicio muestra lo de hoy, Tareas la lista entera y la captura es para anotar. Cumple "un dato, un lugar".
- **Semana y meta en Inicio y en Estadísticas.** Es resumen contra detalle, que es justo lo que pediste para Inicio.
- **Radar denso.** Antes de recortarlo hay que ver si "Mis guías" se usa. Si no, se puede plegar como los ajustes del semáforo.
- **Wiki.** Es grande, pero ya está hecha y la usan otras partes. No se toca; tampoco se extiende.

## 6. Riesgos de base (siguen abiertos)

1. **Los datos viven en el navegador.** Hay aviso de backup y sync con GitHub, pero dependen de vos. Es el riesgo más caro: es tu plata y tu historial.
2. **`app/page.tsx` y `clients-view.tsx` son enormes.** El estado de toda la app vive en `page.tsx`, y `clients-view.tsx` pesa unos 62 KB. Cada función nueva los toca y no hay tests de pantallas. Conviene partirlos en hooks por dominio antes de sumar cosas.
3. **Un dispositivo nuevo arranca vacío y sin guía.** Hace falta una lista de primeros pasos: plataforma, proyecto con tarifa, primera tarea y backup.
4. **El juego premia horas, no "sumar plataformas".** Las misiones podrían incluir postularte, rendir un examen o revisar a alguien del radar.
5. **Moneda única (dólares).** Si tus gastos fijos están en pesos, la prueba de supervivencia depende de que los pases a mano.

## 7. Cómo seguir

1. **Dos semanas sin funciones nuevas**, usando la app con tus datos reales. Lo que no abras en ese tiempo es candidato a "Más".
2. **Backup automático**, o un recordatorio más fuerte.
3. **Primeros pasos guiados.**
4. **Partir `page.tsx` en hooks** (tareas, plataformas, radar, juego).
5. **Misiones que premien avanzar en plataformas.**

## 8. Preguntas para vos

- ¿Cobrás o pagás gastos en pesos? ¿Necesitás conversión?
- ¿Contenido (marca personal) es parte del plan o un experimento? Si es parte del plan, vuelve a la barra.
- ¿Usás la extensión de Chrome todos los días?

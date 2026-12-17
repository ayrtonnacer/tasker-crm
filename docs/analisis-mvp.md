# Análisis de MVP: qué es imprescindible, qué sobra y cómo seguir

Base: `docs/PLAN.md` (las cinco preguntas del CRM), `CLAUDE.md`, el código y el estado de hoy (build, typecheck y 158 tests en verde). **No probé la app con tus datos reales**: lo que sigue sobre qué se usa y qué no son hipótesis a validar, no hechos.

## 1. Para qué existe (y la vara para decidir)

Sos un tasker que quiere **ganar más y no depender de una sola plataforma**. El CRM tiene que ayudarte a:

1. Saber qué hacer ahora.
2. Saber cuánto ganaste de verdad (y cuánto te deben).
3. Saber si tenés que buscar otra plataforma.
4. Encontrar la próxima oportunidad antes de necesitarla.
5. Cuidar lo que ya tenés (topes de horas, tope anual, tarifa vs. piso).

**Vara:** una función es imprescindible si, sin ella, una de esas cinco preguntas no se puede contestar. Si solo hace más agradable la app, es deseable. Si no responde a ninguna, sobra.

## 2. Inventario con veredicto

| Función | Responde a | Veredicto |
|---|---|---|
| Timer + tareas con proyecto y tarifa | 2 | **Imprescindible** |
| Plataformas y proyectos (tarifa, links, rol) | 2, 3 | **Imprescindible** |
| Pagos: cobrado vs. estimado, comisión del método | 2 | **Imprescindible**: es lo que distingue plata real de plata estimada |
| Embudo y postulaciones (postulado → examen → espera → activo) | 3, 4 | **Imprescindible**: es "sumar plataformas" |
| Semáforo (sequía, concentración, pagos atrasados, piso, supervivencia) | 3, 5 | **Imprescindible** |
| Backlog + "Por dónde empezar hoy" | 1 | **Imprescindible** |
| Meta del mes con barra | 2 | **Imprescindible** (y es lo que más conecta con el juego) |
| Backup/sync a GitHub | todas | **Imprescindible**: hoy los datos viven en el navegador (ver riesgos) |
| Stack: rol, reglas del contrato, días sin tareas, topes (`maxWeeklyHours`, `taxCap`) | 3, 5 | **Importante**: es tu negocio específico; no ampliar |
| Revisión semanal | 3, 4 | **Importante**: cierra el ciclo "siempre buscando" |
| Radar: gente, señales, ranking de plataformas por probar | 4 | **Importante**: es tu diferencial (el "copy trading" de ex compañeros), pero exige que cargues datos |
| Captura rápida (`s:` y `g:`) y extensión (timer y guardar señales/gente) | 1, 4 | **Importante**: baja la fricción del Radar, que es su punto débil |
| Wiki (guías, playbooks, instrucciones de proyecto) | 1, 4 | **Deseable**, pero ya está hecha y enlazada con Radar y semáforo. No extender |
| Juego: monedas = dólares, racha, misiones, gemas, nivel | motivación | **Deseable, capa fina**. Mantenerla chica; ya no tiene azar ni castigos |
| Modo foco (bloqueo de sitios) | 1 | **Deseable**; depende de la extensión |
| Informe PDF y exportar | 2 | **Deseable** |
| Noticias (Anthropic y feeds RSS) | 4 | **Deseable, bajo valor**: las noticias no se guardan y no responden solas a ninguna pregunta; solo sirven si las pasás a señal |
| Contenido (ideas para marca personal) | ninguna | **Candidato a ocultar**: es el único módulo que no responde a "ganar más y no depender de una plataforma". Útil, pero otro producto |
| Estadísticas, calendario de Tareas, rutinas | 2 | **A verificar con uso real**: sospecho solapamientos (ver sección 3) |

**Resumen:** el núcleo (tiempo, plata, plataformas, semáforo, backlog) está completo y bien armado. No hay funciones imprescindibles que falten, pero sí hay cosas de más en la periferia y riesgos en la base.

## 3. Lo que sobra o se repite

Son sospechas por lectura de código y pestañas; hay que confirmarlas usando la app:

- **9 pestañas** (Inicio, Tareas, Juego, Wiki, Contenido, Plataformas, Pagos, Noticias, Estadísticas) para una sola persona. El Inicio ya es un resumen; el resto compite por atención.
- **Backlog en tres lugares:** Inicio (panel de pendientes), pestaña Tareas y la captura rápida.
- **Semana y metas dos veces:** gráfico de la semana en Inicio y en Estadísticas; barra del mes en Inicio y panel de meta en Estadísticas.
- **Racha en dos sitios:** barra de arriba y pestaña Juego.
- **Radar y Noticias** son dos puertas a lo mismo (enterarte de lo que pasa afuera).
- **Contenido** no comparte datos con nada salvo "pasar señal a idea".

## 4. Riesgos de base (lo más importante)

1. **Los datos viven solo en `localStorage`.** Limpiar los datos del sitio o cambiar de navegador los borra. Hay aviso de backup y sync opcional con GitHub, pero depende de que lo actives. Es el mayor riesgo del producto, porque es plata y trayectoria.
2. **`app/page.tsx` concentra el estado de toda la app** (unos 68 KB, 45 `useState`) y `clients-view.tsx` pesa 62 KB. Cada función nueva toca esos dos archivos: sube el costo y el riesgo de regresiones. Hay tests de la lógica en `lib/`, pero ninguno de las pantallas.
3. **App vacía sin guía.** Por convención no hay datos de ejemplo, así que un dispositivo nuevo arranca con pantallas vacías. Sin una guía de primeros pasos (crear plataforma, proyecto, tarifa), cuesta entender el valor.
4. **Gamificación ligada a la plata.** Ahora cada moneda es un dólar real, lo cual es honesto, pero la racha y las misiones refuerzan "registrar tiempo", no "avanzar en sumar plataformas". El informe de gamificación pedía premiar avance hacia objetivos; hoy eso solo lo hace la meta del mes.
5. **Moneda:** solo vi dólares. Si tus costos o cobros están en pesos y la conversión importa, hoy no hay soporte (no encontré referencias a ARS). A confirmar con vos.

## 5. Qué falta (poco) para cumplir el objetivo

- **Primeros pasos guiados** (lista de 4 o 5 pasos con estados vacíos que enseñan).
- **Backup automático** (por ejemplo semanal) o sync como camino por defecto.
- **Que el juego premie "sumar plataformas":** postulaciones enviadas, exámenes hechos, contactos revisados. Hoy solo premia registrar horas.
- **Medir uso real** para decidir qué cortar: un contador local de aperturas por pestaña, sin enviar nada.

## 6. Recomendación: cómo seguir

1. **Congelar funciones nuevas** por 2 semanas y usar el CRM con datos reales. Con un contador local de pestañas decidimos con datos qué ocultar.
2. **Seguridad de datos:** backup automático y recordatorio más fuerte. Es lo único que no se puede arreglar después de perder datos.
3. **Primeros pasos guiados** y estados vacíos útiles.
4. **Ordenar la base:** sacar el estado de `page.tsx` a hooks por dominio (tareas, plataformas, radar, juego). Sin esto, cada cambio cuesta más.
5. **Después de medir:** ocultar por defecto Contenido y Noticias (activables en ajustes), unificar el backlog en un solo lugar y fusionar la semana/meta repetida.
6. **Juego:** sumar los premios por "avance en plataformas" antes que cualquier mecánica nueva.

## 7. Preguntas para vos

- ¿Cobrás y pagás gastos en pesos? ¿Necesitás conversión?
- ¿Cuáles de las 9 pestañas abrís de verdad en una semana normal?
- ¿Contenido (marca personal) es parte del plan o un experimento?
- ¿Usás la extensión de Chrome todos los días?

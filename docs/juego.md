# El juego: qué entró del análisis y qué sigue

Sale del informe "Tasker CRM como juego". La idea: premiar al instante las acciones que traen plata, no el volumen de tareas. Las reglas están en `lib/loot.ts` (gemas, misiones, antojos) y `lib/oficio.ts` (XP).

## Fase 1: hecha

| Qué | Cómo quedó |
|---|---|
| Plata en camino | Lo trabajado y sin cobrar, en moneda fantasma y rayado en la barra del mes. Nunca cumple hitos. |
| Misiones | Una de la restricción del día, una de arrancar, una de seguir o cuidar. Un cambio por día. |
| XP de oficio | Tabla del informe, con doble para lo que ataca la restricción. Hace tu nivel (los rangos mensuales se sacaron). |
| Antojos | Premios propios que se pagan con gemas. |
| Frenos | Sin XP de foco ni de tareas al pasar tu meta diaria + 2 h, el techo semanal, o entre las 0 y las 6. Aviso a los 90 min. |
| Medición | El informe del sprint compara postulaciones, exámenes y seguimientos de 7 días contra los 7 anteriores. |

## Fase 2: hecha

| Qué | Cómo quedó |
|---|---|
| Racha semanal | Semana activa = 4 días (3 a 5) con una acción de palanca o 25 min de foco. Es el número de la llama; la racha diaria queda abajo. |
| Reparación | De lunes a miércoles: una postulación o seguimiento más 25 min, o 15 gemas. |
| Semanas libres | Se marcan antes (ésta hasta el miércoles, o la que viene): no suman ni cortan. |
| Camino del mes | 10, 25, 50, 75, 100 y 120 % de la meta, bajo la barra. El primero (“Plan”) llega cumplido. Cada nodo hasta la meta deja elegir un antojo sin gastar gemas. |
| Volver | Con más de 3 días quieto, “Volviste” con la tarea que te cuesta y la acción de la restricción. +3 gemas y +10 XP. |
| Cofre de la semana | +5 si fue activa, +1 cada 5 misiones. Se sabe lo que trae, se abre desde el domingo y no vence. |
| Logros | US$ 10.000 a 100.000, mes récord, excedente, cliente directo, nadie sobre el 60 %, recurrentes, postulaciones, exámenes, seguimientos, arranques, tarifa +25 y +50 %, semanas bajo el techo. Los grandes pagan 10 gemas. |
| Sin respuesta | Con 10 postulaciones sin respuesta en 14 días pide revisar el perfil (+30 XP). |

## Fase 3: hecha

| Qué | Cómo quedó |
|---|---|
| Pase del mes | Se sacó junto con los rangos. Lo ya elegido se conserva. |
| Apuesta de la semana | 10 gemas, lunes o martes; si cumplís vuelven 20. Es la única pérdida posible y es voluntaria. |
| Modo podcast | Tu tentación aparece en el timer sólo si la tarea es de buscar trabajo. |
| Cosméticos | 3 colores, 2 sonidos de cobro y 3 títulos. |

Todo esto vive en el Perfil, que se abre desde el avatar de arriba.

## Comparación con Clash Royale y Duolingo: hecha

| Qué hacen ellos | Cómo quedó acá |
|---|---|
| Clash: un solo botón enorme (“Batalla”) con el premio al lado | Inicio abre con “Empezar” y la próxima tarea; debajo, las misiones y el cofre, que se abre ahí mismo. |
| Duolingo: resumen al terminar la lección | “¡Tarea completa!” muestra la XP que sumó, las misiones y los días activos. Los festejos hacen cola. |
| Duolingo: logros con niveles (“4 de 10”), forma y número | 39 logros en 16 insignias ilustradas que suben de nivel. Se ve primero lo ganado. |
| Duolingo: récords y medalla mensual | Se probaron y se sacaron: de más. Quedan sólo las insignias. |

**Lo que no se copió, a propósito:** ofertas y disfraces con cuenta regresiva, misiones tapadas (“se revelará en 1 día”), globos rojos en todas las pestañas, y ligas o rachas con amigos. Enganchan con la app y no con el trabajo. Tampoco hay récord de horas.

## El sistema de puntos

Una cosa, un papel. Si algo nuevo no entra en esta tabla, no entra.

| Qué | Qué dice | De dónde sale | Se gasta |
|---|---|---|---|
| 🔥 Racha | Constancia | Semanas activas seguidas | No |
| XP y nivel | Lo que hacés | Acciones que traen plata (`XP_RULES`) | No; el nivel nunca baja |
| 🪙 Monedas | Lo que cobraste | 1 por dólar cobrado | No |
| 💎 Gemas | Para gastar | Misiones, premio del día, cofre, niveles, insignias, revisión | Sí: antojos, protectores, cosméticos, apuesta |

- **Nivel:** el 2 pide 50 XP y cada uno pide 25 más que el anterior. Paga 5 gemas. Antes salía de los dólares y se confundía con las monedas y con el rango. Títulos: Novato, Tasker (5), Pro (10), Veterano (20) y Leyenda (35).
- **Premio del día** (`lib/daily.ts`): de 1 a 10 gemas al azar por entrar y reclamarlo (40, 30, 18, 9 y 3 % para 1, 2, 3, 5 y 10; promedio 2,3). Es lo único al azar: las chances están a la vista, da sólo gemas, no se compra y perder un día no rompe nada. Sale de la fecha, así que recargar no lo cambia.

## Perfil e ilustraciones

- **Perfil:** avatar propio (`Settings.avatar`), nivel, resumen, premios, insignias y tienda. **Compartir** arma una imagen en el dispositivo; no hay página pública. La plata queda afuera salvo que se marque.
- **Estilo:** planas, dos tonos, sin contorno y con cara en los objetos; paleta de Brilliant. Todo es SVG con CSS: no hace falta Three.js, que suma peso y es para 3D. Los dibujos son propios, no copias de personajes de Duolingo.

## Diferencias con el informe

- **Las gemas no se pagan por registrar ni por cargar pagos** desde el día del cambio. Lo ganado antes no se toca.
- **La restricción se fija por día**, no por semana: sale sola del semáforo.
- **Los premios de semana y de mes cuentan desde el día en que se actualizó** (`v3From`): no se pagan cofres ni premios por historia vieja. La racha semanal sí mira la historia.
- **“Primer timer antes de tu hora”** y el **medidor de energía** no entraron (no estaban en ninguna fase y piden cargar un dato por día); tampoco el logro de “4 revisiones con energía”.
- **“En riesgo” a los 60 días** se avisa en el resumen de monedas; los reclamos ya los pide el semáforo antes (14 y 21 días).

## Cómo saber si sirve

Mirar postulaciones, exámenes y seguimientos en el informe del sprint, no los puntos. No sacar conclusiones antes de la semana 6: la novedad infla los números. Si en 8 a 10 semanas no se mueven, simplificar.

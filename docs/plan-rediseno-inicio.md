# Plan: Inicio claro, tema claro y gamificación sana

Base: capturas de Brilliant y Duolingo + informe de gamificación (feedback inmediato, progreso visible, rachas flexibles, sin castigos).

1. **Tema claro por defecto.** Fondo blanco, bordes finos, acento amarillo tipo Brilliant. Se acaba la estética retro: sin bordes gruesos "3D" en tarjetas, sólo el botón principal conserva el relieve. El oscuro queda opcional (sol/luna).
2. **Inicio = resumen.** Columna centrada y angosta: saludo, timer, una tarjeta del mes, "para hoy", una semana compacta y los últimos 3 registros. Fuera del Inicio: noticias, año completo, misiones/cofres/colección.
3. **Pestaña Noticias** (antes al fondo del Inicio).
4. **Pestaña Juego** con nivel, misiones, cofres y colección (el contenido de `loot-panel`). En Inicio queda una línea: misiones 1/3 + cofres para abrir.
5. **Barra de arriba tipo Brilliant**: píldoras (racha, gemas, vidas, monedas). Al tocar la racha se abre un popover con la semana (L M X J V S D), días activos 4/7, racha actual y máxima. Sin dramatismo cuando la racha está en 0.
6. Lógica nueva pura en `lib/streakweek.ts` con tests.

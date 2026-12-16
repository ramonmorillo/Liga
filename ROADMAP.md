# ROADMAP — Liga Manager → juego de gestión tipo Football Manager

Leyenda: **[DATO]** comprobado en el código o ejecutando; **[INTERP]** interpretación mía; **[REC]** recomendación.
Rama de trabajo: `fm-evolution`. Léete primero `CLAUDE.md`.

## 0. Estado

| Fase | Estado |
|---|---|
| 0 — Base técnica | ✅ Hecha (esta sesión) |
| 1 — Identidad y carrera | 🔄 En curso: 1A ✅ · 1B ✅ · 1C ✅ · 1D ✅ (Fase 1 completa) |
| 2 — Jugadores al estilo FM | ✅ (ver riesgos de tamaño del guardado) |
| 3 — Tácticas y motor de partido | ✅ (calibración provisional) |
| 4 — Día a día | ✅ (ver limitaciones) |
| 5 — Mercado | ✅ (ver limitaciones) |
| 6 — Pulido | ✅ (ver pendiente) |

## 1. Fase 0 — qué se hizo, con qué evidencia

**Hecho**
- Rama `fm-evolution`. `modules/` dividido en `core/` (rng, estado, guardado puro), `engine/` (27 módulos) y `ui/` (vistas por pantalla, renderers, storage).
- `seasonEngine.js` (1.773 líneas) → `season`, `dateRunner`, `calendar`, `league`, `cups`, `tournaments`, `tournamentSpecs`, `europe`, `europeSlots`, `externalTeams`, `seasonClose`, `coaches`, `sponsorships`, `finance`, `news`, `matchRecord`. `state.js` (568) → `core/state`, `newGame`, `clubs`, `players`, `coaches`. `ui.js` (644) → 8 archivos de vista.
- RNG con semilla (`core/rng.js`, mulberry32, estado en `state.rng`). Eliminados unos 50 usos de `Math.random` y los `Date.now`; ids con `uid()`.
- Eliminado el duplicado `data/second_division.js`, y código muerto: `generator.js` (nadie lo importaba), `generateKnockoutRounds`, las migraciones de partidas antiguas (`enrichLegacyState`, `normalizeExternalLeagueData`).
- `CURRENT_STATE_VERSION` 12 → **13**; clave de guardado nueva `liga-manager-fm-save-v13`; las partidas antiguas se ignoran.
- 23 pruebas (`npm test`): RNG, temporada completa determinista (campeón fijo con semilla 42), coherencia de clasificaciones (puntos = 3G+E, GF total = GC total, coincide con el archivo de partidos), guardar/cargar idéntico (y la simulación continúa igual tras cargar), reglas de arquitectura (sin `Math.random`, sin DOM en el motor, capas, ≤ ~400 líneas). Comprobado que las pruebas de clasificación **fallan** si se sabotea el reparto de puntos o los goles.
- `tests/benchmark.js`, `tests/ui-smoke.cjs` (opcional, Playwright).

**Verificación de que el comportamiento no cambió** [DATO]: con la semilla 42, el hash SHA-256 del estado completo tras una temporada y 40 fechas más es **idéntico** antes y después de partir los módulos (`03d3e934633f99d2`). Lo único que cambia el azar respecto al código original es lo esperado de pasar a un RNG con semilla (el original no era reproducible) y de barajar con Fisher-Yates en lugar de `sort(() => Math.random() - 0.5)` (este último es un barajado sesgado).
Interfaz (Chromium real): 11 pantallas, 2 temporadas completas con el botón, **0 errores de consola**; recargar conserva la partida; exportar→importar funciona; un JSON de versión 12 se rechaza con mensaje.

**Rendimiento base** [DATO] (`npm run benchmark`, este entorno): ~90 ms por temporada completa (Primera + Segunda + copas), ~0,25 ms por partido, partida nueva en ~22 ms.

**Decisiones tomadas**
- **RNG enlazado de forma global** (`bindRng(state)`) en lugar de pasarlo como parámetro por todo el código: cambio mínimo y sin tocar firmas (unos 50 usos en 10 archivos). Coste: si hay varias partidas vivas hay que enlazar la correcta; ya lo hacen los puntos de entrada del motor. **[REC]** En la Fase 3 el motor de partido debe recibir el generador como parámetro explícito (es el sitio donde la pureza importa para calibrar).
- **Estructura plana en `engine/`** (27 archivos, sin subcarpetas): menos rutas largas; los nombres indican la responsabilidad. Reevaluar si pasa de ~35.
- **Sin migraciones**: se borró todo el código de compatibilidad con v12 (el usuario lo pidió).
- `app.js` se queda en la raíz (252 líneas, bajo el límite); se parte cuando entre la bandeja de entrada (Fase 1).

## 2. Hallazgos de la auditoría

### Bugs
| # | Hallazgo | Evidencia | Prioridad |
|---|---|---|---|
| B1 | ✅ *Resuelto en 1A.* **El guardado reventaba en la temporada 3.** `localStorage.setItem` supera la cuota (~5 MB) y lanza excepción; la partida deja de guardarse. **Ya ocurría en `main`** (no lo introdujo la Fase 0). | [DATO] Reproducido en Chromium en ambas ramas: error en el clic ~130 (temporada 3), clave de ~5,2 M caracteres. Tras 5 temporadas el estado pesa 7,6 MB. | **Crítica** (bloquea una carrera de varias temporadas) |
| B2 | Causa de B1 | [DATO] Tras 2 temporadas (3,5 MB): `matchArchive` 47 %; `matchdaySummaries` 16 % **y** `history.matchdays` 16 % (mismo contenido duplicado); `_externalTournamentTeams` (caché) 2 %. `matchArchive` guarda eventos, goles y estadísticas de cada partido para siempre. | — |

### Límites del diseño que condicionan la Fase 1 (todos verificados en el código)
- **L1** El equipo del usuario es `firstDivision[0]` (`engine/newGame.js`, `userTeamId`). Varias partes del motor ya usan `userTeamId`, así que cambiarlo es viable.
- **L2** Ascensos/descensos y tamaño de ligas fijos a 16 equipos: `seasonClose.js` usa `slice(0, 2)`, `slice(-2)`, `slice(0, 14)`, `slice(2)`. La Copa toma 16 equipos de Primera (`tournaments.js:48`, `tournamentSpecs.js` `slots: 16`).
- **L3** ✅ (1B) El calendario usa **posiciones absolutas** (`anchors: [4]`, `[9]`, `[14,15]`, `[19]`…) pensadas para 30 jornadas de liga. Con 20 equipos (38 jornadas) las copas quedarían amontonadas al principio. Hay que derivarlas de la longitud de la liga.
- **L4** ✅ (1B) El número de jornadas se calcula **solo** con Primera (`buildSeasonCalendar`: `(n-1)*2`) y Segunda se juega en las mismas fechas. Segunda con 22 equipos tiene 42 jornadas > 38 de Primera: **sobrarían 4 jornadas sin jugar**. Hoy Segunda tiene 8 equipos, por eso no se nota.
- **L5** ✅ (1B) Si el usuario elige un club de Segunda, no juega la Copa (solo entran equipos de Primera).
- **L6** Las competiciones "europeas" y las ligas extranjeras son **inventadas** (`europe.js`, nombres como "Copa Estelar Dorada"). Siguen siendo válidas con la restricción 3.

### Deuda técnica
- Resuelta en la Fase 6: `render()` perezoso, estado de interfaz fuera del guardado, código de reparación de partidas antiguas, exports sin uso, `alert/confirm`, `transfers.js` largo.
- Se conserva `repairStuckSeasonTransition` (`seasonClose.js`): no es de partidas antiguas, es el disparador del cierre cuando la fecha pasa del máximo.
- Condición redundante en `cups.js` (`!round.twoLegged && (!round.twoLegged || …)`); sin efecto, limpiar cuando se toque.
- `randFloat` (`core/rng.js`) no se usa fuera del módulo, pero forma parte de la API documentada del RNG.

## 3. Preguntas para el jugador (decisiones de diseño sin resolver — no las he inventado)

1. ✅ **Ascensos y descensos — DECIDIDO (por recomendación, a petición del jugador):** 3 ascensos y 3 descensos directos, sin playoff. Configurable en `state.rules.promotions`. Reabrir si se quiere el playoff real.
2. ✅ **Copa — DECIDIDO (por recomendación):** la juegan Primera y Segunda juntas (`state.rules.cupDivisions`), con cuadro de potencia de 2 y los equipos de mayor prestigio exentos de la 1.ª ronda cuando faltan equipos. No se incluyen categorías inferiores (no tenemos esos clubes).
3. **Competiciones europeas.** ¿Mantener las inventadas actuales o usar nombres reales (Champions, Europa League)? Los nombres de competiciones también son marca; **[REC]** mantener inventadas y decirlo en la ayuda.
4. **Clubes extranjeros.** ¿Siguen ficticios? (Ahora sí.)
5. ⏳ **PROVISIONAL (sin respuesta; ver 1D):** hoy solo aviso, sin despido. **Muerte súbita del mánager.** Si la confianza de la directiva llega a cero, ¿hay despido y fin de partida, o solo aviso y "oferta de otro club"?
6. **Dificultad.** ¿Un único nivel o selector (afecta presupuesto inicial, tolerancia de la directiva, IA de fichajes)?
10. **Salarios y masa salarial.** Hoy los clubes no pagan sueldos (solo hay presupuesto, patrocinios y premios). ¿Quieres que cada jugador cobre un sueldo anual y que el presupuesto/ingresos se reequilibren? Afecta a toda la economía; no la he tocado.
7. **Granularidad del tiempo.** Hoy 1 "fecha" = 1 evento. ¿Seguimos así hasta la Fase 6 o se prefiere ya calendario por días con semanas de entrenamiento? (Afecta a la Fase 4.)
8. **Plantilla.** ¿Tamaño máximo (hoy 30) y mínimo (hoy 18) y reglas de extracomunitarios (hoy máx. 3) se mantienen? Son reglas inventadas del juego, no las reales.
9. **Revisión de la lista de clubes.** ¿Quién valida la lista de Primera/Segunda de la temporada que se quiera simular (ver 1C)?

## 4. Hoja de ruta por fases

> Cada fase termina con: `npm test` verde, `node tests/ui-smoke.cjs 1` sin errores, `ROADMAP.md` al día y commit en `fm-evolution`.
> Cada tarea lleva su criterio de aceptación entre paréntesis → debe poder comprobarse con una prueba o un comando.

### Fase 1 — Identidad y carrera
*Cambio respecto a la propuesta inicial [REC]: se divide en cuatro bloques ordenados por dependencia, porque la auditoría muestra que los clubes reales (20 y 22) **rompen** hoy el calendario (L2–L5) y que sin arreglar B1 no se puede jugar más de 2 temporadas.*

**1A — Guardado estable (prerrequisito, B1/B2) ✅ HECHO**
- [x] `saveGame` no lanza excepción: devuelve `{ok, emergency}`; si no cabe, compacta todos los partidos y reintenta una vez; si aun así falla, muestra el aviso rojo `#save-warning` (usa «Exportar partida JSON»).
- [x] Reducción de tamaño: `engine/archive.js` compacta los partidos de temporadas ya cerradas (solo quedan temporada, jornada, competición, ids de equipo, marcador y penaltis; el nombre se reconstruye con el id). Solo la temporada en curso conserva goles/eventos/estadísticas. Eliminado `history.matchdays` (duplicado que nadie leía). `matchdaySummaries` acotado a 60 (solo se lee el último).
- [x] Resultado medido [DATO]: 10 temporadas = **2,57 M caracteres** (antes 14,0); crecimiento ≈ 0,2 M/temporada en régimen. Pruebas en `tests/savesize.test.js` (< 3 M tras 10 temporadas, recarga con hash idéntico, crecimiento por temporada < 0,2 M, partidos antiguos compactos). Humo de interfaz de 4 temporadas (197 fechas) sin errores ni aviso; aviso verificado con cuota llena simulada.
- **Decisiones:** (a) `_externalTournamentTeams` **se sigue guardando** (0,16 M): regenerarlo al cargar consumiría azar en otro momento y rompería la reproducibilidad. (b) El detalle de partidos de temporadas pasadas se pierde a propósito: ninguna pantalla lo consulta [DATO: grep de `matchArchive`]. Si una fase futura quiere "historial de enfrentamientos", basta el registro compacto. (c) Umbral 3 M elegido con margen sobre los ~5,2 M de cuota medidos, porque la Fase 2 añadirá atributos por jugador (+tamaño). Si se queda corto: IndexedDB (Fase 6).
- **Pendiente [INTERP]:** el crecimiento residual viene de `firstDivision`/`secondDivision` (historiales por club), `europeExternal.history` e `history.*`. Vigilar con `savesize.test.js` al añadir datos por jugador en la Fase 2.

**1B — Divisiones y calendario configurables (prerrequisito de 1C; L2–L5) ✅ HECHO**
- [x] `engine/rules.js` + `state.rules = { promotions, cupDivisions }` (por defecto 3 y `['d1','d2']`); `createNewGame(seed, { firstDivisionTeams, secondDivisionTeams, rules })` acepta clubes y reglas propios.
- [x] `seasonClose.js` sin números fijos (ya no `slice(0,14)`, etc.). El calendario dura lo que la división más larga (`totalLeagueRounds`): con 20 y 22 equipos son 42 jornadas y Primera descansa las 4 últimas. Las copas internacionales escalan sus anclajes a la liga real; la Copa nacional usa `cupFormatFor(tamañoCuadro, jornadas)` (cuadro de 64 = Treintaidosavos…Final, semifinal a doble partido).
- [x] Copa de ambas divisiones: 42 equipos → cuadro de 64, 22 exentos (los de mayor prestigio), 10 partidos en la 1.ª ronda, 43 partidos en total; un club de Segunda puede ganarla.
- [x] Pruebas `tests/leagues.test.js` (8): 20/22 equipos durante 3 temporadas con todas las jornadas jugadas (380 y 462 partidos), tamaños constantes, 3 ascensos/descensos intercambiados bien, formato y reparto de la Copa; y que la prueba falla si el calendario se calcula solo con Primera (comprobado saboteándolo).
- **Evidencia de no regresión** [DATO]: con las reglas antiguas (`promotions: 2`, Copa solo de Primera) y los clubes actuales, el hash del estado tras 2 temporadas + 20 fechas (semilla 42, sin `rules`/`version`) es **idéntico** al de antes del cambio (`7e815f064892a588`).
- **Descubierto y arreglado en este bloque (ampliación de 1A):** con **42 clubes** el guardado de 10 temporadas pesaba 4,79 M caracteres (cuota ≈ 5,2 M). Ahora: partidos de temporadas cerradas como **tuplas cortas** en `history.pastMatches[temporada]` (fuera de `matchArchive`), `matchdaySummaries` limitado a 12 (solo se lee el último) y reintento de emergencia que vacía el detalle de la temporada en curso sin borrar los partidos. Resultado: **2,88 M a 10 temporadas con 42 clubes** (1,24 M en la 1.ª; ≈ +0,17 M/temporada; **extrapolación [INTERP]: ~4,5 M a 20 temporadas**, al límite). Prueba `savesize.test.js` con 20/22 equipos. **Vigilar en la Fase 2** (atributos por jugador).
- `STATE_VERSION` 14 y clave `liga-manager-fm-save-v14` (en 1C pasa a 15 / v15; el estado gana `rules` e `history.pastMatches`).
- Limitaciones conocidas: las categorías inferiores no existen; las eliminatorias de la Copa a partido único se deciden en prórroga/penaltis como antes; el calendario sigue siendo "1 evento por fecha" (la Copa no coincide con jornadas de liga).

**1C — Clubes reales y nueva partida ✅ HECHO (con la lista de clubes pendiente de revisión por el jugador)**
- [x] `data/clubs.js`: 20 de Primera y 22 de Segunda (borrador temporada 2025-26) con `name`, `shortName`, `colors`, `prestige`, `budget`, `strength`, `style`, `profile`. Sin escudos ni imágenes (prueba que recorre el repo). Escala calibrada con los ficticios (Primera fuerza 59–79; Segunda 50–58) para no alterar el comportamiento del motor.
- [x] Aviso **"LISTA PENDIENTE DE REVISIÓN"** (banner amarillo en toda la app mientras `state.clubsReviewed === false`) y botón «Marcar la lista como revisada» en la vista **Ayuda**. **[DATO/incertidumbre]** La composición de las ligas está escrita de memoria: puede no coincidir con la temporada que se quiera simular. Prestigio, presupuesto, fuerza, estilo, perfil y colores son **estimaciones mías**, no oficiales. Nota concreta: «Real Sociedad B» es un filial; en la realidad no podría ascender a Primera, aquí sí (el jugador decide si lo sustituye).
- [x] Vista **Ayuda** con aviso legal (juego no oficial ni afiliado; nombres solo como referencia; jugadores inventados).
- [x] Pantalla de **nueva partida** (se muestra al primer arranque y con «Nueva partida»): nombre de mánager, clubes reales (borrador) o ficticios (modo de pruebas), división, elegir club viendo prestigio/presupuesto/fuerza, semilla opcional (texto no numérico → se convierte en número reproducible).
- [x] `createNewGame(seed, { userTeamId, managerName, clubsReviewed, ... })` (L1 resuelto: ya no es siempre `firstDivision[0]`). `state.manager.name`, `state.clubsReviewed`. `STATE_VERSION` 15 y clave `liga-manager-fm-save-v15`. Los datos ficticios se quedan como modo de pruebas (las pruebas del motor los usan por defecto) — decisión: no retirarlos hasta que el jugador valide la lista real.
- **Comprobado:** `npm test` 41/41 (nuevo `tests/clubs.test.js`: 20+22 únicos, 2 colores hex, sin imágenes, correlación fuerza/presupuesto–prestigio > 0.9 y Primera > Segunda, partida con cada uno de los 42 clubes como club del jugador, 6 de ellos con temporada completa); ESLint limpio; `ui-smoke` 2 temporadas, 0 errores (elige un club de Segunda y un nombre con `<b>`: se escapa bien); capturas de pantalla de la pantalla nueva y de Ayuda revisadas.
- Limitación conocida: `Nueva partida` sigue usando `confirm()` (se elimina en 1D). La vista Equipos mantiene «Controlar este equipo» (cambiar de club a mitad de partida); decidir en 1D si se mantiene.

**1D — Directiva y bandeja de entrada ✅ HECHO (con una decisión provisional: pregunta 5)**
- [x] `engine/inbox.js` + `state.inbox` (máx. 100 mensajes: tipo, título, texto, leído, acción opcional con botón a una pantalla). Ids con contador propio (no tocan la semilla). Vista **Bandeja** con contador de no leídos en el menú.
- [x] **Cero `alert()`/`confirm()`** (eran 13): avisos propios (`ui/dialogs.js`: `toast`, `notify` que además guarda en la bandeja, y `confirmDialog` con ventana propia). Prueba que vigila app.js y `ui/`; el humo de interfaz falla si el navegador recibe algún diálogo (0 en la última pasada).
- [x] `engine/board.js`: objetivo de la directiva al empezar cada temporada según el **prestigio del club dentro de su división** (Primera: ganar la liga / top 6 / mitad superior / permanencia con margen / evitar descenso; Segunda: ascender / entre los 8 primeros / mitad de tabla) y **confianza 0–100** (inicial 60). Tras cada fecha: victoria +2, empate 0, derrota −2, y ±1 según vaya o no por encima del puesto exigido (desde 4 partidos). Al cerrar la temporada: cumplido +12; no cumplido −(8 + 2×puestos de diferencia, máx. 25). Avisos en la bandeja a < 30, < 12 y 0. Panel «Directiva» en el Dashboard. Los números (+2, −2, 60, 30/12…) son **mi propuesta**, ajustables; no están calibrados con partidas reales.
- **Decisión PROVISIONAL (pregunta 5, sin respuesta del jugador):** con confianza 0 **no hay despido ni fin de partida**: solo mensaje de la directiva. Elegí lo menos destructivo y fácil de ampliar; si se prefiere despido u «oferta de otro club», se añade en `board.js` (`WARNINGS`).
- [x] `app.js` partido: entrada de 79 líneas + `ui/actions.js` (acciones de pantallas), `ui/setup.js` (nueva partida), `ui/dialogs.js`, `ui/inboxView.js`.
- Pendiente consciente: el objetivo de **Copa** no se ha implementado (solo liga); y los mensajes de fichajes de la IA hacia el club del jugador aún no llegan a la bandeja (siguen en noticias). Candidatos a la Fase 5.
- `STATE_VERSION` 16 y clave `liga-manager-fm-save-v16` (el estado gana `inbox`, `inboxCounter`, `board`).
- **Comprobado:** `npm test` 46/46 (nuevo `tests/board.test.js`: objetivos monótonos con el prestigio y coherentes en ambas divisiones, confianza monótona y acotada, 2 temporadas con cierre de objetivo, bandeja acotada, ausencia de alert/confirm); ESLint limpio; `ui-smoke` 2 temporadas, 0 errores y 0 diálogos; flujo real en Chromium: «dar carta de libertad» → ventana de confirmación propia → aviso + mensaje en la bandeja (capturas revisadas).

### Fase 2 — Jugadores al estilo FM ✅ HECHA (con límites; ver «Pendiente» y «Riesgos»)
*Decisión técnica: `overall` se mantiene como **valor derivado y cacheado** de los atributos y la posición (`refreshOverall`), así alineaciones, partido, fichajes y premios no se tocan.*
- [x] **Atributos 1–20** (`engine/attributes.js`): 24 (8 técnicos, 6 mentales, 6 físicos, 4 de portero), guardados como lista de enteros `player.attrs` (poco espacio). `positionRating(attrs, posiciónEspecífica)` con pesos por las 12 posiciones de `positions.js`; `overall = round(valoración × 5)`. Los jugadores nacen con atributos coherentes con su posición (los delanteros finalizan, los centrales marcan, los porteros paran).
- [x] **Calidad del club coherente con su prestigio:** Spearman calidad media de plantilla vs prestigio ≥ 0,9 con los 42 clubes (prueba). [DATO medido] medias de plantilla ≈ fuerza del club (79,5 / 78,1 / … / 50,8).
- [x] **Potencial oculto** (`player.potential`, escala de partido) que frena el crecimiento y se agota a los 29 años; **personalidad** básica (Profesional, Ambicioso, Leal, Temperamental, Despreocupado) que modula el crecimiento. **Forma, moral, condición (`energy`) y contrato** ya existían y se mantienen.
- [x] **Progresión anual** (`engine/progression.js`) por edad y grupo de atributos, potencial, minutos jugados (partidos de liga / jornadas) y personalidad; sustituye el crecimiento uniforme. Pruebas: jóvenes de potencial alto crecen (>4 pts en 3 años), mayores de 32 decaen, el potencial frena, más minutos → más crecimiento, personalidad influye; 20 temporadas con 20+22 clubes: atributos siempre en [1,20], `overall` derivado, potencial ≥ overall.
- [x] **Ficha de jugador** (`ui/playerCard.js`): atributos agrupados con colores, mejores 3 posiciones, personalidad, contrato, condición/forma/moral. **El potencial ya no se muestra en ninguna pantalla** (se quitó la columna «Pot» y los «Pot» de los cambios de alineación; prueba con un valor imposible).
- `STATE_VERSION` 17, clave `liga-manager-fm-save-v17`. Cambia el consumo de azar (atributos y personalidad): `GOLDEN_CHAMPION_S1` sigue siendo «Real Rojo» (comprobado tras el cambio).
- **Riesgos medidos [DATO]:**
  - Guardado: 10 temporadas con 42 clubes = **2,93 M** (límite de prueba 3 M; cuota de localStorage ≈ 5,2 M); 20 temporadas ≈ 4,4 M. **Ya no hay margen para añadir más datos por jugador sin compactar** (p. ej. historial de forma, estadísticas por partido).
  - Deflación: la media de `overall` de la liga baja de 65,6 a ≈ 61 en 20 temporadas (la versión anterior bajaba de 65,8 a 62,2). Se debe a que los canteranos entran con la fuerza del club −10. No afecta al orden entre clubes, pero conviene revisarlo en la calibración (Fase 3).
- **Pendiente / limitaciones:** el **entrenamiento día a día** es de la Fase 4 (hoy solo influyen edad, potencial, minutos y personalidad); el motor de partido aún usa `overall` (no los atributos sueltos: Fase 3); fichajes de la IA siguen usando `potential` como criterio (es información interna del motor, no de la interfaz); jugadores con 18 años y 88 de media aparecen en clubes grandes (el reparto inicial es ±8 sobre la fuerza del club, sin correlación con la edad): pulir en la Fase 5.

### Fase 3 — Tácticas y motor de partido ✅ HECHA (calibración PROVISIONAL: objetivos sin verificar)
- [x] **Tácticas** (`engine/tactics.js`): mentalidad, presión, línea defensiva, ritmo y anchura (`team.tactics`, por defecto según el estilo del club). Se editan en la ficha del equipo y durante el partido en directo. Efecto como multiplicadores sobre ataque/defensa/construcción; la presión alta y el ritmo rápido cansan en la 2.ª parte. Prueba: mentalidad ofensiva → más ocasiones a favor **y** en contra.
- [x] **Motor por eventos** (`engine/matchEngine.js`, `narration.js`): 48 posesiones por partido; cada una puede dar ocasión (xG por ocasión, penaltis), tiro (según `fin` del tirador y portero), gol/autogol, asistencia, amarillas, doble amarilla/roja (10 contra 11), lesiones con sustitución automática. Perfil de cada once a partir de los **atributos** (creación, definición, defensa, construcción, presión, portero), condición física incluida.
- [x] **Dos modos, mismo código y mismo azar:** rápido (sin texto) y directo (con narración). La narración se elige **sin azar** (huella del minuto y del jugador); prueba: mismo resultado y mismos eventos en ambos modos, y jugarlo por tramos = jugarlo de golpe.
- [x] **Partido en directo** (solo liga, club del jugador): botón en el Dashboard → minuto a minuto (+10', descanso, final), **cambios** (máx. 5; el portero solo por portero), **ajustes tácticos**, **charla del descanso** (exigir/elogiar/calma, efecto pequeño) y estadísticas (posesión, tiros, xG). Al terminar el resultado se usa en la jornada (`state.presetResults`, `engine/liveMatch.js`). Limitación: si se recarga la página a mitad del partido, ese partido se simula normalmente.
- [x] **El generador se pasa como parámetro explícito** (`rand`) al motor de partido; `match.js` es la fachada que usa el generador de la partida.
- [x] **Rendimiento:** modo rápido < 1 ms por partido (prueba con 2000 partidos); 500 temporadas de Primera (190.000 partidos) en ≈ 110 s con `tests/calibrate.js`.
- [x] **Calibración** (`tests/calibrate.js [temporadas] [semilla]`; `K='{"CHANCE_BASE":0.4}'` prueba constantes sin editar el motor). Constantes en `K` de `matchEngine.js`. **[DATO medido]** 500 temporadas, Primera de 20 clubes reales:

  | Métrica | Rango objetivo (estimación, NO verificada) | Semilla 7 | Semilla 11 |
  |---|---|---|---|
  | Goles por partido | 2,4 – 2,9 | 2,63 | 2,57 |
  | Victoria local | 40 – 48 % | 44,2 | 43,9 |
  | Empates | 22 – 29 % | 23,5 | 24,0 |
  | Victoria visitante | 25 – 33 % | 32,3 | 32,1 |
  | Puntos del campeón | 80 – 95 | 92,2 | 84,0 |
  | Puntos del último | 20 – 35 | 25,4 | 24,4 |
  | El club más fuerte gana la liga | 30 – 60 % | **65,0 (fuera)** | 38,8 |
- **Lo que NO está verificado [INCERTIDUMBRE]:** los rangos objetivo son **estimaciones mías**; no los he contrastado con datos reales de la liga. El motor está ajustado a ellos, no a la realidad. Si el jugador aporta estadísticas reales (goles/partido, % local/empate/visitante, puntos del campeón y del último de varias temporadas), hay que re-ajustar `K`.
- **Limitaciones conocidas:** (1) «el más fuerte gana» depende de la semilla: el reparto inicial aleatorio de plantillas decide cuánto de dominante es el mejor club (65 % vs 39 %); el empate (23,5 %) y la victoria visitante (32,3 %) están cerca del borde de sus rangos. (2) El partido en directo solo cubre liga, no Copa ni internacionales. (3) Los equipos extranjeros simulados no tienen atributos y rinden de forma plana según su valoración. (4) Faltan roles por puesto y órdenes individuales; las formaciones afectan solo por las posiciones de los once. (5) Las posesiones fijan 48 fases por partido: no hay prórroga jugada (la Copa sigue resolviendo prórroga/penaltis aparte). (6) Los partidos del modo rápido ya no guardan texto de eventos: la pantalla de detalle lo genera al vuelo.
- `STATE_VERSION` sin cambios (17): las partidas antiguas siguen cargando; la táctica se rellena al jugar. **El consumo de azar cambió** (campeón de la semilla 42 en `tests/season.test.js` revisado y sigue válido).

### Fase 4 — Día a día ✅
**Decisión provisional sobre la Pregunta 7 [REC, sin respuesta del jugador]:** se mantiene «1 fecha = 1 evento» y cada fecha cuenta como **una semana de entrenamiento**. Si el jugador prefiere calendario por días, se rehace en la Fase 6.

**Hecho (`engine/training.js`, se ejecuta al inicio de cada fecha en `simulateMatchday`)**
- Entrenamiento semanal por clubes: enfoque (equilibrado/físico/técnico/táctico/porteros) e intensidad (baja/media/alta), editable solo en el club del usuario (panel en la ficha del equipo). Cuerpo técnico (`team.staff`: preparación física, técnica, porteros) que modifica la recuperación y el efecto del entrenamiento.
- Condición (`player.energy`): baja por minutos jugados (`minutesWeek`, lo rellena el motor de partido) y por la intensidad; se recupera cada semana según staff y edad. La condición baja resta rendimiento en el partido (`cond()` en `matchEngine.js`) y puntúa a la baja en la alineación automática.
- Lesiones por carga: en partido, el riesgo sube con la fatiga media del equipo en el campo (`K.INJURY` 0,009 → 0,007 para compensar); en entrenamiento, riesgo semanal proporcional a la intensidad y a la fatiga.
- Moral y forma: dependen de resultados (`team.lastResult`), minutos, personalidad (Temperamental/Leal) y un modificador simple de líderes. Ambas influyen un poco en el rendimiento.
- Rotaciones: la IA vuelve a elegir alineación si algún titular está agotado (< 55) o lesionado. El usuario recibe en la bandeja el aviso «Revisa tu alineación».
- El entrenamiento acumulado (`team.trainLog`) mejora el desarrollo anual por grupo de atributos (`trainingBoost` → `developPlayer`).

**Evidencia [DATO]**
- `npm test`: 73/73 (6 nuevas en `tests/training.test.js`: más intensidad ⇒ más lesiones y reproducible con semilla; más forma con más carga; jugar cada semana baja la condición y el descanso la recupera; el enfoque físico y un staff mejor aumentan el refuerzo físico y el crecimiento; ganar sube la moral y perder la baja; aviso al usuario y rotación de la IA; en una temporada completa < 1 % de titulares de la IA empiezan agotados).
- `ui-smoke` 2 temporadas: 0 errores de consola; panel de entrenamiento comprobado en Chromium.
- Calibración (60 temporadas): semilla 7 → goles 2,67, local 44,0 %, empate 23,2 %, visitante 32,8 %, campeón 91 pts, último 25 pts, el más fuerte gana 33 %; semilla 11 → 2,64 / 44,7 / 22,8 / 32,5 / 92 / 24 / **82 % (fuera de rango)**. La métrica «el más fuerte gana» sigue dependiendo de la semilla (ya pasaba en la Fase 3) [INTERP: no es un fallo de la Fase 4, pero no está resuelta].
- Tiempo: benchmark ≈ 143 ms/temporada (antes ≈ 84–111 ms): +30 % por el paso semanal sobre todos los clubes. Guardado de 10 temporadas con 20+22 clubes: 2,88 M caracteres (< 3 M); para lograrlo `matchdaySummaries` conserva 3 en vez de 12.
- Por cambio de azar: campeón de la semilla 42 en `tests/season.test.js` → «Club Deportivo Amarillo».

**Limitaciones [INCERTIDUMBRE]:** (1) no hay promesas a jugadores; los «líderes» son solo un modificador simple de moral. (2) La mejora por entrenamiento se aplica al cerrar la temporada, no semana a semana. (3) El staff es fijo (no se contrata ni mejora). (4) La alineación del usuario no rota sola: solo recibe aviso; un lesionado titular del usuario no se sustituye automáticamente. (5) Parámetros (coste de energía, recuperación, riesgos) son estimaciones mías, no datos reales. (6) `STATE_VERSION` sin cambios (17): las partidas antiguas cargan y rellenan entrenamiento/staff al jugar.

### Fase 5 — Mercado ✅
**Hecho**
- `engine/transfers.js` (404 líneas) dividido en: `transfers.js` (reglas de legalidad, ejecución única del traspaso `completeTransfer`, pago de cláusula; antes había dos copias casi iguales), `offers.js` (ofertas y contraofertas), `marketAI.js` (mercado de los clubes IA), `contracts.js` (carta de libertad y renovación), `valuation.js`, `scouting.js`. Ningún archivo supera ~320 líneas. Código muerto eliminado (`getMarketPlayers`).
- **Valor de mercado** (`valuation.js`): valoración², con factores de edad, contrato restante (más barato con contrato corto), posición y, en menores de 24, un peso del potencial oculto. Se usa al crear jugadores y cada cierre de temporada (tras renovar). Salario orientativo `wageFor` ≈ 7 % del valor (solo informativo).
- **Ojeadores** (`team.staff.scouting`, mostrado en el panel de entrenamiento): de jugadores de otros clubes la interfaz ya no enseña la valoración exacta ni los atributos, sino una **franja pública** (`70-79`). El usuario pide informes (cupo `6 + calidad/10` por temporada): valoración estimada con error (σ = `max(0,8; (100−calidad)·0,08)`), margen mostrado (±) y potencial en estrellas (1–5, también con error). El error se sortea una vez y se guarda: no se puede promediar repitiendo. El potencial real nunca se muestra.
- **Negociación**: el club IA acepta si la oferta llega a su precio (`askingPrice`: más caro con estrellas, más barato con jugador veterano o contrato corto), **contraoferta** si ofreces ≥ 85 % de ese precio (el usuario puede aceptar o retirar), rechaza si es menos. **Pagar la cláusula** (el vendedor no puede negarse). **Renovación** pedida por el usuario (1–4 temporadas, prima = 4 % del valor por temporada): el jugador la rechaza si su moral es < 45 (usa la moral de la Fase 4).
- La IA nunca deja su caja por debajo de 3 M al fichar; ofertas IA↔IA con contraoferta se resuelven al precio pedido si hay dinero.

**Evidencia [DATO]**
- `npm test`: 80/80 (7 nuevas en `tests/market.test.js`: monotonía del valor; error de ojeador medido —excelente < 2 puntos de media, malo > 2,5— y reproducible con semilla; cupo y un solo informe por jugador y temporada; aceptar/contraoferta/rechazo; cláusula y presupuesto; renovación con moral baja; **10 temporadas con 20+22 clubes sin presupuestos negativos y con plantillas entre 18 y 30**).
- Mercado IA: ≈ 11 traspasos por temporada entre 42 clubes (3 temporadas: 34 traspasos, 24 ofertas rechazadas).
- `ui-smoke` 2 temporadas: 0 errores; en Chromium la ficha de un jugador rival muestra solo la franja y, tras «Pedir informe», «≈82 (±3) · ★★★★☆».
- Guardado de 10 temporadas con 42 clubes: **2,92 M caracteres** (límite 3 M; margen estrecho, ver riesgos). Benchmark ≈ 132 ms/temporada.
- Cambio de azar: el campeón de la semilla 42 pasa a ser «FC Verde» (el ojeador de cada club consume azar al crearse).

**Limitaciones [INCERTIDUMBRE]**
1. Solo la ficha del jugador y la tabla de plantilla ocultan la valoración exacta de rivales; otras pantallas (alineaciones de partido, goleadores) aún muestran datos reales.
2. Los informes dan valoración y potencial, no atributo a atributo.
3. El salario no se descuenta del presupuesto (no existía masa salarial en el juego; ver pregunta 10). La «masa salarial» del roadmap queda sin implementar.
4. No hay cesiones, ni cláusulas negociables, ni agentes libres con búsqueda: solo traspaso, cláusula y renovación. La IA no hace contraofertas hacia el usuario como vendedor (acepta/rechaza él).
5. Todos los factores (edad, posición, 7 % de salario, 85 % de contraoferta) son **estimaciones mías**, no datos de mercado real.
6. El tamaño del guardado (2,92 M) está cerca del límite de 3 M: la Fase 6 debe compactar más (p. ej. historial de movimientos).
7. En una prueba de 10 temporadas un club llegó a 0,16 M de presupuesto (sin llegar a negativo): la economía de la IA es ajustada.

### Fase 6 — Pulido ✅
**Hecho**
- **Móvil (390 px):** 5 pantallas desbordaban en horizontal (anchura 749 px); corregido con CSS (`min-width: 0`, tarjetas con scroll, menú en una fila deslizable, botones de la barra lateral en 3 columnas). `tests/ui-smoke.cjs` ahora recorre todas las pantallas a 390 px y falla si alguna desborda.
- **Mercado global** (nueva pantalla «Mercado»): todos los jugadores de otros clubes en su último año de contrato, con filtro por posición, orden, ofertar, pagar cláusula, pedir informe y tus ofertas abiertas (con la contraoferta para aceptar/retirar). Antes había que entrar club por club.
- **«Continuar»** en el Dashboard: simula hasta 5 fechas y se detiene al acabar la temporada o cuando llega un mensaje nuevo a la bandeja (no pausa para jugar en directo: tus partidos se simulan).
- **Ayuda dentro del juego:** sección «Cómo se juega».
- **Intro de RM Sports** (`assets/intro-rm-sports.mp4`, 10 s, 6 MB, aportada por el autor; `ui/intro.js`): se ve una vez por sesión del navegador, empieza sin sonido (los navegadores bloquean el audio automático; botón para activarlo), se salta con «Saltar intro» o Esc, y no sale con `?sinintro` ni con «reducir movimiento». Si el vídeo no carga, el juego sigue. Comprobado en Chromium: reproduce a 1920×1080, se salta, no se repite al recargar. [INCERTIDUMBRE] No probado en móvil real/Safari; el vídeo añade 6 MB a la descarga de la primera visita.
- **Renderizado perezoso:** `render()` solo construye la pantalla activa (antes las 16).
- **Estado de interfaz fuera del guardado:** `ui`, `selectedTeamId`, `selectedMatchId` y `selectedCalendarWeek` (`UI_KEYS` en `core/state.js`) ya no se guardan ni se exportan; al cargar se reponen sus valores por defecto. No requiere cambiar `STATE_VERSION` (las partidas v17 cargan; esas claves se ignoran).
- **Guardado más ligero:** al cerrar temporada se descartan las ofertas de traspaso ya resueltas, el historial de traspasos por temporada se limita a 250 y los eventos financieros a 300. 10 temporadas con 20+22 clubes: **2,92 M → 2,75 M** caracteres.
- **Limpieza:** eliminados `repairInternationalCalendarState`, `repairCalendarEventIntegrity`, los alias de torneos antiguos, `getFreeCoaches`, `validateLineup`, `lineupStrength` y 7 `export` sin uso externo.

**Evidencia [DATO]**
- `npm test`: 83/83 (3 nuevas en `tests/phase6.test.js`: el estado de interfaz no se guarda y se repone; el mercado global y la ficha de rivales no muestran la valoración exacta ni los atributos).
- `ui-smoke` 2 temporadas: 14 pantallas, 0 errores de consola, 0 desbordes a 390 px, «Continuar» sin errores.
- Repintado medido en Chromium (clic de menú, incluye guardar en localStorage): **≈ 13 ms** por pantalla a 1200 px (antes ≈ 16 ms); el mayor coste es serializar la partida (≈ 1,2–2,7 M caracteres). Benchmark ≈ 133 ms/temporada.
- Sin cambios de azar: el campeón de la semilla 42 sigue siendo «FC Verde».

**Pendiente / decisiones [INCERTIDUMBRE]**
1. **IndexedDB: no lo he hecho.** Con 2,75 M de 5,2 M de cuota tras 10 temporadas basta con localStorage, pero a 20+ temporadas el margen se agota (la prueba de 20 temporadas lo comprueba solo en el motor). Si el jugador quiere carreras largas, migrar a IndexedDB (cambiaría `storage.js` a asíncrono).
2. Tablas no ordenables por columna (salvo el mercado) ni vista móvil de tabla compacta: en móvil las tablas anchas se desplazan en horizontal dentro de su tarjeta.
3. La barra lateral sigue siendo una lista de botones (en móvil, una fila deslizable); no hay rediseño visual «estilo FM» más allá de lo existente.
4. No he probado en un móvil real ni en Safari: solo Chromium con 390 px de ancho.
5. Siguen sin respuesta las preguntas 3–10 de §3.

### Rediseño de la interfaz (tras la Fase 6) ✅
Petición del autor: pantallas más atractivas, botón de inicio, «Selecciona tu club» y una dinámica más sencilla.
- **Flujo nuevo:** intro → **pantalla de inicio** (Empezar / Continuar con resumen de la partida / Nueva partida / Cómo se juega) → **Selecciona tu club** (tarjetas con escudo, colores del club, barras de prestigio/dinero/plantilla y dificultad orientativa; pestañas Primera/Segunda; botón «Dirigir al …») → juego.
- **Menú simple:** de 16 pantallas sueltas a 7 secciones (Inicio, Mi club, Partidos, Competiciones, Mercado, Bandeja, Más) con pestañas secundarias; «Más» es un menú de tarjetas (Historia, Palmarés, Fin de temporada, Ayuda, Exportar/Importar, Menú principal, Nueva partida).
- **Inicio del juego:** tarjeta grande con «Tu próximo partido» (escudos, rival, posición) y los botones Jugar fecha / Mi partido en directo / Continuar; debajo, clasificación centrada en tu club, directiva, forma (últimos 5 resultados), estado de la plantilla (lesionados/cansados) y novedades. Tras jugar una fecha se queda en Inicio y el aviso incluye tu resultado.
- **Estilo:** tema oscuro con los colores de TU club (variables `--club`/`--club2`, `ui/theme.js`, con filtro de colores demasiado claros u oscuros), tarjetas con relieve, botones grandes, etiquetas de posición y valoración por color, tablas con filas alternas y tu club resaltado, controles oscuros, menú inferior/lateral deslizable en móvil.
- **Evidencia:** `npm test` 83/83; `ui-smoke` 2 temporadas, 0 errores, 0 desbordes a 390 px, recorre también las pestañas secundarias; capturas revisadas (inicio, selección, inicio del juego, Mi club, Mercado; escritorio y móvil).
- **Limitaciones [INCERTIDUMBRE]:** las pantallas internas (Mi club, calendario, partidos, historia) tienen el estilo nuevo pero la **estructura** de siempre (Mi club sigue siendo denso); el fondo de la pantalla de inicio es CSS, no una imagen; no probado en móvil real/Safari; la dificultad de cada club es una estimación (fuerza relativa en su división).

## 5. Registro de cambios del motor (para el golden y la calibración)
| Fecha | Cambio | `GOLDEN_CHAMPION_S1` (semilla 42) |
|---|---|---|
| Fase 0 | RNG con semilla + reestructuración (comportamiento equivalente) | Real Rojo |
| 1B | Reglas por defecto 3 ascensos/descensos y Copa de Primera+Segunda (cambia el consumo de azar de la Copa); con reglas antiguas hash idéntico | Real Rojo (sin cambio) |

### Rediseño de «Mi club»
- Cabecera propia (escudo, estadio, afición, entrenador, presupuesto, equipaciones) y pestañas con iconos a ancho completo: Plantilla · Once y táctica · Entrenamiento · Patrocinio · Economía · Mercado · Palmarés.
- La táctica (formación y 5 ajustes) pasa a «Once y táctica»; el entrenamiento y el cuerpo técnico (cesar/contratar) a «Entrenamiento».
- Condición/forma/moral de la plantilla se ven como barras de color. Todos los `data-action` se mantienen igual. Sin cambios de motor ni de estado.

### Escudos de los clubes
- Mecanismo hecho: `data/crests.js` (clave estable = nombre del club sin tildes; el id `d1-3` no sirve porque depende del orden), componente único `crestSvg` (renderers.js) y `crestLoader.js`. El archivo se superpone al escudo genérico y solo se muestra si carga bien; sin archivo no se pide nada al navegador.
- Se ve en clasificación, calendario/jornada, tarjetas de partido, detalle y partido en directo, inicio, selección de club, «Mi club» y «Todos los equipos». Local/Visitante van etiquetados.
- **Pendiente: los 42 escudos.** No hay ninguno en el proyecto y no los he descargado ni dibujado (marcas registradas; la red de esta sesión tampoco llega a fuentes oficiales). Lista: `node tests/crests-report.js`. Instrucciones: `assets/crests/LEEME.md`.
- Pregunta para el dueño: ¿de dónde saldrán los archivos autorizados (club/LaLiga/licencia)? Segunda División no es «LaLiga» estricta (LaLiga Hypermotion): está incluida igualmente.
- **Importador de escudos:** `node tests/crests-import.js <carpeta> [--dry]` empareja los archivos por nombre de club (tolera FC/CF/RCD…, no adivina si hay duda), los copia a `assets/crests/`, reescribe `data/crests.js` e informa de los que no encajan. Probado con archivos de prueba en una copia; el proyecto sigue con 0/42.
- **Bloqueo real para los escudos:** conseguir los archivos autorizados (decisión tuya) y que la lista de clubes esté validada (pregunta 9 de §3), porque cada escudo se asocia al nombre del club.
- **38 de 42 escudos incluidos (13-12-2026)**, sacados de la web oficial de LaLiga a petición del dueño (PNG 120 px; nítidos hasta ~60 px, algo blandos en la tarjeta grande de «Próximo partido» en pantallas de alta densidad). Origen y aviso de marca en `assets/crests/LEEME.md`. **Licencia de redistribución no verificada.**
- **Pendientes (4):** Real Zaragoza, SD Huesca, CD Mirandés, Cultural Leonesa: la web de LaLiga ya no los lista (temporada 2026-27); siguen con el escudo genérico.
- **Hallazgo importante [INCERTIDUMBRE]:** la web muestra la temporada **2026-27**, y su lista de clubes **difiere de la del juego (2025-26, borrador)**: en Primera aparecen RC Deportivo, Racing, Málaga, Elche y Levante, y en Segunda Eldense, CD Tenerife, CE Sabadell, Celta B, Girona, Mallorca, Valladolid, Granada, Oviedo… Pregunta 9 de §3 sigue abierta: decidir si se actualiza la lista de clubes; Eldense, Tenerife, Sabadell y Celta B ya tienen escudo en la hoja pero no están en el juego.
- **Lista de clubes actualizada a 2026-27 (13-12-2026)** según las páginas de clubes de laliga.com (decisión del dueño; cierra la pregunta 9 en lo que a la composición se refiere). Entran: RC Deportivo, Real Racing Club y Málaga CF suben a Primera; Girona, Mallorca y Oviedo bajan a Segunda; nuevos en Segunda: CD Eldense, CD Tenerife, CE Sabadell, RC Celta B. Salen: Real Zaragoza, SD Huesca, CD Mirandés, Cultural Leonesa.
- **[INCERTIDUMBRE]** Prestigio, presupuesto, fuerza, estilo, perfil y colores de los 4 clubes nuevos y de los que cambian de categoría son **estimaciones mías** (la fuerza respeta las bandas del motor: Primera 59–79, Segunda 50–58). «RC Celta B» y «CD Eldense» llevan el nombre tal como figura en la web (el filial puede llamarse oficialmente de otra forma). La lista sigue marcada «pendiente de revisión» hasta que el jugador la valide.
- **Escudos: 42 de 42.** Sin pendientes.

### Mejoras de juego (14-12-2026)
- **Nombre del mánager:** pantalla propia antes de elegir club («¿Cómo te llamas, mánager?»); sin nombre no se puede continuar; sale en la cabecera, en el hero de Inicio y se guarda en la partida. En la selección de club hay un botón para cambiarlo.
- **Dinámica de partido:** (1) tras «Jugar fecha» sale un **resumen animado** de tu partido (marcador que sube, goles ⚽, penaltis 🎯, autogoles 🙈, penaltis fallados ❌, tarjetas 🟨🟥, lesiones 🩹), veredicto con confeti si ganas y los demás resultados con iconos; se puede saltar (Esc o «Saltar»); con «reducir movimiento» del sistema aparece ya completo. (2) En «Mi partido en directo»: botón **▶ Ver partido** (retransmisión automática que se detiene en goles/rojas con cartel), barra de minutos con marcas de goles, incidencias con iconos y paradas 🧤.
- **Motor:** nuevos eventos informativos `penaltyMiss` (todos los partidos) y `save` (solo directo). No consumen azar: el campeón de la semilla 42 sigue siendo «FC Verde»; la prueba de «directo = rápido» ignora las paradas.
- **Competiciones europeas con clubes reales (14-12-2026):** decisión del dueño (cierra las preguntas 3 y 4 de §3). Datos en `data/europeClubs.js`: las 6 ligas simuladas son ahora Premier League, Bundesliga, Serie A, Ligue 1, Primeira Liga y Eredivisie, con los clubes de cada país que figuran en las listas de la UEFA Champions League, Europa League y Conference League 2026/27 en es.uefa.com (consultadas 14-12-2026; 5–8 clubes por país). Las competiciones se llaman UEFA Champions League (clave `champions`), UEFA Europa League (`cupWinners`), UEFA Conference League (`continental2`) y Supercopa de Europa; las claves internas no cambian.
- **[INCERTIDUMBRE]** Fuerza y prestigio de cada club extranjero, y sus colores, son **estimaciones mías**. El **formato sigue siendo el simplificado del juego** (cuadros de 8/8/16 equipos con campeón y copero de cada país + los clasificados españoles), no la fase de liga real de la UEFA, y cada liga extranjera solo tiene los clubes de la lista de la UEFA (no la liga completa). Los jugadores de esos clubes no existen (plantilla genérica). Sin escudos de clubes extranjeros (solo escudos de LaLiga). En partidas ya empezadas, las ligas europeas antiguas se sustituyen al cerrar la temporada.

## Pedido de rediseño (cinco cambios) — avance
- [x] **Calendario mensual** (`ui/calendarView.js`, `ui/dates.js`): rejilla por meses con solo los partidos del usuario, escudo y nombre del rival, Local/Visitante, resultado coloreado (V/E/D) y enlace al detalle. Las fechas son orientativas (liga en sábados desde mediados de agosto, copa/Europa entre semana): el motor no tiene fechas reales. Cálculo de fechas a mano (sin `Date`, lo vigila una prueba). Copa/Europa muestran «Rival por sortear» mientras el equipo siga vivo.
- [x] **Cuadro final** (`ui/bracketView.js`): Copa, Supercopa y competiciones europeas como árbol con conectores, escudo, ida/vuelta/global, «Pasa directo» y rondas futuras como «Por determinar»; campeón con trofeo. Los clubes no LaLiga llevan escudo genérico con sus colores.
- [x] **Once estilo televisión** (pestaña «Once y táctica»): franja de club con formación y ajuste del entrenador, fichas redondas con nota, barra de apellido y aro de color según adaptación al puesto (verde ≥90 %, ámbar ≥70 %, rojo), banquillo en fichas. 
- [x] **Mercado simple y jugable** (`ui/marketView.js`): tarjetas con escudo, precio y botón Ofertar/Cláusula/Informe; filtros por posición, «Puedo pagarlo» y orden; pestañas Fichar · Ofertas · Mi plantilla (vender, rechazar, renovar). Nota: los precios de la lista de pruebas superan el presupuesto inicial (€70 M); es un tema de calibración económica, no de interfaz.

## Segundo pedido de mejoras (16-12-2026)
- [x] **Resumen de fecha**: «Otros resultados» solo muestra la división del usuario (antes mezclaba Primera y Segunda).
- [x] **Descenso por deudas** (`engine/solvency.js`): aviso 1 («Situación económica grave») al pasar a saldo negativo y último aviso al 60 % de la temporada. Si cierra en negativo (tras cobrar premios) desciende y sube en su lugar el mejor club de Segunda con cuentas sanas; también vale para clubes de la IA; el descendido empieza con presupuesto 0 (saneamiento). **Decisión mía, a confirmar:** en Segunda no hay categoría inferior, así que solo hay sanción de confianza (−15) y el presupuesto se pone a 0.
- [x] **Cantera** (`engine/youth.js`, `ui/youthView.js`): cada temporada nueva sale 1 promesa (máx. 3 pendientes) con contrato juvenil. En «Mi club › Plantilla»: Quedármelo (contrato 3 años; plantilla máx. 30) o Venderlo (80 % de su valor de mercado). Si no decides antes del cierre se va libre. Campo `team.youthPending` opcional: sin cambio de versión de partida. Solo el club del usuario (la IA ya promociona canteranos automáticamente).
- [x] **Entrenamiento con efecto real** (`training.js`): nueva «puesta a punto» (0–100, `team.sharpness`, por defecto 60) que sube o baja cada semana según intensidad, cuerpo técnico y cansancio de los titulares; escala el perfil de partido de TODOS los clubes (−8 % a +8 %) y el foco elegido da un extra (técnico → creación/definición, táctico → defensa, físico → presión, porteros → portero). Medido con 120 temporadas en un club medio: baja ≈ 39,3 pts · media ≈ 40,9 · alta ≈ 40,3 (la intensidad alta compensa menos por el cansancio/lesiones). Ruido alto: diferencias de 1-2 puntos.
- [x] **Realismo de partidos** (`matchEngine.js`, constantes `K`): tarjetas rojas 0,48 → 0,14 por partido (la doble amarilla era casi automática), amarillas 3,3 → 4,1, penaltis 0,17 → 0,26. Los valores de referencia (≈4-5 amarillas, ≈0,1-0,15 rojas, ≈0,25-0,3 penaltis por partido en Primera) son **aproximaciones mías, NO verificadas con datos**. `GOLDEN_CHAMPION_S1` cambia a «Club Deportivo Amarillo» (cambio intencionado del motor).
- Preguntas para el jugador: ¿qué te parece poco realista en los partidos (goleadas, posesión, cambios de la IA, lesiones, árbitros…)? Sin ejemplos concretos solo he podido corregir las tarjetas y los penaltis; ¿hay que avisar al mánager también de otras cosas (p. ej. salarios, ROADMAP Q10)?

## Europa completa y simulaciones visibles (16-12-2026)
- [x] **Competiciones europeas desde octavos**: Champions, Europa League y Conference tienen 16 clubes cada una (Octavos, Cuartos, Semifinal ida y vuelta, Final a partido único), con fechas escalonadas. Plazas de la liga del usuario: 4 / 3 (con el campeón de copa) / 2, escaladas en ligas pequeñas. Clubes extranjeros: se reparten en cascada por puesto final en su liga (Champions → Europa → Conference); 48 clubes distintos por temporada. Las Ligas extranjeras solo tienen 40 clubes en los datos, así que casi todos juegan Europa; es una **limitación de los datos**, no realista.
- [x] **Simulaciones visibles**: si tu club no juega en la fecha (copa o Europa), sale un resumen con todos los partidos, marcador, ida/vuelta y goleadores (`ui/digestView.js`). La pestaña Partidos muestra también «Copas y Europa» de la última fecha. Los «Otros resultados» ya muestran nombre y colores de clubes extranjeros.
- Sigue igual: en la temporada 1 no hay torneos europeos (las plazas salen de la clasificación del año anterior) y la Supercopa de Europa se salta en la temporada 2 (aún no hay campeones del año anterior). ¿Quieres que haya Europa desde la temporada 1 (plazas por prestigio)? Cambiaría las semillas.
- Mercado: pestañas «Ofertas» y «Mi plantilla» rediseñadas en tarjetas (la mejor oferta destacada).

## Economía a escala del nivel (16-12-2026)
- [x] **Valor de mercado por media** (`valuation.js`): curva exponencial `0,2 M€ · e^(0,1528·(media−45))` (≈ 0,2 M€ con 45, 4 M€ con 65, 20 M€ con 75, 90 M€ con 85) × edad × contrato × posición. Antes era cuadrática y plana (un jugador de 45 valía 27 M€). Mediana en la partida de prueba: Primera ≈ 19,5 M€ y Segunda ≈ 1,2 M€ por jugador.
- [x] **Presupuesto según el nivel del club** (`levelBudget`): `6 M€ · e^(0,115·(fuerza−52))` → ≈ 6 M€ (cola de Segunda), 22 M€ (líder de Segunda), 64 M€ (cola de Primera), 150 M€ (líder de Primera). Sustituye al campo `budget` de los datos de clubes (que queda sin usar).
- [x] **Taquilla** (`engine/gate.js`): cada partido en casa ingresa `asistencia × precio × importancia` (precio ≈ 25-35 € en Primera y 8-16 € en Segunda; importancia: Liga ×1, partido grande ×1,15, Copa ×1,15, Supercopa ×1,4, Europa League ×1,5, Champions ×1,9, multiplicado por la ronda: octavos ×1 … final ×1,8). Los clubes extranjeros simulados no tienen economía. Se ve en Mi club › Economía y en el detalle del partido.
- Reajustes por coherencia: aforo según prestigio (Primera 30-80 mil, Segunda 9-25 mil; antes aleatorio), afluencia base 0,62 → 0,50 (todos los estadios estaban al 100 %), patrocinio ≈ 16 % del nivel económico del club y premios (Liga 60 M€, Copa 20 M€, Champions 100 M€, Europa League/Conference 40 M€, ascenso 12 M€; antes 100/50/500/200/25).
- **Riesgo conocido (ROADMAP Q10):** sigue sin haber gastos (salarios), así que el dinero solo crece: taquilla ≈ 20-40 % del presupuesto inicial al año. Recomendación: cobrar los salarios semanalmente (hoy ≈ 7 % del valor al año, que en Segunda es muy poco frente a la taquilla) y revisar el 7 %.

## Ligas de Inglaterra, Italia, Alemania y Francia (solo 1.ª división) — fases 1-4 HECHAS (16-12-2026)

**Datos medidos (no estimados):** el motor completo cuesta ≈19.000 caracteres de partida por club (jugador ≈677). 42 clubes = 0,89 M al empezar y 1,99 M tras 5 temporadas; el tope de la prueba es 3 M tras 10 temporadas. Añadir 76 clubes completos sumaría ≈1,44 M al inicio → **no cabe**. Una liga de un solo grupo (18 clubes, `promotions:0`, `cupDivisions:['d1']`) simula una temporada entera sin errores (40 fechas, 0,57 M). El código asume dos divisiones en ~34 archivos (140 referencias).

**Decisión de diseño recomendada: dos niveles de detalle.**
- **Nivel completo** = el país del jugador (plantillas, fichajes, tácticas…). Hoy España.
- **Nivel ligero** = las demás ligas: tabla real de clubes, fuerza por equipo, sin jugadores individuales. Coste estimado ≈1 k caracteres por club.

**Fases (cada una: tests verdes, ui-smoke, commit en español):**
1. *Datos* (`data/leagues.js`): clubes 2026-27 (EN 20, IT 20, DE 18, FR 18) con nombre, corto, colores, fuerza, prestigio. Escritos de memoria → marcados «borrador pendiente de revisión». Escudos genéricos salvo autorización.
2. *Motor ligero* (`modules/engine/foreignLeagues.js`): calendario ida/vuelta con `scheduler.js`, partidos con el generador de goles de `europe.js`, jugados fecha a fecha con el calendario del jugador. Todo el azar por `rng.js`. Cambia el consumo de azar → actualizar `GOLDEN_CHAMPION_S1`.
3. *Pantalla «Ligas»* (nav): selector de país, clasificación y resultados de la fecha.
4. *Europa por posición real*: las plazas europeas salen de la tabla real de cada liga (hoy son 6 ligas ficticias de 5-8 clubes). Sustituye `europe.js`/`externalTeams.js`; los 40 clubes externos actuales pasan a ser los reales.
5. *(Opcional, la más cara)* Elegir país jugable: mapear el país elegido a `firstDivision` con `promotions:0` y sin Segunda. Evita refactorizar los 34 archivos, pero la Copa y Europa deben revisarse.

**Incertidumbres:** composición exacta 2026-27 y fuerzas (mías, ajustables); los escudos requieren autorización y, si se quieren de webs oficiales, ampliar el acceso de red del entorno; el reparto de plazas europeas real (UEFA) es una aproximación.

**Preguntas para el jugador:** (a) ¿Primero solo verlas (fases 1-4) y después, si se quiere, jugarlas (fase 5)? Recomendado. (b) ¿Autorizas escudos de alguna fuente? Si no, genéricos.

**Estado (fases 1-4 hechas, 5 pendiente):** `data/europeClubs.js` lleva ahora las 4 ligas completas (EN 20, IT 20, DE 18, FR 18; marcadas `full:true`; composición 2025-26, **a revisar para 2026-27**; fuerzas/prestigios estimados). `modules/engine/foreignLeagues.js` (sustituye a `europe.js`) las juega fecha a fecha desde `dateRunner.js` (también Portugal y Países Bajos, con pocos clubes). Estado en `state.foreign` (≈19 k caracteres; campo opcional, sin subir versión). Al cerrar, `closeForeignSeason` entrega las tablas finales a `state.europeExternal` (que ya leía `tournaments.js` para los 16 clubes por torneo europeo) y el historial queda compacto. Pantalla Competiciones › Ligas (`ui/foreignView.js`): clasificación y resultados por jornada. Calibración (120 temporadas de liga, objetivos míos NO verificados): campeón ≈82 pts, último ≈23, 2,78 goles/partido, local 45 %/empate 23 %/visitante 32 %; el más fuerte gana el 63 %. El campeón dorado de la temporada 1 no cambió. Pruebas: `tests/foreign.test.js`.
**Límites:** sin jugadores ni goleadores en esas ligas; sin ascensos/descensos extranjeros (los mismos clubes cada año); copa extranjera simplificada (campeón por sorteo ponderado); escudos genéricos con los colores del club. **Fase 5 (liga jugable de otro país):** pendiente de tu decisión.

**Escudos de las ligas extranjeras (16-12-2026):** el dueño autorizó premierleague.com, legaseriea.it, ligue1.com y bundesliga.com. Hecho: **Serie A** (20 escudos `.webp` de media-sdp.legaseriea.it; y su lista de clubes pasa a la de 2026-27 que publica la Lega: entran Frosinone, Monza y Venezia; salen Verona, Cremonese y Pisa; cambia el campeón dorado a 'FC Verde'). No hecho: **Bundesliga** (la web responde 403 «Forbidden for non bundesliga top level usage»: bloquea el uso automatizado y no la salto), **Ligue 1** (solo publica escudos monocromos `/images/clubs/monochrome/`), **Premier League** (los escudos no están en el HTML estático y la ruta que probé del CDN devuelve «Access Denied»). Esas tres siguen con escudo genérico.

## Fase 5 hecha: elegir país y club (16-12-2026)
Al empezar, el selector de club tiene país (España, Inglaterra, Italia, Alemania, Francia). `data/countries.js` define cada país (nombres de liga/copa, `rawClubsFor`) y convierte la escala de fuerza de europeClubs.js (56–83) a la del motor (59–79) y viceversa. Fuera de España: **una sola división, sin ascensos ni descensos** (decisión del dueño), `rules {promotions:0, cupDivisions:['d1']}`, `state.country`. España pasa a liga ligera cuando juegas en otro país (`foreignMetas`, liga `iberia`) y sus clubes juegan Europa por su posición. Pantallas: «Primera/Segunda» salen del país (`countryOf(state)`), la pestaña Segunda se oculta sin segunda división; el aviso de deudas dice que la directiva retirará su confianza (−15) en vez de descender. Bug corregido: con `promotions:0`, `slice(-0)` vaciaba Primera al cerrar temporada. Se añadió la nacionalidad Inglaterra a los nombres de jugadores. Pruebas: `tests/foreign.test.js` (4 países × 2 temporadas).
**Límites / por revisar:** economía calibrada para España (presupuestos, taquilla, salarios) y aplicada tal cual a otros países; listas de clubes inglesa, alemana y francesa de 2025-26 (la Serie A es la de 2026-27); sin escudos de Premier, Bundesliga y Ligue 1 (escudo genérico); la jerga de la Ayuda y la Copa siguen siendo genéricas («Copa»); los jugadores generados tienen nacionalidades al azar (no sesgadas al país del club); el objetivo de la directiva y los premios se calculan igual que en España.

**Marca y listas 2026-27 (16-12-2026):** el dueño pidió escudos y plantillas de clubes desde marca.com; el entorno no permitió añadir ese host (la petición se rechazó), así que no se ha leído. Alternativa hecha: **Ligue 1** actualizada con ligue1.com (entran Le Mans y Troyes; salen Metz y Nantes; fuerza/prestigio/colores de los dos nuevos son estimaciones). Campeón dorado → 'Real Rojo'. Pendientes de actualizar para 2026-27: Premier (premierleague.com no sirve la lista en el HTML), Bundesliga (la web da 403). Pendiente de decidir: si se permite marca.com.

**Escudos Premier/Bundesliga/Ligue 1 — descartado por ahora (16-12-2026):** marca.com (host no permitido), bdfutbol.com (Cloudflare anti-bots), football-data.org (exige clave) y TheSportsDB (clave de pruebas: solo 10 clubes por liga y varios clubes sin resultado: Brighton, Nottingham Forest, Mainz, Hamburgo, PSG, Lille…; además sus ligas por club son poco fiables). No se consiguen todos los escudos, así que se dejan genéricos (decisión del dueño: «si no consigues todos, déjalo»). Vía alternativa: que el dueño suba los archivos y usar `assets/crests/LEEME.md`.

## Eurocopa y Mundial (16-12-2026) — hecho
**Cuándo:** al cerrar la temporada 2 → Eurocopa; 4 → Mundial; 6 → Eurocopa; 8 → Mundial… (`tournamentAfterSeason`). Es un «intermedio»: mientras dura (`state.national.interlude`), «Jugar fecha»/«Continuar» avanzan un día del torneo (7 días la Eurocopa, 9 el Mundial) y el calendario de clubes no se mueve. **Datos:** `data/nations.js` (80 selecciones, valoraciones 50-92 y confederación = estimaciones MÍAS, no ranking FIFA) y banderas SVG locales en `assets/flags/` (flagcdn.com, descargadas una vez). **Eurocopa 32 selecciones:** la Eurocopa real tiene 24 (6 grupos); como pediste 32, uso 8 grupos de 4, pasan 2 → octavos, cuartos, semifinales y final (sin 3.er puesto). **Mundial 48 (formato 2026):** 12 grupos de 4, pasan 2 + los 8 mejores terceros → dieciseisavos, octavos, cuartos, semifinales, 3.er puesto y final. **Simplificaciones:** cuadro de dieciseisavos por cabezas de serie (no la tabla oficial de la FIFA); sorteo por 4 bombos de nivel sin restricciones de confederación ni anfitriones; clasificación = mejores valoraciones por confederación (UEFA 16, CONMEBOL 6, CONCACAF 6, AFC 8, CAF 9, OFC 1 + 2 repescas) con algo de ruido; los clubes no ceden jugadores; goles tipo Poisson, prórroga y penaltis. **Dirigir una selección (solo Mundial):** al empezar el torneo (día 0) aparece «Dirigir una selección»; la elegida es un equipo completo con plantilla inventada y nacionalidad del país, pasa a ser tu equipo hasta el final (tu club vuelve solo), tus partidos usan el motor completo con tu once y tácticas, y cada resultado llega a la bandeja (así «Continuar» se detiene). Los rivales son selecciones ligeras generadas con su valoración. Pruebas: `tests/national.test.js`.

**Mejoras (16-12-2026):** se puede dirigir una selección también en la Eurocopa (32 selecciones; el resumen final dice «campeón de Europa»). El cuadro eliminatorio usa el mismo estilo de árbol que las competiciones europeas (`ui/nationalBracket.js`, tercer puesto aparte en el Mundial). Pestañas Torneo / Palmarés Eurocopa / Palmarés Mundial (`state.ui.nationalTab`): ediciones con campeón, subcampeón, tercero, resultado de la final, cómo te fue con tu selección y medallero. **Solo cuentan las ediciones jugadas en la partida (no se inventan ganadores reales anteriores).** En la Eurocopa no hay partido por el tercer puesto (como la real).

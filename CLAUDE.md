# CLAUDE.md — Liga Manager (evolución a juego de gestión tipo Football Manager)

Léete **solo este archivo y `ROADMAP.md`** para empezar una sesión. No abras más código del que necesite la tarea.

## Qué es
Juego de gestión de fútbol en el navegador: JavaScript puro con módulos ES, sin compilación, sin dependencias, sin backend.
Se publica como carpeta estática (GitHub Pages). Usuario final: un chico de 15 años que juega a Football Manager.
Quien encarga el trabajo **no es programador**: explica las decisiones en lenguaje claro y no des nada por terminado sin haberlo comprobado.

Estado actual: **Fases 0 a 6 terminadas**. Hoja de ruta y tareas pendientes en `ROADMAP.md`. Rama de trabajo: `fm-evolution`.

## Cómo ejecutar
```bash
npm start              # servidor estático en http://localhost:8000 (equivale a: python3 -m http.server 8000)
npm test               # pruebas del motor (node --test, sin dependencias; ~1 s)
npm run benchmark      # tiempo de simular temporadas completas (node tests/benchmark.js [temporadas] [semilla])
node tests/calibrate.js 100 7   # calibración del motor de partido (objetivos NO verificados; ~20 s por 100 temporadas)
node tests/ui-smoke.cjs 1   # OPCIONAL: abre el juego en Chromium, simula 1 temporada con el botón y falla si hay errores de consola
                            # (necesita Playwright instalado; es solo herramienta de desarrollo)
```
`package.json` solo declara `"type": "module"` y los scripts de arriba. No hay `dependencies`.

## Arquitectura
```
assets/                            intro-rm-sports.mp4 (intro del autor; la reproduce ui/intro.js, `?sinintro` la omite).
index.html, styles.css, app.js     Entrada del navegador. app.js = pantallas (title/select/game) + pintado + botones globales (sin alert/confirm: usa ui/dialogs.js).
data/                              Datos estáticos: crests.js (escudos: clave por nombre → archivo en assets/crests/), clubs.js (clubes REALES, borrador 20+22 pendiente de revisión; solo nombre/colores), teams.js y secondDivision.js (ficticios = modo de pruebas; el motor y las pruebas los usan por defecto), names.js (nombres generados), trophies.js
modules/core/                      Base sin dependencias del motor: rng.js, state.js (utilidades de estado/versión), save.js (guardado puro)
modules/engine/                    Motor del juego. JS PURO, sin DOM, ejecutable en Node.
modules/ui/                        Todo lo que toca el navegador: vistas (HTML en strings), renderers, storage.js (localStorage, descargas), theme.js (colores del club), nav.js (7 secciones + pestañas), newGameView.js (inicio y selección de club), dashboardView.js/dashboardData.js (Inicio)
tests/                             node --test (*.test.js), benchmark.js, ui-smoke.cjs, helpers.js
```
**Regla de dependencias:** `core` no importa de `engine` ni `ui`; `engine` no importa de `ui`; `ui` puede importar de ambos. Una prueba lo vigila.
No hay ciclos de importación (comprobado al cerrar la Fase 0).

### Módulos del motor (`modules/engine/`)
| Responsabilidad | Archivos |
|---|---|
| Crear partida y clubes | `newGame.js` (createNewGame), `clubs.js` (setupTeam, identidad, estadio, ánimo de afición), `players.js` (crear jugador/canterano, envejecer plantillas, reset de temporada), `attributes.js` (24 atributos 1–20, `positionRating`, `overall` derivado), `progression.js` (desarrollo anual por edad/potencial/minutos/personalidad) |
| Orquestación de temporada | `season.js` (simulateMatchday, initializeSeasonStructures), `dateRunner.js` (qué se juega en cada fecha), `seasonClose.js` (cierre: ascensos/descensos, premios, palmarés, nueva temporada) |
| Calendario y competiciones | `rules.js` (state.rules: ascensos, equipos de la Copa, jornadas de liga), `calendar.js`, `scheduler.js` (liga ida/vuelta), `league.js` (jugar fecha de liga, clasificación), `cups.js` (eliminatorias), `tournaments.js` (alta/inventario de torneos), `tournamentSpecs.js` (formatos y alias; la Copa es dinámica: `cupFormatFor`), `foreignLeagues.js` (ligas extranjeras ligeras, fecha a fecha, `state.foreign`), `nationalDraw.js`/`nationalTournament.js`/`nationalManage.js` (Eurocopa y Mundial entre temporadas en `state.national`; dirigir una selección; datos y banderas en `data/nations.js` + `assets/flags/`), `europeSlots.js`, `externalTeams.js` |
| Partido | `match.js` (fachada `simulateMatch`), `matchEngine.js` (motor por eventos: perfiles por atributos, ocasiones/xG, tarjetas, lesiones; constantes `K` de calibración; el generador `rand` se pasa explícito), `tactics.js`, `narration.js` (texto SIN azar), `liveMatch.js` (partido en directo del usuario), `attendance.js`, `matchRecord.js` (archivo de partidos), `lineups.js`, `positions.js`, `playerStatus.js` (lesiones, tendencia) |
| Mercado | `transfers.js` (legalidad y ejecución del traspaso, cláusula), `offers.js` (ofertas/contraofertas), `marketAI.js` (mercado IA), `contracts.js` (carta de libertad, renovación), `valuation.js` (valor, salario orientativo, precio pedido), `scouting.js` (franja pública vs informes con error; `team.staff.scouting`, `team.scoutReports`, `team.scoutQuota`) |
| Día a día | `training.js` (cada fecha = semana de entrenamiento: `runWeek` recupera/gasta condición, moral, forma, lesiones por carga; `team.training/staff/trainLog/lastResult`, `player.minutesWeek`; `trainingBoost` alimenta `progression.js`) |
| Club | `board.js` (objetivos de la directiva y confianza del mánager), `inbox.js` (bandeja de mensajes), `archive.js` (al cerrar temporada pasa los partidos a tuplas cortas en `history.pastMatches`), `coaches.js`, `sponsorships.js`, `finance.js` (premios, libro de movimientos), `news.js`, `history.js`, `awards.js` |

### Flujo de una fecha
`app.js` → `simulateMatchday(state)` (`season.js`) → `simulateDateByEvent` (`dateRunner.js`) → `playLeagueDate` (`league.js`) o `playTournamentEvent` (`cups.js`) → `simulateMatch` (`match.js`).
Cuando se acaba el calendario: `ensureCompetitionsResolvedBeforeClosure` → `finalizeSeason` (`seasonClose.js`).

### Estado de la partida
Un único objeto JSON plano (`state`): sin funciones, sin `Map`/`Set`, sin referencias circulares. `state.version` = `CURRENT_STATE_VERSION` (core/state.js).
Contiene `state.rng` (semilla y posición del generador) para que guardar/cargar no cambie el futuro.
**Presupuesto de tamaño:** localStorage admite ~5,2 M caracteres; `tests/savesize.test.js` exige < 3 M tras 10 temporadas, también con 20+22 clubes (`newSpanishSizedGame`). Todo dato nuevo que crezca con las temporadas debe tener tope o compactarse.
Las partidas de otra versión **se ignoran** (no hay migraciones). Clave de localStorage: `SAVE_KEY` en `core/save.js`.
**Al cambiar la forma del estado de forma incompatible:** sube `CURRENT_STATE_VERSION` y `SAVE_KEY` juntos.

## Restricciones NO negociables
1. Sin compilación, frameworks ni dependencias de ejecución. Vanilla JS con módulos ES; debe funcionar abriendo la carpeta en un servidor estático.
2. Coste cero: sin backend, sin APIs de pago, sin servicios externos.
3. Clubes reales: nombre, nombre corto y dos colores. **Escudos reales: solo archivos locales en `assets/crests/` cuyo uso esté autorizado, registrados en `data/crests.js` (clave = nombre del club); sin archivo se usa el escudo genérico. Nunca dibujar a mano imitaciones ni descargar escudos sin permiso** (decisión del dueño del proyecto, fase de escudos). Jugadores, entrenadores y directivos **siempre inventados** (generados con `data/names.js`).
4. El motor (`core/` + `engine/`) es JS puro, sin DOM ni `window`/`localStorage`/`alert`. Ejecutable en Node. Una prueba lo vigila.
5. **Todo el azar pasa por `core/rng.js`** (mulberry32, estado en `state.rng`). Prohibido `Math.random`, `Date.now`, `new Date()`, `performance.now` fuera de `rng.js`. Una prueba lo vigila. La misma semilla debe dar la misma temporada.
6. Ningún archivo de más de ~400 líneas (la prueba tolera 410). Si crece, se divide. Hoy el más grande ronda las 320 líneas (`matchEngine.js`).
7. Partida guardada con clave y versión propias; no escribir migraciones.

## Reglas del RNG (importante, es fácil romperlas)
- API: `random()`, `randInt(min,max)` (ambos inclusivos), `randFloat`, `chance(p)`, `pick(lista)`, `shuffle(lista)` (copia, Fisher-Yates), `uid(prefijo)` (ids únicos y reproducibles).
- Nunca barajes con `.sort(() => random() - 0.5)`: usa `shuffle`. Nunca generes ids con reloj o azar crudo: usa `uid`.
- El generador activo es **global al módulo** y se enlaza con `bindRng(state)`. Ya se enlaza solo en `createNewGame`, `deserializeState` (cargar/importar), `simulateMatchday` e `initializeSeasonStructures`.
  Si escribes un punto de entrada nuevo del motor que use azar y pueda llamarse con **varias partidas vivas** (pruebas, calibración), llama a `bindRng(state)` al principio.
- Cambiar **cuánto azar consume** el motor cambia todas las temporadas con semilla. Es normal al tocar el motor de partido a propósito:
  actualiza `GOLDEN_CHAMPION_S1` en `tests/season.test.js`, y anótalo en `ROADMAP.md`. Si cambia sin querer, hay un bug.

## Reglas para ahorrar tokens
- Lee solo los archivos que necesita la tarea. Usa `grep`/búsquedas antes de abrir archivos enteros. No releas lo que acabas de editar.
- Cambios pequeños y frecuentes; un commit por cambio, en la rama `fm-evolution`, mensaje en **español**.
- No reescribas un módulo que funciona si basta con adaptarlo.
- Al cerrar cada fase, deja `ROADMAP.md` al día (qué se hizo, qué queda, decisiones). La siguiente sesión empieza leyendo solo `CLAUDE.md` y `ROADMAP.md`.
- Si una decisión de **diseño de juego** no está clara, no la inventes: apúntala en `ROADMAP.md` → "Preguntas para el jugador" y sigue con lo demás.

## Convenciones
- Idioma: interfaz, mensajes, commits y documentación en español. Identificadores de código en inglés/camelCase como ya está (`simulateMatchday`, `firstDivision`…); términos del dominio español donde ya existen (`Primera`, `Segunda`).
- Las acciones del motor que el usuario dispara devuelven `{ ok, message, ... }`; la interfaz decide cómo mostrarlo (la interfaz las muestra con `notify` (aviso + bandeja de entrada, `ui/dialogs.js`)).
- Importes en `modules/`: rutas relativas con extensión `.js`. Un export solo si otro archivo lo usa.
- Las vistas devuelven strings HTML a partir de `state`; no guardan nada en el DOM. Estado de interfaz (pestañas, selección) en `state.ui`/`state.selected*`: vive en memoria pero **no se guarda** (`UI_KEYS` en `core/state.js`; `defaultUiState` lo repone al crear/cargar). `ui/render.js` solo construye la pantalla activa.
- Nada de números fijos de liga (16 equipos, 2 ascensos…): usa `state.rules` y `rules.js`. Para probar con otros tamaños: `createNewGame(seed, { firstDivisionTeams, secondDivisionTeams, rules, userTeamId, managerName, clubsReviewed })` y `tests/helpers.js` (`fillerClubs`).
- Jugador: `attrs` (lista de 24 enteros, orden de `ATTRIBUTES`), `overall` = DERIVADO (usa `refreshOverall(player)` si tocas `attrs`), `potential` = OCULTO (en la interfaz solo como estrellas con error vía ojeador), `personality`.
- Datos de clubes: `{ name, style, profile, prestige, budget, strength, colors:[c1,c2] }`. Prestigio/presupuesto/fuerza reales son **estimaciones ajustables**, no datos oficiales.

## Antes de dar algo por terminado
1. `npm test` en verde. 2. Si tocaste el motor de partido o el RNG: `npm run benchmark` y compara el tiempo. 3. `node tests/ui-smoke.cjs 1` (0 errores de consola, 1 temporada completa). 4. `git status` limpio y commit en español.
Dónde buscar cosas: formato de competiciones → `tournamentSpecs.js`; ascensos/descensos y fin de temporada → `seasonClose.js`; fórmula del partido → `matchEngine.js` (constantes `K`); alineaciones → `lineups.js`; mercado global → `ui/marketView.js`; textos de pantallas → `ui/dashboardView.js`, `matchViews.js`, `teamViews.js`, `competitionViews.js`, `seasonViews.js`.

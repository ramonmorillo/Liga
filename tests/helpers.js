import { serializeState } from '../modules/core/save.js';
// Utilidades compartidas por las pruebas. Todo corre en Node, sin navegador.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createNewGame } from '../modules/engine/newGame.js';
import { initializeSeasonStructures, simulateMatchday } from '../modules/engine/season.js';

export const SEED = 42;

export function newSeededGame(seed = SEED) {
  const state = createNewGame(seed);
  initializeSeasonStructures(state);
  return state;
}

/** Simula fechas hasta que cambia la temporada. Falla si el cierre se atasca. */
export function playSeason(state, maxDays = 400) {
  const startSeason = state.season;
  let days = 0;
  while (state.season === startSeason) {
    simulateMatchday(state);
    days += 1;
    if (days > maxDays) throw new Error(`La temporada ${startSeason} no termina tras ${maxDays} fechas`);
  }
  return days;
}

/** Juega hasta la última fecha del calendario SIN cerrar la temporada (para inspeccionar las competiciones antes del cierre). */
export function playUntilLastDay(state) {
  while (state.currentMatchday < state.maxMatchday) simulateMatchday(state);
}

export function playDays(state, days) {
  for (let i = 0; i < days; i += 1) simulateMatchday(state);
}

export function stateHash(state) {
  return createHash('sha256').update(serializeState(state)).digest('hex').slice(0, 16);
}

export function champion(state, season) {
  return state.history.seasons.find((entry) => entry.season === season)?.leagueChampion ?? null;
}

const STYLES = ['Posesión', 'Ataque directo', 'Presión alta', 'Contraataque', 'Bloque bajo', 'Transiciones', 'Juego físico'];
const PROFILES = ['gigante', 'ofensivo', 'cantera', 'modesto', 'defensivo'];

/** Clubes ficticios de relleno para probar ligas de cualquier tamaño (los datos reales llegan en el bloque 1C). */
export function fillerClubs(count, prefix, topStrength) {
  return Array.from({ length: count }, (_, i) => ({
    name: `${prefix} ${i + 1}`,
    style: STYLES[i % STYLES.length],
    profile: PROFILES[i % PROFILES.length],
    prestige: topStrength - i,
    budget: Math.max(20, topStrength - 10 - i),
    strength: topStrength - Math.floor(i / 2),
    colors: ['#aa3333', '#ffffff'],
  }));
}

/** Partida con ligas de 20 y 22 equipos (tamaño de la liga española). */
export function newSpanishSizedGame(seed = SEED, rules = {}) {
  const state = createNewGame(seed, { firstDivisionTeams: fillerClubs(20, 'Primera', 80), secondDivisionTeams: fillerClubs(22, 'Segunda', 62), rules });
  initializeSeasonStructures(state);
  return state;
}

/** Comprueba que una clasificación es coherente (puntos = 3G + E, GF = GC, posiciones correlativas…). */
export function checkStandingsTable(rows, label, { complete }) {
  const n = rows.length;
  let gf = 0;
  let ga = 0;
  let wins = 0;
  let losses = 0;
  let draws = 0;
  for (const row of rows) {
    assert.equal(row.points, 3 * row.wins + row.draws, `${label}: puntos = 3G + E (${row.teamId})`);
    assert.equal(row.gd, row.gf - row.ga, `${label}: diferencia de goles (${row.teamId})`);
    if (complete) assert.equal(row.wins + row.draws + row.losses, 2 * (n - 1), `${label}: partidos jugados (${row.teamId})`);
    gf += row.gf;
    ga += row.ga;
    wins += row.wins;
    losses += row.losses;
    draws += row.draws;
  }
  assert.equal(gf, ga, `${label}: goles a favor totales = goles en contra totales`);
  assert.equal(wins, losses, `${label}: victorias totales = derrotas totales`);
  assert.equal(draws % 2, 0, `${label}: los empates se cuentan por parejas`);
  rows.forEach((row, idx) => assert.equal(row.position, idx + 1, `${label}: posiciones correlativas`));
}

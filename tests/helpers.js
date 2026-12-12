// Utilidades compartidas por las pruebas. Todo corre en Node, sin navegador.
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

export function playDays(state, days) {
  for (let i = 0; i < days; i += 1) simulateMatchday(state);
}

export function stateHash(state) {
  return createHash('sha256').update(JSON.stringify(state)).digest('hex').slice(0, 16);
}

export function champion(state, season) {
  return state.history.seasons.find((entry) => entry.season === season)?.leagueChampion ?? null;
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { deserializeState, serializeState } from '../modules/core/save.js';
import { matchesOfSeason } from '../modules/engine/archive.js';
import { newSeededGame, newSpanishSizedGame, playDays, playSeason, stateHash } from './helpers.js';

// Cuota típica de localStorage ≈ 5 MB (~5,2 M caracteres según se midió en Chromium). Umbral de seguridad: 3 MB tras 10 temporadas.
const MAX_CHARS_10_SEASONS = 3_000_000;

test('tras 10 temporadas el guardado cabe con margen en localStorage y se recarga idéntico', () => {
  const state = newSeededGame();
  for (let i = 0; i < 10; i += 1) playSeason(state);
  const text = serializeState(state);
  assert.ok(text.length < MAX_CHARS_10_SEASONS, `el guardado pesa ${(text.length / 1e6).toFixed(2)} M caracteres (máx. 3,0)`);
  assert.equal(stateHash(deserializeState(text)), stateHash(state));
});

test('el crecimiento por temporada es pequeño y estable', () => {
  const state = newSeededGame();
  const sizes = [];
  for (let i = 0; i < 10; i += 1) {
    playSeason(state);
    sizes.push(serializeState(state).length);
  }
  // Tras la temporada 2 el archivo ya está en régimen: el aumento por temporada debe ser < 0,2 M caracteres.
  const growth = sizes.slice(2).map((size, i) => size - sizes[i + 1]);
  assert.ok(Math.max(...growth) < 200_000, `crecimiento por temporada excesivo: ${sizes.map((x) => (x / 1e6).toFixed(2)).join(' → ')}`);
});

test('los partidos de temporadas cerradas pasan a tuplas cortas en history.pastMatches y salen de matchArchive', () => {
  const state = newSeededGame();
  for (let i = 0; i < 4; i += 1) playSeason(state); // ahora es la temporada 5
  playDays(state, 3);
  assert.ok(Object.values(state.matchArchive).every((m) => m.season === 5 && Array.isArray(m.events)), 'solo la temporada en curso, con detalle');
  for (let season = 1; season <= 4; season += 1) {
    const past = matchesOfSeason(state, season);
    assert.ok(past.length > 300, `T${season}: faltan partidos archivados`);
    assert.ok(past.every((m) => m.homeTeamId && m.awayTeamId && typeof m.homeGoals === 'number' && m.competition && !m.events));
  }
});

test('con ligas de 20 y 22 equipos, 10 temporadas también caben con margen (< 3 M caracteres)', () => {
  const state = newSpanishSizedGame();
  for (let i = 0; i < 10; i += 1) playSeason(state);
  const text = serializeState(state);
  assert.ok(text.length < MAX_CHARS_10_SEASONS, `el guardado de 42 clubes pesa ${(text.length / 1e6).toFixed(2)} M caracteres (máx. 3,0)`);
});

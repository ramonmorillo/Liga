import test from 'node:test';
import assert from 'node:assert/strict';
import { deserializeState, serializeState } from '../modules/core/save.js';
import { CURRENT_STATE_VERSION } from '../modules/core/state.js';
import { newSeededGame, playDays, playSeason, stateHash } from './helpers.js';

test('guardar y cargar deja el estado exactamente igual', () => {
  const state = newSeededGame();
  playDays(state, 20);
  const loaded = deserializeState(serializeState(state));
  assert.deepEqual(loaded, state);
  assert.equal(stateHash(loaded), stateHash(state));
});

test('tras cargar, la simulación continúa igual que sin haber guardado (el RNG viaja en la partida)', () => {
  const original = newSeededGame();
  playDays(original, 15);
  const loaded = deserializeState(serializeState(original));
  // Primero se avanza la copia cargada: así se comprueba que el RNG queda enlazado a ella al cargar.
  playSeason(loaded);
  playSeason(original);
  assert.equal(stateHash(loaded), stateHash(original));
});

test('el formato pretty (exportar JSON) también se importa igual', () => {
  const state = newSeededGame();
  playDays(state, 5);
  assert.deepEqual(deserializeState(serializeState(state, { pretty: true })), state);
});

test('partidas de otra versión, vacías o corruptas se ignoran (sin migraciones)', () => {
  const state = newSeededGame();
  const old = JSON.parse(serializeState(state));
  old.version = CURRENT_STATE_VERSION - 1;
  assert.equal(deserializeState(JSON.stringify(old)), null);
  assert.equal(deserializeState('{no es json'), null);
  assert.equal(deserializeState('null'), null);
  assert.equal(deserializeState('{}'), null);
});

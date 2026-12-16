import test from 'node:test';
import assert from 'node:assert/strict';
import { champion, newSeededGame, playDays, playSeason, SEED, stateHash } from './helpers.js';

// Campeón esperado de la temporada 1 con la semilla 42. Si cambias el motor A PROPÓSITO (p. ej. en la Fase 3),
// este valor puede cambiar: actualízalo y anótalo en ROADMAP.md. Si cambia sin querer, hay un bug de determinismo.
const GOLDEN_CHAMPION_S1 = 'Club Deportivo Amarillo';

test('una temporada completa se simula sin errores y cierra la temporada', () => {
  const state = newSeededGame();
  const days = playSeason(state);
  assert.equal(state.season, 2);
  assert.ok(days >= 30, `se esperaban al menos 30 fechas, hubo ${days}`);
  assert.ok(champion(state, 1), 'debe quedar registrado el campeón de la temporada 1');
});

test('con semilla fija siempre da el mismo campeón (y el mismo estado completo)', () => {
  const a = newSeededGame(SEED);
  const b = newSeededGame(SEED);
  playSeason(a);
  playSeason(b);
  assert.equal(champion(a, 1), GOLDEN_CHAMPION_S1);
  assert.equal(champion(b, 1), GOLDEN_CHAMPION_S1);
  assert.equal(stateHash(a), stateHash(b));
});

test('semillas distintas dan partidas distintas', () => {
  const a = newSeededGame(1);
  const b = newSeededGame(2);
  playDays(a, 5);
  playDays(b, 5);
  assert.notEqual(stateHash(a), stateHash(b));
});

test('dos temporadas seguidas funcionan (la 2.ª añade supercopas y copas internacionales)', () => {
  const state = newSeededGame();
  playSeason(state);
  playSeason(state);
  assert.equal(state.season, 3);
  assert.ok(champion(state, 2));
  const comps = state.history.internationalPalmares;
  for (const key of ['champions', 'cupWinners', 'continental2']) {
    assert.ok(comps[key]?.some((entry) => entry.season === 2), `falta palmarés internacional ${key} en la temporada 2`);
  }
});

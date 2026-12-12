import assert from 'node:assert/strict';
import test from 'node:test';
import { allTeams } from '../modules/core/state.js';
import { overallFromAttrs } from '../modules/engine/attributes.js';
import { createNewGame } from '../modules/engine/newGame.js';
import { createPlayer } from '../modules/engine/players.js';
import { developPlayer, PERSONALITIES } from '../modules/engine/progression.js';
import { newSpanishSizedGame, playSeason } from './helpers.js';

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

/** Cohorte de jugadores de una edad dada con potencial fijado respecto al overall. */
function cohort(age, potentialGap, count = 200) {
  createNewGame(11); // enlaza el RNG de esta prueba
  return Array.from({ length: count }, (_, i) => {
    const p = createPlayer('x', i, ['DEF', 'MED', 'DEL'][i % 3], 66, 0, age);
    p.potential = p.overall + potentialGap;
    return p;
  });
}

function years(players, n, share) {
  const start = mean(players.map((p) => p.overall));
  for (let y = 0; y < n; y += 1) players.forEach((p) => { p.age += 1; developPlayer(p, share); });
  return mean(players.map((p) => p.overall)) - start;
}

test('los jóvenes de alto potencial crecen de media', () => {
  assert.ok(years(cohort(19, 12), 3, 0.8) > 4);
});

test('los mayores de 32 decaen de media', () => {
  assert.ok(years(cohort(33, 0), 2, 0.8) < -0.5);
});

test('sin potencial restante apenas crecen: el potencial oculto frena el crecimiento', () => {
  const capped = years(cohort(20, 0), 3, 0.8);
  const open = years(cohort(20, 12), 3, 0.8);
  assert.ok(open > capped + 3, `abierto ${open.toFixed(1)} vs frenado ${capped.toFixed(1)}`);
});

test('jugar más minutos hace crecer más a un joven', () => {
  const a = years(cohort(19, 12), 3, 1);
  const b = years(cohort(19, 12), 3, 0);
  assert.ok(a > b + 0.5, `${a.toFixed(1)} vs ${b.toFixed(1)}`);
});

test('la personalidad influye: profesional crece más que despreocupado', () => {
  assert.ok(PERSONALITIES.includes('Profesional') && PERSONALITIES.includes('Despreocupado'));
  const make = (personality) => cohort(19, 12).map((p) => { p.personality = personality; return p; });
  assert.ok(years(make('Profesional'), 3, 0.8) > years(make('Despreocupado'), 3, 0.8));
});

test('20 temporadas con 20+22 clubes: atributos en [1,20], overall derivado, potencial ≥ overall y la liga no se desploma', { timeout: 120000 }, () => {
  const state = newSpanishSizedGame(5);
  const start = mean(allTeams(state).flatMap((t) => t.squad.map((p) => p.overall)));
  for (let s = 0; s < 20; s += 1) playSeason(state);
  const players = allTeams(state).flatMap((t) => t.squad);
  for (const p of players) {
    p.attrs.forEach((v) => assert.ok(Number.isInteger(v) && v >= 1 && v <= 20));
    assert.equal(p.overall, overallFromAttrs(p.attrs, p.specificPosition));
    assert.ok(p.potential >= p.overall);
  }
  const end = mean(players.map((p) => p.overall));
  assert.ok(end > start - 8 && end < start + 3, `de ${start.toFixed(1)} a ${end.toFixed(1)}`);
  assert.ok(allTeams(state).every((t) => t.squad.length >= 18));
});

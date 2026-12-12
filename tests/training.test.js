import assert from 'node:assert/strict';
import test from 'node:test';
import { allTeams } from '../modules/core/state.js';
import { createNewGame } from '../modules/engine/newGame.js';
import { developPlayer } from '../modules/engine/progression.js';
import { simulateMatchday } from '../modules/engine/season.js';
import { LOW_ENERGY, runWeek, trainingBoost } from '../modules/engine/training.js';
import { newSeededGame } from './helpers.js';

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const injured = (state) => allTeams(state).flatMap((t) => t.squad).filter((p) => p.playerStatus.injuryGamesRemaining > 0).length;

function setAll(state, patch) {
  allTeams(state).forEach((team) => {
    team.training = { ...team.training, ...patch };
    team.squad.forEach((p) => { p.energy = 100; p.minutesWeek = 0; });
  });
}

function countInjuries(intensity, weeks = 60) {
  const state = createNewGame(5);
  setAll(state, { intensity });
  let total = 0;
  for (let w = 0; w < weeks; w += 1) {
    runWeek(state);
    total += injured(state);
    allTeams(state).forEach((t) => t.squad.forEach((p) => { p.playerStatus.injuryGamesRemaining = 0; p.energy = 100; }));
  }
  return total;
}

test('más carga de entrenamiento ⇒ más lesiones (determinista con semilla)', () => {
  const high = countInjuries('alta');
  const low = countInjuries('baja');
  assert.equal(countInjuries('alta'), high); // reproducible
  assert.ok(high > low * 1.6, `alta ${high} vs baja ${low}`);
});

test('más carga ⇒ más forma, y la condición baja jugando cada semana pero el descanso la recupera', () => {
  const run = (intensity) => {
    const state = createNewGame(6);
    setAll(state, { intensity });
    const player = state.firstDivision[0].squad[0];
    player.form = 70;
    for (let w = 0; w < 10; w += 1) { player.minutesWeek = 0; runWeek(state); }
    return player.form;
  };
  assert.ok(run('alta') > run('baja'));

  const state = createNewGame(6);
  setAll(state, { intensity: 'media' });
  const team = state.firstDivision[0];
  const starter = team.squad[0];
  for (let w = 0; w < 8; w += 1) { starter.minutesWeek = 90; runWeek(state); }
  assert.ok(starter.energy < 90, `jugando cada semana: ${starter.energy}`);
  const tired = starter.energy;
  for (let w = 0; w < 6; w += 1) { starter.minutesWeek = 0; runWeek(state); }
  assert.ok(starter.energy > tired + 10 && starter.energy >= 90, `descansando: ${tired} → ${starter.energy}`);
});

test('el enfoque y el cuerpo técnico condicionan lo que mejora al acabar la temporada', () => {
  const season = (focus, fitness) => {
    const state = createNewGame(7);
    setAll(state, { focus, intensity: 'alta' });
    const team = state.firstDivision[0];
    team.staff.fitness = fitness;
    for (let w = 0; w < 38; w += 1) runWeek(state);
    return trainingBoost(team);
  };
  const physical = season('físico', 80);
  assert.ok(physical['Físicos'] > physical['Técnicos'] + 0.2);
  assert.ok(season('físico', 90)['Físicos'] > season('físico', 40)['Físicos']);
  assert.ok(season('técnico', 60)['Técnicos'] > season('técnico', 60)['Físicos']);

  // El crecimiento de un joven en el grupo entrenado es mayor con el refuerzo.
  const grow = (boost) => {
    createNewGame(8);
    const sample = newSeededGame(8).firstDivision[0].squad.filter((p) => p.position !== 'POR').slice(0, 12);
    const before = mean(sample.map((p) => mean(p.attrs.slice(14, 20))));
    sample.forEach((p) => { p.age = 19; p.potential = 95; for (let y = 0; y < 3; y += 1) developPlayer(p, 1, boost); });
    return mean(sample.map((p) => mean(p.attrs.slice(14, 20)))) - before;
  };
  assert.ok(grow({ 'Físicos': 1.6 }) > grow({}), 'el refuerzo físico mejora más los atributos físicos');
});

test('moral: ganar sube la moral de los que juegan y perder la baja', () => {
  const state = createNewGame(9);
  setAll(state, {});
  const [a, b] = state.firstDivision;
  [a, b].forEach((t) => t.squad.forEach((p) => { p.morale = 70; p.minutesWeek = 90; }));
  a.lastResult = 'W';
  b.lastResult = 'L';
  runWeek(state);
  assert.ok(a.squad[0].morale > 70 && b.squad[0].morale < 70);
});

test('condición baja: el usuario recibe aviso y los clubes de la IA rotan', () => {
  const state = createNewGame(10);
  const user = state.firstDivision.find((t) => t.id === state.userTeamId);
  const ai = state.firstDivision.find((t) => t.id !== state.userTeamId);
  [user, ai].forEach((team) => {
    const first = team.squad.find((p) => p.id === team.lineup.starters[0]);
    first.energy = 30;
    first.minutesWeek = 0;
  });
  const before = state.inbox.length;
  runWeek(state);
  assert.ok(state.inbox.length > before && state.inbox[0].title === 'Revisa tu alineación');
  assert.ok(state.inbox[0].text.includes(`${LOW_ENERGY}`));
  const aiStarters = ai.lineup.starters.map((id) => ai.squad.find((p) => p.id === id));
  assert.ok(aiStarters.every((p) => p.energy >= LOW_ENERGY), 'la IA no alinea a un jugador agotado');
});

test('en una temporada completa casi ningún titular de la IA empieza agotado', { timeout: 60000 }, () => {
  const state = newSeededGame(3);
  let starters = 0;
  let tired = 0;
  for (let w = 0; w < 49; w += 1) {
    // Se mide en una copia, justo después de la semana de descanso/rotación y antes del partido.
    const probe = JSON.parse(JSON.stringify(state));
    runWeek(probe);
    allTeams(probe).filter((t) => t.id !== probe.userTeamId).forEach((t) => {
      const list = t.lineup.starters.map((id) => t.squad.find((p) => p.id === id)).filter(Boolean);
      starters += list.length;
      tired += list.filter((p) => p.energy < LOW_ENERGY).length;
    });
    simulateMatchday(state);
  }
  assert.ok(tired / starters < 0.01, `${(100 * tired / starters).toFixed(2)} % agotados`);
});

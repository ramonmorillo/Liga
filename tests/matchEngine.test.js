import assert from 'node:assert/strict';
import test from 'node:test';
import { bindRng, createRngState, random } from '../modules/core/rng.js';
import { createMatch, finishMatch, playUntil, setTactics, substitute } from '../modules/engine/matchEngine.js';
import { simulateMatch } from '../modules/engine/match.js';
import { createNewGame } from '../modules/engine/newGame.js';
import { TACTIC_OPTIONS } from '../modules/engine/tactics.js';

const state = createNewGame(3);
const [strong] = [...state.firstDivision].sort((a, b) => b.strength - a.strength);
const [weak] = [...state.secondDivision].sort((a, b) => a.strength - b.strength);
const mid1 = state.firstDivision[7];
const mid2 = state.firstDivision[8];
const bind = (seed) => bindRng({ rng: createRngState(seed) });
// Las paradas ('save') son solo informativas y solo existen en el modo directo: no cuentan para comparar partidos.
const noText = (list) => list.filter((e) => e.type !== 'save').map(({ text, ...rest }) => rest);
const strip = (result) => JSON.stringify({
  ...result, events: noText(result.events), goals: noText(result.goals || []), cards: noText(result.cards || []), injuries: noText(result.injuries || []), attendance: undefined, summaryText: undefined,
});

test('misma semilla, mismo partido; modo directo (con texto) y rápido (sin texto) dan exactamente el mismo resultado', () => {
  bind(9);
  const fast = simulateMatch(strong, mid1, strong.lineup, mid1.lineup, {});
  bind(9);
  const direct = simulateMatch(strong, mid1, strong.lineup, mid1.lineup, { narrate: true });
  assert.equal(strip(fast), strip(direct));
  assert.ok(fast.events.every((e) => e.text === undefined));
  assert.ok(direct.events.length === 0 || direct.events.every((e) => typeof e.text === 'string' && e.text.length > 3));
  bind(9);
  assert.equal(strip(simulateMatch(strong, mid1, strong.lineup, mid1.lineup, {})), strip(fast));
});

test('jugar por tramos (minuto 30, 60, 90) da el mismo partido que jugarlo de golpe', () => {
  const play = (sliced) => {
    bind(21);
    const m = createMatch(strong, mid2, strong.lineup, mid2.lineup, random, {});
    if (sliced) { playUntil(m, 30); playUntil(m, 60); }
    return strip(finishMatch(m));
  };
  assert.equal(play(true), play(false));
});

test('los goles de los eventos cuadran con el marcador y los minutos van en orden', () => {
  bind(4);
  for (let i = 0; i < 300; i += 1) {
    const r = simulateMatch(mid1, mid2, mid1.lineup, mid2.lineup, {});
    const count = (side) => r.events.filter((e) => (e.type === 'goal' || e.type === 'penalty') && e.side === side).length
      + r.events.filter((e) => e.type === 'ownGoal' && e.beneficiary === side).length;
    assert.equal(count('home'), r.homeGoals);
    assert.equal(count('away'), r.awayGoals);
    const minutes = r.events.map((e) => Number(e.minute));
    assert.deepEqual(minutes, [...minutes].sort((a, b) => a - b));
    assert.ok(r.homePossession + r.awayPossession === 100);
    assert.ok(r.homeShotsOnTarget <= r.homeShots && r.awayShotsOnTarget <= r.awayShots);
    assert.ok(r.homeGoals <= r.homeShots && r.awayGoals <= r.awayShots + 1);
  }
});

test('el equipo más fuerte gana mucho más que el débil, y jugar en casa ayuda', () => {
  bind(6);
  let strongWins = 0;
  let weakWins = 0;
  let homeWins = 0;
  let awayWins = 0;
  for (let i = 0; i < 400; i += 1) {
    const r = simulateMatch(strong, weak, strong.lineup, weak.lineup, {});
    if (r.homeGoals > r.awayGoals) strongWins += 1; else if (r.homeGoals < r.awayGoals) weakWins += 1;
    const e = simulateMatch(mid1, mid2, mid1.lineup, mid2.lineup, {});
    if (e.homeGoals > e.awayGoals) homeWins += 1; else if (e.homeGoals < e.awayGoals) awayWins += 1;
  }
  assert.ok(strongWins > weakWins * 4, `${strongWins} vs ${weakWins}`);
  assert.ok(homeWins > awayWins, `local ${homeWins} vs visitante ${awayWins}`);
});

test('las tácticas cambian el partido: mentalidad ofensiva genera más ocasiones propias y concede más', () => {
  const run = (mentality) => {
    bind(8);
    let xgFor = 0;
    let xgAgainst = 0;
    for (let i = 0; i < 300; i += 1) {
      const m = createMatch(mid1, mid2, mid1.lineup, mid2.lineup, random, {});
      setTactics(m, 0, { mentality });
      const r = finishMatch(m);
      xgFor += r.homeXg;
      xgAgainst += r.awayXg;
    }
    return { xgFor, xgAgainst };
  };
  const attack = run('ofensiva');
  const defend = run('defensiva');
  assert.ok(attack.xgFor > defend.xgFor, 'más ocasiones a favor');
  assert.ok(attack.xgAgainst > defend.xgAgainst, 'y más en contra');
  assert.deepEqual(Object.keys(TACTIC_OPTIONS), ['mentality', 'pressing', 'line', 'tempo', 'width']);
});

test('cambios en directo: se cumplen los límites y el partido sigue siendo coherente', () => {
  bind(12);
  const m = createMatch(strong, mid1, strong.lineup, mid1.lineup, random, {});
  playUntil(m, 45);
  const out = m.sides[0].players.find((p) => p.position === 'DEL');
  const inn = m.sides[0].bench.find((p) => p.position !== 'POR');
  assert.equal(substitute(m, 0, out.id, inn.id).ok, true);
  assert.ok(m.sides[0].players.includes(inn) && !m.sides[0].players.includes(out));
  assert.equal(substitute(m, 0, 'no-existe', inn.id).ok, false);
  const r = finishMatch(m);
  assert.ok(r.homeGoals >= 0 && r.awayGoals >= 0);
});

test('rendimiento: el modo rápido tarda menos de 1 ms por partido de media', () => {
  bind(5);
  const n = 2000;
  const t0 = performance.now();
  for (let i = 0; i < n; i += 1) simulateMatch(mid1, mid2, mid1.lineup, mid2.lineup, {});
  const perMatch = (performance.now() - t0) / n;
  assert.ok(perMatch < 1, `${perMatch.toFixed(3)} ms por partido`);
});

test('partido en directo: el resultado jugado por el usuario es el que queda en la liga', async () => {
  const { findLiveFixture, startLive, completeLive } = await import('../modules/engine/liveMatch.js');
  const { initializeSeasonStructures, simulateMatchday } = await import('../modules/engine/season.js');
  const game = createNewGame(33);
  initializeSeasonStructures(game);
  const fixture = findLiveFixture(game);
  assert.ok(fixture && fixture.matchday === 1);
  const live = startLive(game, fixture);
  playUntil(live.match, 45);
  setTactics(live.match, fixture.userSide, { mentality: 'ofensiva' });
  const result = completeLive(game, live);
  simulateMatchday(game);
  const stored = game.results[fixture.divisionKey][1][fixture.key];
  assert.equal(stored.homeGoals, result.homeGoals);
  assert.equal(stored.awayGoals, result.awayGoals);
  assert.deepEqual(game.presetResults, {});
  assert.equal(findLiveFixture(game), null); // la fecha 2 es de Copa: no hay partido en directo
});

test('sanidad de calibración (rangos amplios; los objetivos finos están en tests/calibrate.js)', () => {
  bind(77);
  let goals = 0;
  let home = 0;
  let away = 0;
  const n = 3000;
  for (let i = 0; i < n; i += 1) {
    const r = simulateMatch(mid1, mid2, mid1.lineup, mid2.lineup, {});
    goals += r.homeGoals + r.awayGoals;
    if (r.homeGoals > r.awayGoals) home += 1; else if (r.homeGoals < r.awayGoals) away += 1;
  }
  assert.ok(goals / n > 2.0 && goals / n < 3.3, `goles/partido ${(goals / n).toFixed(2)}`);
  assert.ok(home > away);
});

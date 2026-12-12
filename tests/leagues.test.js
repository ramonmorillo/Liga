// Bloque 1B: divisiones y calendario configurables (ligas de 20 y 22 equipos, 3 ascensos/descensos, Copa conjunta).
import test from 'node:test';
import assert from 'node:assert/strict';
import { matchesOfSeason } from '../modules/engine/archive.js';
import { cupFormatFor } from '../modules/engine/tournamentSpecs.js';
import { checkStandingsTable, newSeededGame, newSpanishSizedGame, playSeason, playUntilLastDay } from './helpers.js';

const leagueMatches = (state, season, division) => matchesOfSeason(state, season).filter((m) => m.competition === 'league' && m.division === division);
const cupMatches = (state, season) => matchesOfSeason(state, season).filter((m) => m.competition === 'cup');

test('formato de Copa: el cuadro de 16 con liga de 30 jornadas conserva el formato original', () => {
  const f = cupFormatFor(16, 30);
  assert.deepEqual(f.map((r) => r.round), ['Octavos', 'Cuartos', 'Semifinal', 'Final']);
  assert.deepEqual(f.flatMap((r) => r.anchors), [4, 9, 14, 15, 19]);
});

test('formato de Copa: cuadro de 64 con liga de 38 jornadas (6 rondas, anclajes crecientes, semifinal a doble partido)', () => {
  const f = cupFormatFor(64, 38);
  assert.deepEqual(f.map((r) => r.round), ['Treintaidosavos', 'Dieciseisavos', 'Octavos', 'Cuartos', 'Semifinal', 'Final']);
  assert.deepEqual(f.map((r) => r.twoLegged), [false, false, false, false, true, false]);
  const anchors = f.flatMap((r) => r.anchors);
  assert.equal(anchors.length, 7);
  anchors.forEach((a, i) => i && assert.ok(a > anchors[i - 1], 'anclajes estrictamente crecientes'));
  assert.ok(anchors.at(-1) <= 38, 'la final cae dentro de la liga');
});

test('Primera de 20 y Segunda de 22: 3 temporadas completas, todas las jornadas jugadas y tamaños constantes', () => {
  const state = newSpanishSizedGame();
  assert.deepEqual(state.rules, { promotions: 3, cupDivisions: ['d1', 'd2'] });
  for (let season = 1; season <= 3; season += 1) {
    assert.equal(state.firstDivision.length, 20);
    assert.equal(state.secondDivision.length, 22);
    assert.equal(state.leagueMatchdays, 42, 'el calendario dura lo que la división más larga (Segunda: 42 jornadas)');
    playSeason(state);
    const frozen = state.history.finalStandingsBySeason.find((e) => e.season === season);
    checkStandingsTable(frozen.d1, `Primera T${season}`, { complete: true });
    checkStandingsTable(frozen.d2, `Segunda T${season}`, { complete: true });
    assert.equal(leagueMatches(state, season, 'd1').length, 20 * 19, `Primera T${season}: 380 partidos`);
    assert.equal(leagueMatches(state, season, 'd2').length, 22 * 21, `Segunda T${season}: 462 partidos (incluidas las jornadas 39-42)`);
    const summary = state.history.seasons.find((e) => e.season === season);
    assert.equal(summary.promoted.length, 3);
    assert.equal(summary.relegated.length, 3);
    assert.equal(new Set(state.firstDivision.concat(state.secondDivision).map((t) => t.id)).size, 42, 'ningún club duplicado o perdido');
  }
});

test('ascensos y descensos intercambian a los equipos correctos', () => {
  const state = newSpanishSizedGame();
  playSeason(state);
  const frozen = state.history.finalStandingsBySeason.find((e) => e.season === 1);
  const up = frozen.d2.slice(0, 3).map((r) => r.teamId);
  const down = frozen.d1.slice(-3).map((r) => r.teamId);
  assert.ok(up.every((id) => state.firstDivision.some((t) => t.id === id)));
  assert.ok(down.every((id) => state.secondDivision.some((t) => t.id === id)));
});

test('Copa con 42 equipos (cuadro de 64): un campeón, 43 partidos y reparto a lo largo del calendario', () => {
  const state = newSpanishSizedGame();
  playUntilLastDay(state); // la Copa ya terminó; aún no se ha cerrado la temporada
  const cup = state.tournaments.cup;
  assert.equal(cup.participants.length, 42);
  assert.equal(cup.byeIds.length, 22, '64 - 42 = 22 equipos exentos de la 1.ª ronda');
  assert.deepEqual(cup.rounds.map((r) => r.round), ['Treintaidosavos', 'Dieciseisavos', 'Octavos', 'Cuartos', 'Semifinal', 'Final']);
  assert.ok(cup.championTeamId, 'la Copa tiene campeón');
  assert.equal(cup.rounds[0].matches.length, 10, 'solo juegan 20 equipos la 1.ª ronda');
  // 41 eliminatorias; las 2 semifinales se juegan a ida y vuelta (+2 partidos)
  assert.equal(cupMatches(state, 1).length, 43);
  assert.equal(cup.championName, (playSeason(state), state.history.seasons[0].cupChampion), 'el campeón queda en el histórico');
  // los exentos son los de mayor prestigio
  const prestige = Object.fromEntries(state.firstDivision.concat(state.secondDivision).map((t) => [t.id, t.prestige]));
  const minBye = Math.min(...cup.byeIds.map((id) => prestige[id]));
  const playedFirst = new Set(cup.rounds[0].matches.flatMap((m) => [m.homeTeamId, m.awayTeamId]));
  assert.ok([...playedFirst].every((id) => prestige[id] <= minBye), 'ningún equipo de más prestigio que un exento juega la 1.ª ronda');
  // reparto: la primera ronda cae al inicio y la final bien avanzado el calendario
  const cupDates = state.seasonCalendar.filter((e) => e.competitionId === 'cup').map((e) => e.dateIndex);
  assert.ok(Math.min(...cupDates) <= 6);
  assert.ok(Math.max(...cupDates) >= state.maxMatchday * 0.5);
  assert.ok(new Set(cupDates).size === cupDates.length);
});

test('la Copa de 42 equipos tiene campeón en cada temporada y queda en el histórico', () => {
  const state = newSpanishSizedGame();
  for (let i = 0; i < 3; i += 1) playSeason(state);
  assert.ok(state.history.seasons.every((s) => s.cupChampion && s.cupChampion !== 'Pendiente'));
});

test('reglas antiguas (2 ascensos, Copa solo de Primera) siguen funcionando con los datos actuales', () => {
  const state = newSeededGame(42);
  assert.equal(state.rules.promotions, 3, 'por defecto: 3 ascensos');
  const legacy = newSpanishSizedGame(7, { promotions: 2, cupDivisions: ['d1'] });
  playSeason(legacy);
  assert.equal(legacy.tournaments.cup.participants.length, 20);
  assert.equal(legacy.history.seasons[0].promoted.length, 2);
  assert.equal(legacy.tournaments.cup.byeIds.length, 12, '32 - 20 = 12 exentos');
});

test('con los clubes ficticios actuales (16 + 8) y las reglas por defecto se juegan 3 temporadas', () => {
  const state = newSeededGame(42);
  for (let i = 0; i < 3; i += 1) playSeason(state);
  assert.equal(state.firstDivision.length, 16);
  assert.equal(state.secondDivision.length, 8);
  assert.equal(state.tournaments.cup.participants.length, 24);
});

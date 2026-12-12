import test from 'node:test';
import assert from 'node:assert/strict';
import { newSeededGame, playDays, playSeason } from './helpers.js';

function checkTable(rows, label, { complete }) {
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

test('clasificaciones finales coherentes (ambas divisiones)', () => {
  const state = newSeededGame();
  playSeason(state);
  const frozen = state.history.finalStandingsBySeason.find((entry) => entry.season === 1);
  assert.ok(frozen, 'falta la clasificación final congelada de la temporada 1');
  checkTable(frozen.d1, 'Primera', { complete: true });
  checkTable(frozen.d2, 'Segunda', { complete: true });
});

test('clasificaciones coherentes a mitad de temporada', () => {
  const state = newSeededGame();
  playDays(state, 12);
  checkTable(state.firstStandings, 'Primera (parcial)', { complete: false });
  checkTable(state.secondStandings, 'Segunda (parcial)', { complete: false });
});

test('la clasificación coincide con el archivo de partidos de liga', () => {
  const state = newSeededGame();
  playSeason(state);
  const frozen = state.history.finalStandingsBySeason.find((entry) => entry.season === 1);
  for (const [division, rows] of [['d1', frozen.d1], ['d2', frozen.d2]]) {
    const league = Object.values(state.matchArchive).filter((m) => m.season === 1 && m.competition === 'league' && m.division === division);
    assert.equal(league.length, (rows.length * (rows.length - 1)), `${division}: nº de partidos de liga jugados`);
    const gf = {};
    const ga = {};
    for (const m of league) {
      gf[m.homeTeamId] = (gf[m.homeTeamId] || 0) + m.homeGoals;
      ga[m.homeTeamId] = (ga[m.homeTeamId] || 0) + m.awayGoals;
      gf[m.awayTeamId] = (gf[m.awayTeamId] || 0) + m.awayGoals;
      ga[m.awayTeamId] = (ga[m.awayTeamId] || 0) + m.homeGoals;
    }
    for (const row of rows) {
      assert.equal(gf[row.teamId], row.gf, `${division} ${row.teamId}: goles a favor vs. partidos`);
      assert.equal(ga[row.teamId], row.ga, `${division} ${row.teamId}: goles en contra vs. partidos`);
    }
  }
});

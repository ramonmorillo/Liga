import test from 'node:test';
import assert from 'node:assert/strict';
import { createNewGame } from '../modules/engine/newGame.js';
import { simulateMatchday } from '../modules/engine/season.js';
import { startNationalTournament, playNationalDay, tournamentAfterSeason } from '../modules/engine/nationalTournament.js';
import { bindRng } from '../modules/core/rng.js';
import { playSeason } from './helpers.js';

function runAll(state, kind) {
  bindRng(state);
  startNationalTournament(state, kind);
  let days = 0;
  while (state.national.interlude) { playNationalDay(state); days += 1; assert.ok(days < 20); }
  return { days, last: state.national.last };
}

test('calendario de torneos: Eurocopa tras las temporadas 2, 6… y Mundial tras 4, 8…', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 8].map(tournamentAfterSeason), [null, 'euro', null, 'worldcup', null, 'euro', 'worldcup']);
});

test('Eurocopa: 32 selecciones, 8 grupos, eliminatorias hasta la final en 7 días', () => {
  const s = createNewGame(31);
  const { days, last } = runAll(s, 'euro');
  assert.equal(days, 7);
  assert.equal(last.groups.length, 8);
  assert.equal(last.groups.flatMap((g) => g.codes).length, 32);
  assert.ok(last.groups.every((g) => g.matches.length === 6));
  assert.deepEqual(last.rounds.map((r) => r.name), ['Octavos', 'Cuartos', 'Semifinales', 'Final']);
  assert.ok(last.rounds.every((r) => r.matches.every((m) => m.hg !== m.ag || m.pens)));
  assert.ok(last.champion && last.champion !== last.runnerUp);
});

test('Mundial: 48 selecciones, 12 grupos, 32 en dieciseisavos, tercer puesto y final en 9 días', () => {
  const s = createNewGame(32);
  const { days, last } = runAll(s, 'worldcup');
  assert.equal(days, 9);
  assert.equal(new Set(last.groups.flatMap((g) => g.codes)).size, 48);
  assert.deepEqual(last.rounds.map((r) => r.name), ['Dieciseisavos', 'Octavos', 'Cuartos', 'Semifinales', 'Tercer puesto', 'Final']);
  const r32 = last.rounds[0].matches;
  assert.equal(r32.length, 16);
  assert.equal(new Set(r32.flatMap((m) => [m.home, m.away])).size, 32);
  assert.ok(last.third && ![last.champion, last.runnerUp].includes(last.third));
});

test('en el juego: tras la temporada 2 hay Eurocopa, tras la 4 Mundial; el calendario del club sigue después', () => {
  const s = createNewGame(33);
  playSeason(s);
  playSeason(s);
  assert.equal(s.season, 3);
  assert.equal(s.national.interlude.kind, 'euro');
  const day = s.currentMatchday;
  let n = 0;
  while (s.national.interlude) { const r = simulateMatchday(s); assert.equal(r.done, false); n += 1; }
  assert.equal(n, 7);
  assert.equal(s.currentMatchday, day, 'los días del torneo no avanzan el calendario del club');
  assert.equal(s.national.history[0].kind, 'euro');
  playSeason(s);
  playSeason(s);
  assert.equal(s.season, 5);
  assert.equal(s.national.interlude.kind, 'worldcup');
  assert.ok(JSON.stringify(s).length < 3_000_000);
});

test('dirigir una selección en el Mundial: pasa a ser tu equipo, juega con el motor completo y al acabar vuelves a tu club', async () => {
  const { manageNation, canManageNation } = await import('../modules/engine/nationalManage.js');
  const { getTeamById } = await import('../modules/core/state.js');
  const s = createNewGame(34);
  bindRng(s);
  const club = s.userTeamId;
  startNationalTournament(s, 'worldcup');
  assert.ok(canManageNation(s));
  const code = s.national.interlude.groups[0].codes[0];
  assert.equal(manageNation(s, code).ok, true);
  assert.equal(canManageNation(s), false);
  const team = getTeamById(s, s.userTeamId);
  assert.equal(team.nationCode, code);
  assert.ok(team.squad.length >= 18 && team.squad.every((p) => p.nationality));
  const inboxBefore = s.inbox.length;
  while (s.national.interlude) {
    assert.equal(s.userTeamId, team.id);
    playNationalDay(s);
  }
  assert.equal(s.userTeamId, club);
  assert.ok(!s.secondDivision.some((t) => t.id === team.id), 'la selección sale de la lista de equipos');
  assert.ok(s.inbox.length > inboxBefore + 2, 'avisos de cada partido');
  assert.ok(s.national.history[0].managed.result);
  assert.ok(!s._externalTournamentTeams || !Object.keys(s._externalTournamentTeams).some((k) => k.startsWith('ext:nat-')));
});

test('también se puede dirigir una selección en la Eurocopa', async () => {
  const { manageNation, canManageNation } = await import('../modules/engine/nationalManage.js');
  const s = createNewGame(35);
  bindRng(s);
  const club = s.userTeamId;
  startNationalTournament(s, 'euro');
  assert.ok(canManageNation(s));
  assert.equal(manageNation(s, s.national.interlude.groups[1].codes[2]).ok, true);
  while (s.national.interlude) playNationalDay(s);
  assert.equal(s.userTeamId, club);
  assert.match(s.national.history[0].managed.result, /Campe|Subcampe|Eliminado/);
});

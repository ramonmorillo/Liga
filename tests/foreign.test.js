import test from 'node:test';
import assert from 'node:assert/strict';
import { createNewGame } from '../modules/engine/newGame.js';
import { simulateMatchday } from '../modules/engine/season.js';
import { playSeason } from './helpers.js';
import { serializeState, deserializeState } from '../modules/core/save.js';

const LEAGUES = { albion: 20, italia: 20, teutonia: 18, gaulle: 18 };

test('las 4 ligas extranjeras tienen la primera división completa y se juegan fecha a fecha', () => {
  const s = createNewGame(11);
  for (const [key, n] of Object.entries(LEAGUES)) assert.equal(s.foreign.leagues[key].teams.length, n, key);
  for (let i = 0; i < 5; i += 1) simulateMatchday(s);
  const l = s.foreign.leagues.albion;
  assert.ok(l.played >= 1 && l.played <= 5, 'solo avanzan las fechas de liga');
  assert.ok(l.table.every((r) => r.played === l.played));
  assert.equal(Object.keys(l.results).length, l.played);
});

test('al cerrar la temporada, cada liga completa 2·(n-1) jornadas y alimenta Europa', () => {
  const s = createNewGame(12);
  playSeason(s);
  for (const [key, n] of Object.entries(LEAGUES)) {
    const lg = s.europeExternal.leagues.find((x) => x.key === key);
    assert.equal(lg.table.length, n);
    assert.ok(lg.table.every((r) => r.played === (n - 1) * 2), key);
    assert.equal(lg.table.reduce((a, r) => a + r.gf, 0), lg.table.reduce((a, r) => a + r.ga, 0));
    assert.equal(lg.table[0].teamName, lg.champion);
  }
  assert.equal(s.foreign.season, s.season, 'las ligas de la nueva temporada están listas');
  assert.ok(s.foreign.leagues.albion.table.every((r) => r.played === 0));
});

test('guardar y cargar no cambia el futuro de las ligas extranjeras', () => {
  const a = createNewGame(13);
  for (let i = 0; i < 4; i += 1) simulateMatchday(a);
  const b = deserializeState(serializeState(a));
  for (let i = 0; i < 6; i += 1) { simulateMatchday(a); simulateMatchday(b); }
  assert.deepEqual(a.foreign.leagues.italia.table, b.foreign.leagues.italia.table);
});

test('tamaño: las ligas extranjeras ocupan poco', () => {
  const s = createNewGame(14);
  playSeason(s);
  assert.ok(JSON.stringify(s.foreign).length < 60000);
});

test('jugar en Inglaterra, Italia, Alemania o Francia: una división, sin ascensos ni descensos y España pasa a liga ligera', async () => {
  const { rawClubsFor, COUNTRIES } = await import('../data/countries.js');
  for (const country of ['en', 'it', 'de', 'fr']) {
    const pack = rawClubsFor(country);
    const s = createNewGame(21, { country, firstDivisionTeams: pack.d1, secondDivisionTeams: [], userTeamId: 'd1-2' });
    assert.equal(s.country, country);
    assert.equal(s.secondDivision.length, 0);
    assert.equal(s.rules.promotions, 0);
    assert.equal(s.firstDivision.length, pack.d1.length);
    assert.ok(!s.foreign.leagues[COUNTRIES[country].leagueKey], 'su propia liga no se simula en versión ligera');
    assert.ok(s.foreign.leagues.iberia, 'España se simula en versión ligera');
    const names = s.firstDivision.map((t) => t.name).sort();
    playSeason(s);
    playSeason(s);
    assert.deepEqual(s.firstDivision.map((t) => t.name).sort(), names, 'los mismos clubes: sin descensos');
    assert.equal(s.secondDivision.length, 0);
    assert.ok(s.europeExternal.leagues.some((l) => l.key === 'iberia'));
    assert.ok(JSON.stringify(s).length < 3_000_000);
  }
});

test('jugar en España sigue igual: 2 divisiones y sin liga ligera propia', () => {
  const s = createNewGame(22);
  assert.equal(s.country, 'es');
  assert.ok(!s.foreign.leagues.iberia);
  assert.ok(s.secondDivision.length > 0);
});

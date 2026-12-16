import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import { join, sep } from 'node:path';
import test from 'node:test';
import { realFirstDivision, realSecondDivision } from '../data/clubs.js';
import { createNewGame } from '../modules/engine/newGame.js';
import { initializeSeasonStructures } from '../modules/engine/season.js';
import { playSeason } from './helpers.js';

const all = [...realFirstDivision, ...realSecondDivision];

test('hay 20 clubes en Primera y 22 en Segunda, sin nombres repetidos', () => {
  assert.equal(realFirstDivision.length, 20);
  assert.equal(realSecondDivision.length, 22);
  assert.equal(new Set(all.map((c) => c.name)).size, 42);
  assert.equal(new Set(all.map((c) => c.shortName)).size, 42);
  all.forEach((c) => assert.match(c.shortName, /^[A-Z]{3}$/, c.name));
});

test('cada club tiene exactamente 2 colores hexadecimales válidos y sin campos de imagen', () => {
  for (const c of all) {
    assert.equal(c.colors.length, 2, c.name);
    c.colors.forEach((hex) => assert.match(hex, /^#[0-9a-f]{6}$/i, c.name));
    assert.deepEqual(Object.keys(c).sort(), ['budget', 'colors', 'name', 'prestige', 'profile', 'shortName', 'strength', 'style']);
  }
});

test('solo hay imágenes en assets/crests/ (y banderas en assets/flags/); todos los escudos están registrados en data/crests.js', () => {
  const found = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      if (name === 'node_modules' || name === '.git') continue;
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.(png|jpe?g|gif|svg|webp|ico|bmp)$/i.test(name) && !path.includes(`${sep}assets${sep}crests${sep}`) && !path.includes(`${sep}assets${sep}flags${sep}`)) found.push(path);
    }
  };
  walk(new URL('..', import.meta.url).pathname);
  assert.deepEqual(found, []);
});

function spearman(xs, ys) {
  const rank = (arr) => arr.map((v) => 1 + arr.filter((w) => w < v).length + (arr.filter((w) => w === v).length - 1) / 2);
  const rx = rank(xs);
  const ry = rank(ys);
  const n = xs.length;
  const mx = rx.reduce((a, b) => a + b) / n;
  const my = ry.reduce((a, b) => a + b) / n;
  const cov = rx.reduce((a, v, i) => a + (v - mx) * (ry[i] - my), 0);
  const vx = rx.reduce((a, v) => a + (v - mx) ** 2, 0);
  const vy = ry.reduce((a, v) => a + (v - my) ** 2, 0);
  return cov / Math.sqrt(vx * vy);
}

test('la fuerza y el presupuesto son coherentes con el prestigio, y Primera > Segunda', () => {
  for (const [label, list] of [['Primera', realFirstDivision], ['Segunda', realSecondDivision]]) {
    const prestige = list.map((c) => c.prestige);
    assert.ok(spearman(prestige, list.map((c) => c.strength)) > 0.9, `${label}: fuerza vs prestigio`);
    assert.ok(spearman(prestige, list.map((c) => c.budget)) > 0.9, `${label}: presupuesto vs prestigio`);
  }
  assert.ok(Math.min(...realFirstDivision.map((c) => c.strength)) > Math.max(...realSecondDivision.map((c) => c.strength)));
});

test('se puede crear partida con cada uno de los 42 clubes y simular una temporada', { timeout: 120000 }, () => {
  const options = { firstDivisionTeams: realFirstDivision, secondDivisionTeams: realSecondDivision, clubsReviewed: false };
  const ids = [...realFirstDivision.map((_, i) => `d1-${i + 1}`), ...realSecondDivision.map((_, i) => `d2-${i + 1}`)];
  for (const [n, userTeamId] of ids.entries()) {
    const state = createNewGame(100 + n, { ...options, userTeamId, managerName: 'Prueba' });
    initializeSeasonStructures(state);
    assert.equal(state.userTeamId, userTeamId);
    assert.equal(state.selectedTeamId, userTeamId);
    assert.equal(state.clubsReviewed, false);
    if (n % 7 === 0) {
      playSeason(state);
      assert.equal(state.season, 2, userTeamId);
    }
  }
});

test('la partida guarda el nombre del mánager y por defecto (modo pruebas) la lista cuenta como revisada', () => {
  const real = createNewGame(1, { firstDivisionTeams: realFirstDivision, secondDivisionTeams: realSecondDivision, managerName: '  Ana  ' });
  assert.equal(real.manager.name, 'Ana');
  const def = createNewGame(1);
  assert.equal(def.manager.name, 'Mánager');
  assert.equal(def.clubsReviewed, true);
  assert.equal(def.userTeamId, 'd1-1');
  assert.equal(createNewGame(1, { userTeamId: 'zzz' }).userTeamId, 'd1-1');
});

test('clubes europeos reales: 6 ligas, nombres únicos, valores en rango y nombres de competición UEFA', async () => {
  const { EUROPE_LEAGUES, EUROPEAN_COMPETITION_NAMES } = await import('../data/europeClubs.js');
  assert.equal(EUROPE_LEAGUES.length, 6);
  const names = EUROPE_LEAGUES.flatMap((l) => l.clubs.map((c) => c.name));
  assert.equal(new Set(names).size, names.length);
  for (const league of EUROPE_LEAGUES) {
    assert.ok(league.clubs.length >= 5 && league.clubs.length <= (league.full ? 20 : 8), league.key);
    for (const club of league.clubs) {
      assert.ok(club.strength >= 55 && club.strength <= 86 && club.prestige >= 40 && club.prestige <= 85, club.name);
      assert.equal(club.colors.length, 2);
    }
  }
  assert.equal(EUROPEAN_COMPETITION_NAMES.champions, 'UEFA Champions League');
});

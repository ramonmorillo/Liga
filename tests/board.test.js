import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { realFirstDivision, realSecondDivision } from '../data/clubs.js';
import { getTeamById, sortStandings } from '../modules/core/state.js';
import { objectiveFor, updateBoard } from '../modules/engine/board.js';
import { addInbox, markAllRead, unreadCount } from '../modules/engine/inbox.js';
import { createNewGame } from '../modules/engine/newGame.js';
import { initializeSeasonStructures } from '../modules/engine/season.js';
import { playSeason } from './helpers.js';

const real = { firstDivisionTeams: realFirstDivision, secondDivisionTeams: realSecondDivision };

test('los objetivos son coherentes con el prestigio: el mejor nunca "evita el descenso", el peor sí; el objetivo no mejora al bajar el prestigio', () => {
  const state = createNewGame(1, real);
  const targets = state.firstDivision.map((team) => ({ p: team.prestige, ...objectiveFor(state, team) })).sort((a, b) => b.p - a.p);
  assert.equal(targets[0].kind, 'title');
  assert.equal(targets.at(-1).kind, 'survive');
  assert.equal(targets.at(-1).target, 17); // 20 equipos − 3 descensos
  for (let i = 1; i < targets.length; i += 1) assert.ok(targets[i].target >= targets[i - 1].target, `objetivo ${i}`);
  const second = state.secondDivision.map((team) => ({ p: team.prestige, ...objectiveFor(state, team) })).sort((a, b) => b.p - a.p);
  assert.equal(second[0].kind, 'promotion');
  assert.equal(second[0].target, 3);
  for (let i = 1; i < second.length; i += 1) assert.ok(second[i].target >= second[i - 1].target);
});

test('la partida nueva trae objetivo, confianza inicial y un mensaje de la directiva en la bandeja', () => {
  const state = createNewGame(1, { ...real, userTeamId: 'd1-1' });
  assert.equal(state.board.confidence, 60);
  assert.equal(state.board.objective.kind, 'title');
  assert.equal(state.inbox.length, 1);
  assert.equal(state.inbox[0].type, 'directiva');
  assert.equal(unreadCount(state), 1);
  markAllRead(state);
  assert.equal(unreadCount(state), 0);
});

/** Simula un partido del club del jugador escribiendo directamente en la clasificación. */
function playResult(state, result) {
  const team = getTeamById(state, state.userTeamId);
  const row = (team.division === 1 ? state.firstStandings : state.secondStandings).find((r) => r.teamId === team.id);
  if (result === 'W') { row.wins += 1; row.points += 3; row.gf += 1; row.gd += 1; } else if (result === 'D') { row.draws += 1; row.points += 1; } else { row.losses += 1; row.ga += 1; row.gd -= 1; }
  sortStandings(team.division === 1 ? state.firstStandings : state.secondStandings);
  updateBoard(state);
  return state.board.confidence;
}

test('la confianza sube con victorias, baja con derrotas y se mantiene en 0–100', () => {
  const wins = createNewGame(2, real);
  const losses = createNewGame(2, real);
  const draws = createNewGame(2, real);
  let prevW = wins.board.confidence;
  let prevL = losses.board.confidence;
  for (let i = 0; i < 12; i += 1) {
    const w = playResult(wins, 'W');
    const l = playResult(losses, 'L');
    playResult(draws, 'D');
    assert.ok(w >= prevW && l <= prevL, `monotonía en la fecha ${i + 1}`);
    assert.ok(w >= 0 && w <= 100 && l >= 0 && l <= 100);
    prevW = w;
    prevL = l;
  }
  assert.ok(wins.board.confidence > draws.board.confidence);
  assert.ok(draws.board.confidence > losses.board.confidence);
  assert.ok(losses.board.confidence < 30);
  assert.ok(losses.inbox.some((m) => m.title.includes('preocupada')), 'aviso de preocupación');
});

test('una temporada completa cierra el objetivo y deja un nuevo objetivo; confianza dentro de rango; bandeja acotada', () => {
  const state = createNewGame(3, { ...real, userTeamId: 'd2-5' });
  initializeSeasonStructures(state);
  const first = state.board.objective;
  playSeason(state);
  playSeason(state);
  assert.equal(state.season, 3);
  assert.equal(state.board.season, 3);
  assert.ok(state.board.confidence >= 0 && state.board.confidence <= 100);
  assert.ok(state.inbox.some((m) => /Objetivo (cumplido|no cumplido)/.test(m.title)));
  assert.ok(first.label);
  for (let i = 0; i < 150; i += 1) addInbox(state, { type: 'x', title: 't', text: 't' });
  assert.equal(state.inbox.length, 100);
});

test('ningún alert()/confirm() del navegador en app.js ni en modules/ui', () => {
  const files = ['app.js'];
  const walk = (dir) => readdirSync(dir).forEach((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path); else if (name.endsWith('.js')) files.push(path);
  });
  const root = new URL('..', import.meta.url).pathname;
  walk(join(root, 'modules/ui'));
  const offenders = files.filter((f) => /(^|[^.\w])(alert|confirm)\(/.test(readFileSync(f.startsWith('app') ? join(root, f) : f, 'utf8')));
  assert.deepEqual(offenders, []);
});

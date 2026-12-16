import test from 'node:test';
import assert from 'node:assert/strict';
import { getTeamById } from '../modules/core/state.js';
import { newSeededGame, playSeason, playDays } from './helpers.js';

test('saldo negativo: dos avisos durante la temporada y descenso al cerrar', () => {
  const state = newSeededGame();
  const rich = getTeamById(state, state.userTeamId);
  rich.budget = -1_000_000_000;
  const sizes = [state.firstDivision.length, state.secondDivision.length];
  const victim = state.firstDivision.find((t) => t.id !== state.userTeamId);
  victim.budget = -1_000_000_000; // un club de la IA también desciende, no solo el del usuario
  playDays(state, 3);
  assert.ok(state.inbox.some((m) => m.title.includes('Situación económica grave')), 'primer aviso');
  playSeason(state);
  const titles = state.inbox.map((m) => m.title).join('|');
  assert.ok(titles.includes('ÚLTIMO AVISO'), 'último aviso');
  const after = (id) => [...state.firstDivision, ...state.secondDivision].find((t) => t.id === id || t.name === victim.name);
  assert.equal(state.firstDivision.some((t) => t.name === victim.name), false, 'el club con deudas desciende');
  assert.deepEqual([state.firstDivision.length, state.secondDivision.length], sizes, 'el número de clubes por división no cambia');
  assert.equal(state.firstDivision.some((t) => t.id === state.userTeamId && t.name === rich.name), false, 'el club del usuario desciende');
  assert.ok(after(victim.id), 'sigue existiendo');
  assert.ok(state.secondDivision.find((t) => t.name === victim.name).budget >= 0, 'saneamiento: empieza a cero');
});

test('saldo positivo: sin avisos de deuda', () => {
  const state = newSeededGame();
  playDays(state, 5);
  assert.equal(state.inbox.some((m) => /económic/i.test(m.title)), false);
});

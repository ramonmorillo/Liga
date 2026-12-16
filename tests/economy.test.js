import test from 'node:test';
import assert from 'node:assert/strict';
import { levelBudget, marketValue } from '../modules/engine/valuation.js';
import { matchImportance, ticketPrice } from '../modules/engine/gate.js';
import { newSpanishSizedGame, playUntilLastDay } from './helpers.js';

test('valor de mercado: crece de forma exponencial con la media del jugador', () => {
  const v = (overall) => marketValue({ overall, potential: overall, age: 26, position: 'MED' }, 2);
  assert.ok(v(45) < 400_000 && v(45) >= 150_000);
  assert.ok(v(65) > 2_000_000 && v(65) < 8_000_000);
  assert.ok(v(85) > 60_000_000 && v(85) < 130_000_000);
  for (let o = 46; o <= 95; o += 1) assert.ok(v(o) > v(o - 1), `monótono en ${o}`);
});

test('presupuesto según el nivel del club: el líder de Primera multiplica al de mitad de Segunda', () => {
  assert.ok(levelBudget(80) / levelBudget(57) > 8);
  const state = newSpanishSizedGame();
  const first = state.firstDivision.map((t) => t.budget);
  const second = state.secondDivision.map((t) => t.budget);
  assert.ok(Math.min(...first) > Math.max(...second) * 1.5, 'el último de Primera tiene más que el primero de Segunda');
});

test('taquilla: el local cobra en liga y copa, y la importancia sube con la ronda', () => {
  assert.ok(matchImportance({ competitionKey: 'champions', round: 'Final' }) > matchImportance({ competitionKey: 'champions', round: 'Octavos' }));
  assert.ok(matchImportance({ competitionKey: 'champions', round: 'Octavos' }) > matchImportance({ competitionKey: 'league' }));
  assert.ok(matchImportance({ competitionKey: 'league', isBigMatch: true }) > 1);
  const state = newSpanishSizedGame();
  const before = Object.fromEntries([...state.firstDivision, ...state.secondDivision].map((t) => [t.id, t.budget]));
  playUntilLastDay(state);
  const top = state.firstDivision[0];
  const small = state.secondDivision.at(-1);
  assert.ok(top.finances.gate > small.finances.gate * 3, 'un grande de Primera recauda mucho más que uno pequeño de Segunda');
  assert.ok(top.budget > before[top.id], 'la taquilla entra en el presupuesto');
  assert.ok(ticketPrice(top) > ticketPrice(small));
  const withGate = Object.values(state.matchArchive).filter((m) => m.competition === 'league' && m.attendance?.gate > 0);
  assert.ok(withGate.length > 100, 'los partidos guardan su recaudación');
});

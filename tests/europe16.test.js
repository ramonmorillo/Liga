import test from 'node:test';
import assert from 'node:assert/strict';
import { newSpanishSizedGame, playSeason, playUntilLastDay } from './helpers.js';

test('las tres competiciones europeas: 16 clubes distintos, desde octavos y se juegan enteras', () => {
  const state = newSpanishSizedGame();
  playSeason(state);
  playUntilLastDay(state);
  const ids = [];
  for (const key of ['champions', 'cupWinners', 'continental2']) {
    const t = state.tournaments[key];
    assert.equal(t.participants.length, 16, `${key}: 16 participantes`);
    assert.deepEqual(t.rounds.map((r) => r.round), ['Octavos', 'Cuartos', 'Semifinal', 'Final']);
    assert.ok(t.rounds.every((r) => r.done), `${key}: todas las rondas jugadas`);
    assert.ok(t.championName, `${key}: tiene campeón`);
    assert.equal(t.rounds[0].matches.length, 8);
    ids.push(...t.participants.map((p) => p.id));
  }
  assert.equal(new Set(ids).size, 48, 'ningún club juega dos torneos europeos a la vez');
});

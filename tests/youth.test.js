import test from 'node:test';
import assert from 'node:assert/strict';
import { getTeamById } from '../modules/core/state.js';
import { keepYouth, sellYouth, youthList } from '../modules/engine/youth.js';
import { newSeededGame, playSeason } from './helpers.js';

test('cada temporada sale un canterano; quedárselo, venderlo o perderlo', () => {
  const state = newSeededGame();
  const me = () => getTeamById(state, state.userTeamId);
  assert.equal(youthList(me()).length, 0);
  playSeason(state);
  assert.equal(youthList(me()).length, 1, 'aparece uno al empezar la temporada 2');
  const keep = youthList(me())[0];
  const size = me().squad.length;
  assert.equal(keepYouth(state, keep.id).ok, true);
  assert.equal(me().squad.length, size + 1);
  assert.equal(me().squad.find((p) => p.id === keep.id).contractEndYear, state.year + 3);
  assert.equal(new Set(me().squad.map((p) => p.id)).size, me().squad.length, 'ids únicos');
  playSeason(state);
  const sell = youthList(me())[0];
  const budget = me().budget;
  assert.equal(sellYouth(state, sell.id).ok, true);
  assert.ok(me().budget > budget);
  playSeason(state);
  const lost = youthList(me())[0];
  playSeason(state);
  assert.ok(!youthList(me()).some((p) => p.id === lost.id), 'si no se decide, se marcha libre');
  assert.equal(youthList(me()).length, 1, 'y entra el siguiente');
});

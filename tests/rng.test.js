import test from 'node:test';
import assert from 'node:assert/strict';
import { bindRng, chance, createRngState, pick, randInt, random, shuffle, uid } from '../modules/core/rng.js';

const bind = (seed) => bindRng({ rng: createRngState(seed) });

test('misma semilla => misma secuencia', () => {
  bind(123);
  const a = Array.from({ length: 50 }, () => random());
  bind(123);
  const b = Array.from({ length: 50 }, () => random());
  assert.deepEqual(a, b);
});

test('semillas distintas => secuencias distintas', () => {
  bind(1);
  const a = Array.from({ length: 10 }, () => random());
  bind(2);
  const b = Array.from({ length: 10 }, () => random());
  assert.notDeepEqual(a, b);
});

test('random() está siempre en [0, 1) y randInt respeta los límites', () => {
  bind(7);
  for (let i = 0; i < 5000; i += 1) {
    const x = random();
    assert.ok(x >= 0 && x < 1);
    const n = randInt(3, 6);
    assert.ok(Number.isInteger(n) && n >= 3 && n <= 6);
  }
});

test('el estado del generador es serializable y se puede reanudar', () => {
  const state = { rng: createRngState(99) };
  bindRng(state);
  for (let i = 0; i < 10; i += 1) random();
  const copy = JSON.parse(JSON.stringify(state));
  const next = Array.from({ length: 5 }, () => random());
  bindRng(copy);
  assert.deepEqual(Array.from({ length: 5 }, () => random()), next);
});

test('shuffle conserva los elementos y no modifica la lista original', () => {
  bind(5);
  const original = [1, 2, 3, 4, 5, 6, 7, 8];
  const mixed = shuffle(original);
  assert.deepEqual(original, [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual([...mixed].sort((a, b) => a - b), original);
});

test('pick, chance y uid funcionan y uid no repite', () => {
  bind(11);
  assert.ok(['a', 'b', 'c'].includes(pick(['a', 'b', 'c'])));
  assert.equal(chance(0), false);
  assert.equal(chance(1), true);
  const ids = new Set(Array.from({ length: 1000 }, () => uid('x')));
  assert.equal(ids.size, 1000);
});

test('sin partida enlazada, usar azar falla en lugar de ser silenciosamente no reproducible', () => {
  assert.throws(() => bindRng({}), /generador/);
});

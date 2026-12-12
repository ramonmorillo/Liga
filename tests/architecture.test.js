// Pruebas de las restricciones de arquitectura del proyecto (ver CLAUDE.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;

function listJs(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (name === 'node_modules' || name.startsWith('.')) return [];
    return statSync(full).isDirectory() ? listJs(full) : full.endsWith('.js') ? [full] : [];
  });
}

const files = listJs(ROOT).map((full) => ({ rel: relative(ROOT, full), text: readFileSync(full, 'utf8') }));
const sourceFiles = files.filter((f) => !f.rel.startsWith('tests/'));
const code = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');

test('Math.random y Date.now solo existen en core/rng.js', () => {
  const offenders = sourceFiles
    .filter((f) => f.rel !== 'modules/core/rng.js')
    .filter((f) => /Math\.random|Date\.now|new Date\(|performance\.now|crypto\.getRandomValues/.test(code(f.text)))
    .map((f) => f.rel);
  assert.deepEqual(offenders, []);
});

test('el motor (core/ y engine/) no toca el DOM ni el navegador', () => {
  const forbidden = /\b(document|localStorage|sessionStorage|alert|confirm|prompt|FileReader|Blob|navigator)\b|\bwindow\b(?!:)/;
  const offenders = sourceFiles
    .filter((f) => f.rel.startsWith('modules/core/') || f.rel.startsWith('modules/engine/'))
    .filter((f) => forbidden.test(code(f.text)))
    .map((f) => f.rel);
  assert.deepEqual(offenders, []);
});

test('core/ no depende de engine/ ni de ui/; engine/ no depende de ui/', () => {
  const importsOf = (f) => [...f.text.matchAll(/from '([^']+)'/g)].map((m) => m[1]);
  const bad = [];
  for (const f of sourceFiles) {
    const targets = importsOf(f);
    if (f.rel.startsWith('modules/core/') && targets.some((t) => /\/(engine|ui)\//.test(t))) bad.push(f.rel);
    if (f.rel.startsWith('modules/engine/') && targets.some((t) => /\/ui\//.test(t))) bad.push(f.rel);
  }
  assert.deepEqual(bad, []);
});

test('ningún archivo supera ~400 líneas', () => {
  const MAX = 410;
  const long = files
    .map((f) => ({ rel: f.rel, lines: f.text.split('\n').length }))
    .filter((f) => f.lines > MAX);
  assert.deepEqual(long, []);
});

test('no queda el duplicado de datos de Segunda División', () => {
  assert.ok(!files.some((f) => f.rel === 'data/second_division.js'));
});

import { EUROPE_LEAGUES } from '../data/europeClubs.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { realFirstDivision, realSecondDivision } from '../data/clubs.js';
import { CREST_FILES, crestKey, crestUrl } from '../data/crests.js';
import { crestSvg, teamBadge } from '../modules/ui/renderers.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const clubs = [...realFirstDivision, ...realSecondDivision];

test('la clave del escudo es estable y única por club', () => {
  assert.equal(crestKey('Atlético de Madrid'), 'atletico-de-madrid');
  assert.equal(new Set(clubs.map((c) => crestKey(c.name))).size, clubs.length);
});

test('cada archivo de escudo registrado existe y pertenece a un club de la lista', () => {
  const keys = new Set([...clubs, ...EUROPE_LEAGUES.flatMap((l) => l.clubs)].map((c) => crestKey(c.name)));
  for (const [key, file] of Object.entries(CREST_FILES)) {
    assert.ok(keys.has(key), `escudo "${key}" no corresponde a ningún club`);
    assert.ok(fs.existsSync(path.join(ROOT, 'assets/crests', file)), `falta assets/crests/${file}`);
  }
});

test('sin archivo, el club usa el escudo genérico y la interfaz no se rompe', () => {
  const team = { name: 'Club Inventado', colors: ['#112233', '#445566'] };
  assert.equal(crestUrl(team), '');
  const html = crestSvg(team, 24);
  assert.match(html, /<svg class="crest"/);
  assert.ok(!html.includes('<img'));
  assert.equal(crestSvg(null), '');
});

test('con archivo registrado, la imagen se superpone al genérico y es identificable por nombre', () => {
  CREST_FILES['club-prueba'] = 'club-prueba.svg';
  try {
    const html = crestSvg({ name: 'Club Prueba', colors: ['#111', '#222'] }, 24);
    assert.match(html, /<svg class="crest"/);
    assert.match(html, /<img class="crest-img" src="assets\/crests\/club-prueba\.svg"/);
    assert.match(html, /hidden/);
  } finally { delete CREST_FILES['club-prueba']; }
});

test('el marcador distingue local y visitante', () => {
  const home = teamBadge({ name: 'A' }, 'home');
  const away = teamBadge({ name: 'B' }, 'away');
  assert.match(home, /side-tag home">Local/);
  assert.match(away, /side-tag away">Visitante/);
});

test('la importación empareja por nombre, tolera prefijos y no adivina', async () => {
  const { matchFiles } = await import('./crests-import.js');
  const clubs = [{ name: 'Atlético de Madrid' }, { name: 'Real Madrid' }, { name: 'Real Sociedad' }, { name: 'Real Sociedad B' }];
  const r = matchFiles(['atletico-de-madrid.svg', 'Real Madrid.png', 'real-sociedad.webp', 'desconocido.svg', 'Real_Sociedad_B.svg'], clubs);
  assert.deepEqual(r.matched.map((m) => m.key), ['atletico-de-madrid', 'real-madrid', 'real-sociedad', 'real-sociedad-b']);
  assert.deepEqual(r.unmatched, ['desconocido.svg']);
});

test('no hay imágenes huérfanas en assets/crests', () => {
  const registered = new Set(Object.values(CREST_FILES));
  const files = fs.readdirSync(path.join(ROOT, 'assets/crests')).filter((f) => /\.(png|svg|webp)$/i.test(f));
  assert.deepEqual(files.filter((f) => !registered.has(f)), []);
});

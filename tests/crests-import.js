// Importa escudos autorizados desde una carpeta y los registra en data/crests.js.
//   node tests/crests-import.js <carpeta> [--dry]
// Empareja cada archivo (.svg/.png/.webp) con un club por su nombre (sin tildes ni prefijos como FC/CF/RCD).
// Copia el archivo a assets/crests/<clave>.<ext>, reescribe data/crests.js y lista lo que NO ha podido emparejar.
// Solo empareja si hay una única coincidencia; nunca adivina.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { realFirstDivision, realSecondDivision } from '../data/clubs.js';
import { CREST_FILES, crestKey } from '../data/crests.js';

const EXT = ['.svg', '.png', '.webp'];
const NOISE = new Set(['fc', 'cf', 'cd', 'ud', 'rc', 'rcd', 'sd', 'ad', 'ca', 'club', 'de', 'escudo', 'logo', 'crest']);
const loose = (text) => crestKey(text).split('-').filter((t) => t && !NOISE.has(t)).join('-');

// Devuelve { matched: [{file, key}], unmatched: [file], ambiguous: [file] }.
export function matchFiles(files, clubs) {
  const out = { matched: [], unmatched: [], ambiguous: [] };
  const taken = new Set();
  for (const file of files) {
    const stem = path.parse(file).name;
    const exact = clubs.filter((c) => crestKey(c.name) === crestKey(stem));
    const near = exact.length ? exact : clubs.filter((c) => loose(c.name) && loose(c.name) === loose(stem));
    if (near.length > 1) out.ambiguous.push(file);
    else if (near.length === 0 || taken.has(crestKey(near[0].name))) out.unmatched.push(file);
    else { taken.add(crestKey(near[0].name)); out.matched.push({ file, key: crestKey(near[0].name) }); }
  }
  return out;
}

function main() {
  const dir = process.argv[2];
  const dry = process.argv.includes('--dry');
  if (!dir || !fs.existsSync(dir)) { console.error('Uso: node tests/crests-import.js <carpeta> [--dry]'); process.exit(1); }
  const clubs = [...realFirstDivision, ...realSecondDivision];
  const files = fs.readdirSync(dir).filter((f) => EXT.includes(path.extname(f).toLowerCase()));
  const { matched, unmatched, ambiguous } = matchFiles(files, clubs);
  const registry = { ...CREST_FILES };
  const dest = path.resolve(import.meta.dirname, '../assets/crests');
  for (const { file, key } of matched) {
    const name = `${key}${path.extname(file).toLowerCase()}`;
    registry[key] = name;
    if (!dry) fs.copyFileSync(path.join(dir, file), path.join(dest, name));
  }
  if (!dry) {
    const src = fs.readFileSync(path.resolve(import.meta.dirname, '../data/crests.js'), 'utf8');
    const body = Object.keys(registry).sort().map((k) => `  '${k}': '${registry[k]}',`).join('\n');
    fs.writeFileSync(path.resolve(import.meta.dirname, '../data/crests.js'), src.replace(/export const CREST_FILES = \{[\s\S]*?\n\};/, `export const CREST_FILES = {\n${body}${body ? '\n' : ''}};`));
  }
  console.log(`${dry ? '[simulación] ' : ''}Emparejados: ${matched.length} · sin emparejar: ${unmatched.length} · ambiguos: ${ambiguous.length}`);
  unmatched.forEach((f) => console.log(`  sin club: ${f}`));
  ambiguous.forEach((f) => console.log(`  ambiguo: ${f}`));
  console.log('Revisa con: node tests/crests-report.js');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();

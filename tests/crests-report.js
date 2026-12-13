// Lista los clubes reales con escudo y los pendientes: node tests/crests-report.js
import { realFirstDivision, realSecondDivision } from '../data/clubs.js';
import { CREST_FILES, crestKey } from '../data/crests.js';

const all = [...realFirstDivision.map((c) => ['Primera', c]), ...realSecondDivision.map((c) => ['Segunda', c])];
const done = all.filter(([, c]) => CREST_FILES[crestKey(c.name)]);
const pending = all.filter(([, c]) => !CREST_FILES[crestKey(c.name)]);
console.log(`Con escudo: ${done.length}/${all.length}`);
console.log(`Pendientes (${pending.length}):`);
pending.forEach(([d, c]) => console.log(`  ${d} · ${c.name}  →  assets/crests/${crestKey(c.name)}.svg`));

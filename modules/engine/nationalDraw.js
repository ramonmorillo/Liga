// Clasificados, sorteo y cuadros de la Eurocopa (32 selecciones) y el Mundial (48). Datos de selecciones: data/nations.js.
// Formatos (simplificados, ver ROADMAP):
//   Eurocopa 32 = 8 grupos de 4 → los 2 primeros pasan → octavos, cuartos, semifinales y final.
//   Mundial 48 = 12 grupos de 4 → pasan los 2 primeros y los 8 mejores terceros → dieciseisavos, octavos, cuartos, semis, 3.º puesto y final.
import { AFC, CAF, CONCACAF, CONMEBOL, OFC, UEFA } from '../../data/nations.js';
import { randInt, shuffle } from '../core/rng.js';

/** Cada cita lleva ruido: no siempre se clasifican las mismas. */
const withForm = (list) => list.map((x) => ({ code: x.code, name: x.name, rating: x.rating + randInt(-3, 3) }));
const best = (list, n) => [...list].sort((a, b) => b.rating - a.rating).slice(0, n);

export function qualifyTeams(kind) {
  if (kind === 'euro') return best(withForm(UEFA), 32);
  const pools = { uefa: withForm(UEFA), sud: withForm(CONMEBOL), nor: withForm(CONCACAF), afc: withForm(AFC), caf: withForm(CAF), oce: withForm(OFC) };
  const slots = { uefa: 16, sud: 6, nor: 6, afc: 8, caf: 9, oce: 1 };
  const direct = Object.entries(slots).flatMap(([key, n]) => best(pools[key], n));
  // Dos plazas de repesca intercontinental: las mejores que quedan fuera (sin Europa).
  const left = [...pools.sud, ...pools.nor, ...pools.afc, ...pools.caf].filter((x) => !direct.includes(x));
  return [...direct, ...best(left, 2)];
}

/** 4 bombos por nivel; el grupo i toma un equipo de cada bombo. */
export function drawGroups(teams) {
  const sorted = [...teams].sort((a, b) => b.rating - a.rating);
  const g = sorted.length / 4;
  const pots = [0, 1, 2, 3].map((p) => shuffle(sorted.slice(p * g, (p + 1) * g)));
  return Array.from({ length: g }, (_, i) => ({ name: String.fromCharCode(65 + i), codes: pots.map((pot) => pot[i].code) }));
}

/** Jornadas de un grupo de 4 (índices dentro del grupo). */
export const GROUP_DAYS = [[[0, 1], [2, 3]], [[0, 2], [3, 1]], [[3, 0], [1, 2]]];

/** Tabla del grupo ordenada: puntos, diferencia, goles a favor y, al final, nivel. */
export function sortRows(rows, ratingOf) {
  return rows.sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || ratingOf(b.code) - ratingOf(a.code));
}

// Orden clásico de un cuadro de 16 para que los favoritos no se crucen antes de tiempo.
const SEED16 = [1, 16, 8, 9, 4, 13, 5, 12, 2, 15, 7, 10, 3, 14, 6, 11];

/** Octavos de la Eurocopa: 1.º de un grupo contra 2.º del grupo vecino (A1-B2, B1-A2, C1-D2…). */
export function euroRound16(groups) {
  const g = (i, pos) => groups[i].table[pos].code;
  const m = [];
  for (let i = 0; i < 8; i += 2) m.push([g(i, 0), g(i + 1, 1)], [g(i + 1, 0), g(i, 1)]);
  // Orden para que A1 y B1 solo se vean en la final: pares (A1-B2, C1-D2, E1-F2, G1-H2 | B1-A2, D1-C2, F1-E2, H1-G2).
  return [m[0], m[2], m[4], m[6], m[1], m[3], m[5], m[7]];
}

/** Dieciseisavos del Mundial: 12 primeros + 20 mejores del resto (8 segundos y 8 terceros entre ellos). */
export function worldCupRound32(groups, ratingOf) {
  const rank = (a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || ratingOf(b.code) - ratingOf(a.code);
  const firsts = groups.map((gr) => ({ ...gr.table[0], group: gr.name })).sort(rank);
  const seconds = groups.map((gr) => ({ ...gr.table[1], group: gr.name })).sort(rank);
  const thirds = groups.map((gr) => ({ ...gr.table[2], group: gr.name })).sort(rank).slice(0, 8);
  const pool = [...firsts, ...seconds, ...thirds];
  const seeds = pool.slice(0, 16);
  const others = pool.slice(16).reverse(); // el más débil de los restantes se enfrenta al mejor cabeza de serie
  // Evita el cruce de dos equipos del mismo grupo: se intercambia con otro rival.
  seeds.forEach((s, i) => {
    if (others[i].group !== s.group) return;
    const j = others.findIndex((o, k) => k !== i && o.group !== s.group && others[i].group !== seeds[k].group);
    if (j >= 0) [others[i], others[j]] = [others[j], others[i]];
  });
  const ties = seeds.map((s, i) => [s.code, others[i].code]);
  return SEED16.map((seed) => ties[seed - 1]);
}
